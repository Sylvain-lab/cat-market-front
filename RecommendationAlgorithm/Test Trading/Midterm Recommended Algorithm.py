#!/usr/bin/env python
# -*- coding: utf-8 -*-
# encoding:utf-8
import sys
import json
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
import pickle
import os
from collections import defaultdict
import mysql.connector
from mysql.connector import Error
import redis
import logging
from flask import Flask, request, jsonify
from flask_cors import CORS
import hashlib
import warnings
warnings.filterwarnings('ignore')

sys.path.append("..")

from prettyprinter import cpprint
from metrics.metric import Metric
from utility.tools import denormalize, sigmoid
from utility.similarity import pearson_sp, cosine_sp, cosine_improved_sp
from utility.matrix import SimMatrix
from reader.rating import RatingGetter
from reader.trust import TrustGetter
from configx.configx import ConfigX

# 配置日志
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# 创建Flask应用
app = Flask(__name__)
CORS(app)  # 允许跨域请求


class DatabaseConnector:
    """数据库连接器 - 负责所有数据库操作"""
    
    def __init__(self, config):
        self.config = config
        self.mysql_conn = None
        self.redis_client = None
        self.connect()
    
    def connect(self):
        """建立数据库连接"""
        try:
            # MySQL连接
            self.mysql_conn = mysql.connector.connect(
                host=self.config.get('mysql_host', 'localhost'),
                port=self.config.get('mysql_port', 3306),
                user=self.config.get('mysql_user', 'root'),
                password=self.config.get('mysql_password', ''),
                database=self.config.get('mysql_database', 'campus_trading'),
                charset='utf8mb4',
                use_unicode=True
            )
            logger.info("MySQL连接成功")
            
            # Redis连接（用于缓存）
            self.redis_client = redis.Redis(
                host=self.config.get('redis_host', 'localhost'),
                port=self.config.get('redis_port', 6379),
                db=self.config.get('redis_db', 0),
                password=self.config.get('redis_password', ''),
                decode_responses=True
            )
            logger.info("Redis连接成功")
            
        except Error as e:
            logger.error(f"数据库连接失败: {e}")
            raise
    
    def execute_query(self, query, params=None, fetch=True):
        """执行MySQL查询"""
        cursor = None
        try:
            cursor = self.mysql_conn.cursor(dictionary=True)
            cursor.execute(query, params or ())
            
            if fetch:
                result = cursor.fetchall()
                return result
            else:
                self.mysql_conn.commit()
                return cursor.lastrowid
                
        except Error as e:
            logger.error(f"查询执行失败: {e}")
            self.mysql_conn.rollback()
            raise
        finally:
            if cursor:
                cursor.close()
    
    def get_user_by_id(self, user_id):
        """根据ID获取用户信息"""
        query = """
            SELECT u.*, up.preferences 
            FROM users u
            LEFT JOIN user_preferences up ON u.user_id = up.user_id
            WHERE u.user_id = %s
        """
        result = self.execute_query(query, (user_id,))
        return result[0] if result else None
    
    def get_user_ratings(self, user_id, limit=100):
        """获取用户评分历史"""
        query = """
            SELECT item_id, rating, rating_time 
            FROM ratings 
            WHERE user_id = %s 
            ORDER BY rating_time DESC 
            LIMIT %s
        """
        return self.execute_query(query, (user_id, limit))
    
    def get_user_behaviors(self, user_id, days=30):
        """获取用户近期行为"""
        query = """
            SELECT behavior_type, item_id, timestamp 
            FROM user_behaviors 
            WHERE user_id = %s 
            AND timestamp > DATE_SUB(NOW(), INTERVAL %s DAY)
            ORDER BY timestamp DESC
        """
        return self.execute_query(query, (user_id, days))
    
    def get_item_details(self, item_ids):
        """批量获取商品详情"""
        if not item_ids:
            return []
        
        placeholders = ','.join(['%s'] * len(item_ids))
        query = f"""
            SELECT i.*, u.nickname as seller_name, u.department as seller_department
            FROM items i
            LEFT JOIN users u ON i.seller_id = u.user_id
            WHERE i.item_id IN ({placeholders}) AND i.status = 'active'
        """
        return self.execute_query(query, item_ids)
    
    def save_recommendations(self, user_id, recommendations, strategy):
        """保存推荐结果到数据库"""
        query = """
            INSERT INTO recommendations 
            (user_id, item_id, score, rank, strategy, created_at)
            VALUES (%s, %s, %s, %s, %s, NOW())
        """
        cursor = self.mysql_conn.cursor()
        try:
            for rank, rec in enumerate(recommendations, 1):
                cursor.execute(query, (
                    user_id, 
                    rec['item_id'], 
                    rec['score'],
                    rank,
                    strategy
                ))
            self.mysql_conn.commit()
            logger.info(f"已保存用户 {user_id} 的推荐结果")
        except Error as e:
            logger.error(f"保存推荐结果失败: {e}")
            self.mysql_conn.rollback()
        finally:
            cursor.close()
    
    def get_cached_recommendations(self, user_id, max_age=3600):
        """从Redis获取缓存的推荐结果"""
        cache_key = f"rec:{user_id}"
        cached = self.redis_client.get(cache_key)
        if cached:
            return json.loads(cached)
        return None
    
    def cache_recommendations(self, user_id, recommendations, ttl=3600):
        """缓存推荐结果到Redis"""
        cache_key = f"rec:{user_id}"
        self.redis_client.setex(
            cache_key, 
            ttl, 
            json.dumps(recommendations, ensure_ascii=False)
        )
    
    def log_user_action(self, user_id, action_type, item_id=None, data=None):
        """记录用户行为"""
        query = """
            INSERT INTO user_actions 
            (user_id, action_type, item_id, action_data, created_at)
            VALUES (%s, %s, %s, %s, NOW())
        """
        self.execute_query(
            query, 
            (user_id, action_type, item_id, json.dumps(data) if data else None),
            fetch=False
        )
    
    def close(self):
        """关闭数据库连接"""
        if self.mysql_conn:
            self.mysql_conn.close()
        if self.redis_client:
            self.redis_client.close()
        logger.info("数据库连接已关闭")


class EnhancedCampusTradingSystem:
    """
    增强版校园二手商品交易系统
    支持JSON输入 + 数据库连接 + 个性化推荐
    """
    
    def __init__(self, db_config=None):
        super(EnhancedCampusTradingSystem, self).__init__()
        self.config = ConfigX()
        
        # 算法参数
        self.config.factor = 50
        self.config.maxIter = 100
        self.config.lr = 0.005
        self.config.lambdaP = 0.001
        self.config.lambdaQ = 0.001
        self.config.lambdaB = 0.001
        self.config.user_near_num = 30
        self.config.item_near_num = 30
        
        # 初始化数据库连接
        self.db = DatabaseConnector(db_config or {})
        
        # 初始化数据加载器
        self.rg = RatingGetter()
        self.tg = TrustGetter() if hasattr(self, 'tg') else None
        
        # 模型参数
        self.P = None  # 用户隐因子矩阵
        self.Q = None  # 商品隐因子矩阵
        self.Bu = None  # 用户偏置
        self.Bi = None  # 商品偏置
        self.Y = None  # 隐式反馈矩阵
        
        # 缓存
        self.user_cache = {}
        self.item_cache = {}
        self.similarity_cache = SimMatrix()
        
        # 加载已有模型或初始化新模型
        self.load_or_init_model()
        
        logger.info("增强版校园交易系统初始化完成")
    
    def load_or_init_model(self):
        """加载已有模型或初始化新模型"""
        model_path = self.config.get('model_path', 'campus_model.pkl')
        if os.path.exists(model_path):
            self.load_model(model_path)
            logger.info("已加载已有模型")
        else:
            self.init_model()
            logger.info("已初始化新模型")
    
    def init_model(self):
        """初始化模型参数"""
        # 从数据库加载用户和商品数据
        self.load_data_from_db()
        
        # 初始化矩阵
        user_num = len(self.rg.user) if self.rg.user else 1000
        item_num = len(self.rg.item) if self.rg.item else 5000
        
        self.P = np.random.rand(user_num, self.config.factor) / (self.config.factor ** 0.5)
        self.Q = np.random.rand(item_num, self.config.factor) / (self.config.factor ** 0.5)
        self.Bu = np.random.rand(user_num) / (self.config.factor ** 0.5)
        self.Bi = np.random.rand(item_num) / (self.config.factor ** 0.5)
        self.Y = np.random.rand(item_num, self.config.factor) / (self.config.factor ** 0.5)
        
        logger.info(f"模型初始化完成: {user_num}用户, {item_num}商品")
    
    def load_data_from_db(self):
        """从数据库加载训练数据"""
        try:
            # 加载用户数据
            users = self.db.execute_query("SELECT user_id FROM users WHERE status = 'active'")
            for user in users:
                self.rg.user[user['user_id']] = len(self.rg.user)
            
            # 加载商品数据
            items = self.db.execute_query("SELECT item_id FROM items WHERE status = 'active'")
            for item in items:
                self.rg.item[item['item_id']] = len(self.rg.item)
            
            # 加载评分数据
            ratings = self.db.execute_query("""
                SELECT user_id, item_id, rating 
                FROM ratings 
                WHERE rating IS NOT NULL
                LIMIT 10000
            """)
            
            for rating in ratings:
                if rating['user_id'] in self.rg.user and rating['item_id'] in self.rg.item:
                    if rating['user_id'] not in self.rg.trainSet_u:
                        self.rg.trainSet_u[rating['user_id']] = {}
                    self.rg.trainSet_u[rating['user_id']][rating['item_id']] = rating['rating']
            
            logger.info(f"从数据库加载数据: {len(self.rg.user)}用户, {len(self.rg.item)}商品, {len(ratings)}评分")
            
        except Exception as e:
            logger.error(f"从数据库加载数据失败: {e}")
    
    def process_json_request(self, json_data):
        """处理JSON格式的请求数据"""
        try:
            # 解析请求类型
            request_type = json_data.get('type', 'recommend')
            user_id = json_data.get('user_id')
            
            if not user_id:
                return {'status': 'error', 'message': '缺少user_id参数'}
            
            # 根据不同请求类型处理
            if request_type == 'recommend':
                return self.handle_recommend_request(json_data)
            elif request_type == 'feedback':
                return self.handle_feedback_request(json_data)
            elif request_type == 'search':
                return self.handle_search_request(json_data)
            elif request_type == 'publish':
                return self.handle_publish_request(json_data)
            else:
                return {'status': 'error', 'message': f'未知请求类型: {request_type}'}
                
        except Exception as e:
            logger.error(f"处理JSON请求失败: {e}")
            return {'status': 'error', 'message': str(e)}
    
    def handle_recommend_request(self, json_data):
        """处理推荐请求 - 返回个性化商品列表"""
        user_id = json_data.get('user_id')
        top_n = json_data.get('top_n', 20)
        page = json_data.get('page', 1)
        filters = json_data.get('filters', {})
        
        # 1. 检查缓存
        cache_key = f"{user_id}_{page}_{top_n}_{json.dumps(filters)}"
        cached_result = self.db.get_cached_recommendations(cache_key)
        if cached_result:
            logger.info(f"返回缓存的推荐结果 for user {user_id}")
            return cached_result
        
        # 2. 获取用户信息
        user_info = self.db.get_user_by_id(user_id)
        if not user_info:
            return {
                'status': 'error',
                'message': f'用户 {user_id} 不存在'
            }
        
        # 3. 生成个性化推荐
        recommendations = self.generate_personalized_recommendations(
            user_id=user_id,
            user_info=user_info,
            top_n=top_n,
            page=page,
            filters=filters
        )
        
        # 4. 获取商品详情
        item_ids = [rec['item_id'] for rec in recommendations['items']]
        item_details = self.db.get_item_details(item_ids)
        item_details_dict = {item['item_id']: item for item in item_details}
        
        # 5. 完善推荐结果
        for rec in recommendations['items']:
            details = item_details_dict.get(rec['item_id'], {})
            rec.update({
                'title': details.get('title', ''),
                'price': float(details.get('price', 0)),
                'category': details.get('category', ''),
                'condition': details.get('condition', ''),
                'image': details.get('main_image', ''),
                'seller_name': details.get('seller_name', ''),
                'seller_department': details.get('seller_department', ''),
                'trade_location': details.get('trade_location', '')
            })
        
        # 6. 添加推荐解释
        recommendations['recommendation_reason'] = self.generate_recommendation_reason(
            user_id, recommendations['items'][0] if recommendations['items'] else None
        )
        
        # 7. 缓存结果
        self.db.cache_recommendations(cache_key, recommendations, ttl=1800)  # 缓存30分钟
        
        # 8. 记录推荐日志
        self.db.log_user_action(user_id, 'recommend_view', data={'count': len(recommendations['items'])})
        
        # 9. 保存推荐结果到数据库（供后续分析）
        self.db.save_recommendations(
            user_id, 
            recommendations['items'], 
            recommendations.get('strategy', 'hybrid')
        )
        
        return {
            'status': 'success',
            'user_id': user_id,
            'recommendations': recommendations,
            'timestamp': datetime.now().isoformat()
        }
    
    def generate_personalized_recommendations(self, user_id, user_info, top_n=20, page=1, filters=None):
        """生成个性化推荐列表"""
        filters = filters or {}
        
        # 获取用户未交互的商品
        candidate_items = self.get_candidate_items(user_id, filters)
        
        # 预测评分
        predictions = []
        for item_id in candidate_items:
            score = self.predict_hybrid(user_id, item_id)
            
            # 应用业务规则调整分数
            score = self.apply_business_rules(score, user_info, item_id, filters)
            
            predictions.append({
                'item_id': item_id,
                'score': round(float(score), 3)
            })
        
        # 排序和分页
        predictions.sort(key=lambda x: x['score'], reverse=True)
        start = (page - 1) * top_n
        end = start + top_n
        page_items = predictions[start:end]
        
        # 判断推荐策略
        strategy = self.determine_strategy(user_id, len(predictions))
        
        return {
            'items': page_items,
            'total': len(predictions),
            'page': page,
            'page_size': top_n,
            'strategy': strategy,
            'has_next': end < len(predictions)
        }
    
    def get_candidate_items(self, user_id, filters):
        """获取候选商品列表"""
        # 构建查询条件
        conditions = ["status = 'active'"]
        params = []
        
        # 排除用户已交互的商品
        interacted_items = self.get_user_interacted_items(user_id)
        if interacted_items:
            placeholders = ','.join(['%s'] * len(interacted_items))
            conditions.append(f"item_id NOT IN ({placeholders})")
            params.extend(interacted_items)
        
        # 应用筛选条件
        if filters.get('category'):
            conditions.append("category = %s")
            params.append(filters['category'])
        
        if filters.get('min_price'):
            conditions.append("price >= %s")
            params.append(filters['min_price'])
        
        if filters.get('max_price'):
            conditions.append("price <= %s")
            params.append(filters['max_price'])
        
        if filters.get('condition'):
            conditions.append("condition = %s")
            params.append(filters['condition'])
        
        if filters.get('location'):
            conditions.append("trade_location = %s")
            params.append(filters['location'])
        
        # 执行查询
        query = f"""
            SELECT item_id FROM items 
            WHERE {' AND '.join(conditions)}
            ORDER BY publish_time DESC
            LIMIT 1000
        """
        
        results = self.db.execute_query(query, params)
        return [r['item_id'] for r in results]
    
    def get_user_interacted_items(self, user_id):
        """获取用户已交互的商品ID"""
        query = """
            SELECT DISTINCT item_id FROM (
                SELECT item_id FROM ratings WHERE user_id = %s
                UNION
                SELECT item_id FROM user_behaviors WHERE user_id = %s AND behavior_type IN ('purchase', 'favorite')
            ) as interacted
        """
        results = self.db.execute_query(query, (user_id, user_id))
        return [r['item_id'] for r in results]
    
    def predict_hybrid(self, user_id, item_id):
        """混合预测算法"""
        if not self.rg.containsUser(user_id) or not self.rg.containsItem(item_id):
            return self.get_default_score(user_id, item_id)
        
        u = self.rg.user[user_id]
        i = self.rg.item[item_id]
        
        # 基础预测
        base_pred = self.rg.globalMean + self.Bi[i] + self.Bu[u]
        
        # 矩阵分解部分
        mf_part = self.Q[i].dot(self.P[u])
        
        # 隐式反馈部分
        implicit_part = self.calculate_implicit_feedback(user_id, i)
        
        # 相似用户影响
        similar_users_part = self.calculate_similar_users_influence(user_id, item_id)
        
        # 最终预测
        pred = base_pred + mf_part + implicit_part + similar_users_part
        
        # 归一化到1-5分
        return max(1.0, min(5.0, pred))
    
    def calculate_implicit_feedback(self, user_id, item_idx):
        """计算隐式反馈影响"""
        # 获取用户近期行为
        behaviors = self.db.get_user_behaviors(user_id, days=30)
        
        if not behaviors or not hasattr(self, 'Y'):
            return 0
        
        sum_y = np.zeros(self.config.factor)
        weight_sum = 0
        
        for behavior in behaviors[:20]:  # 最多考虑20个最近行为
            if behavior['item_id'] in self.rg.item:
                j = self.rg.item[behavior['item_id']]
                
                # 不同行为类型权重不同
                if behavior['behavior_type'] == 'purchase':
                    weight = 0.5
                elif behavior['behavior_type'] == 'favorite':
                    weight = 0.3
                elif behavior['behavior_type'] == 'view':
                    weight = 0.1
                else:
                    weight = 0.05
                
                sum_y += weight * self.Y[j]
                weight_sum += weight
        
        if weight_sum > 0:
            sum_y /= np.sqrt(weight_sum)
            return self.Q[item_idx].dot(sum_y)
        
        return 0
    
    def calculate_similar_users_influence(self, user_id, item_id):
        """计算相似用户影响"""
        # 获取相似用户
        similar_users = self.get_similar_users(user_id, top_k=10)
        
        if not similar_users:
            return 0
        
        total_weight = 0
        weighted_sum = 0
        
        for similar_user, similarity in similar_users:
            if self.rg.containsUserItem(similar_user, item_id):
                rating = self.rg.trainSet_u[similar_user][item_id]
                weighted_sum += similarity * rating
                total_weight += similarity
        
        if total_weight > 0:
            return weighted_sum / total_weight - self.rg.globalMean
        
        return 0
    
    def get_similar_users(self, user_id, top_k=10):
        """获取相似用户"""
        cache_key = f"sim_users:{user_id}"
        cached = self.db.redis_client.get(cache_key)
        
        if cached:
            return json.loads(cached)
        
        # 从数据库获取用户院系等信息
        user_info = self.db.get_user_by_id(user_id)
        if not user_info:
            return []
        
        # 基于院系和年级查找相似用户
        query = """
            SELECT user_id, department, grade 
            FROM users 
            WHERE user_id != %s 
            AND department = %s
            AND status = 'active'
            LIMIT 50
        """
        candidates = self.db.execute_query(query, (user_id, user_info.get('department')))
        
        similar_users = []
        for candidate in candidates:
            similarity = self.calculate_user_similarity(user_id, candidate['user_id'])
            similar_users.append((candidate['user_id'], similarity))
        
        # 排序并取top_k
        similar_users.sort(key=lambda x: x[1], reverse=True)
        result = similar_users[:top_k]
        
        # 缓存结果
        self.db.redis_client.setex(cache_key, 3600, json.dumps(result))
        
        return result
    
    def calculate_user_similarity(self, user1, user2):
        """计算两个用户的相似度"""
        # 检查缓存
        cache_key = f"sim:{user1}:{user2}"
        cached = self.db.redis_client.get(cache_key)
        if cached:
            return float(cached)
        
        similarity = 0.5  # 默认相似度
        
        # 如果有评分数据，计算评分相似度
        if self.rg.containsUser(user1) and self.rg.containsUser(user2):
            u1_idx = self.rg.user[user1]
            u2_idx = self.rg.user[user2]
            
            # 计算余弦相似度
            if hasattr(self, 'P'):
                vec1 = self.P[u1_idx]
                vec2 = self.P[u2_idx]
                norm1 = np.linalg.norm(vec1)
                norm2 = np.linalg.norm(vec2)
                if norm1 > 0 and norm2 > 0:
                    similarity = np.dot(vec1, vec2) / (norm1 * norm2)
        
        # 缓存结果
        self.db.redis_client.setex(cache_key, 86400, similarity)  # 缓存24小时
        
        return similarity
    
    def get_default_score(self, user_id, item_id):
        """获取默认评分（用于冷启动）"""
        user_info = self.db.get_user_by_id(user_id)
        item_info = self.db.execute_query(
            "SELECT * FROM items WHERE item_id = %s", 
            (item_id,)
        )
        
        if not item_info:
            return 3.0
        
        item_info = item_info[0]
        score = 3.0  # 基础分
        
        # 院系匹配加分
        if user_info and item_info.get('seller_id'):
            seller_info = self.db.get_user_by_id(item_info['seller_id'])
            if seller_info and user_info.get('department') == seller_info.get('department'):
                score += 0.5
        
        # 热门商品加分
        view_count = item_info.get('view_count', 0)
        if view_count > 100:
            score += 0.3
        elif view_count > 50:
            score += 0.2
        
        # 新发布商品加分
        publish_time = item_info.get('publish_time')
        if publish_time:
            days_old = (datetime.now() - publish_time).days
            if days_old < 3:
                score += 0.3
        
        return min(5.0, score)
    
    def apply_business_rules(self, score, user_info, item_id, filters):
        """应用业务规则调整分数"""
        # 价格区间偏好
        if filters.get('min_price') or filters.get('max_price'):
            item_info = self.db.execute_query(
                "SELECT price FROM items WHERE item_id = %s",
                (item_id,)
            )
            if item_info:
                price = item_info[0]['price']
                if filters.get('min_price') and price < filters['min_price']:
                    score *= 0.8
                if filters.get('max_price') and price > filters['max_price']:
                    score *= 0.8
        
        # 院系优先
        if user_info and user_info.get('department'):
            seller_info = self.db.execute_query(
                "SELECT department FROM users WHERE user_id = (SELECT seller_id FROM items WHERE item_id = %s)",
                (item_id,)
            )
            if seller_info and seller_info[0]['department'] == user_info['department']:
                score *= 1.2
        
        return score
    
    def determine_strategy(self, user_id, candidate_count):
        """确定推荐策略"""
        if not self.rg.containsUser(user_id) or len(self.rg.trainSet_u.get(user_id, {})) < 3:
            return 'cold_start_department'
        elif candidate_count < 10:
            return 'fallback_popular'
        else:
            return 'hybrid_collaborative'
    
    def generate_recommendation_reason(self, user_id, top_item):
        """生成推荐解释"""
        if not top_item:
            return "根据您的浏览历史推荐"
        
        reasons = [
            "因为您浏览过类似商品",
            "同院系同学正在出售",
            "近期热门商品",
            "符合您的价格偏好",
            "新发布的商品",
            "您可能感兴趣的商品"
        ]
        
        import random
        return random.choice(reasons)
    
    def handle_feedback_request(self, json_data):
        """处理用户反馈"""
        user_id = json_data.get('user_id')
        item_id = json_data.get('item_id')
        feedback_type = json_data.get('feedback_type')  # click/favorite/purchase/rate
        rating = json_data.get('rating')
        
        # 记录反馈
        self.db.log_user_action(user_id, feedback_type, item_id, {
            'rating': rating,
            'source': json_data.get('source', 'recommend')
        })
        
        # 如果是评分，更新模型
        if feedback_type == 'rate' and rating:
            self.update_model_with_feedback(user_id, item_id, rating)
        
        # 清除缓存
        self.db.redis_client.delete(f"rec:{user_id}")
        
        return {
            'status': 'success',
            'message': '反馈已记录'
        }
    
    def update_model_with_feedback(self, user_id, item_id, rating):
        """用反馈更新模型"""
        if not self.rg.containsUser(user_id) or not self.rg.containsItem(item_id):
            return
        
        u = self.rg.user[user_id]
        i = self.rg.item[item_id]
        
        # 在线学习更新
        pred = self.predict_hybrid(user_id, item_id)
        error = rating - pred
        
        # 更新用户和商品向量
        self.P[u] += self.config.lr * error * self.Q[i]
        self.Q[i] += self.config.lr * error * self.P[u]
        
        # 更新偏置
        self.Bu[u] += self.config.lr * error
        self.Bi[i] += self.config.lr * error
        
        logger.info(f"模型已更新: user={user_id}, item={item_id}, error={error:.3f}")
    
    def handle_search_request(self, json_data):
        """处理搜索请求"""
        user_id = json_data.get('user_id')
        keyword = json_data.get('keyword', '')
        filters = json_data.get('filters', {})
        
        # 记录搜索行为
        self.db.log_user_action(user_id, 'search', data={'keyword': keyword})
        
        # 构建搜索查询
        query = """
            SELECT item_id, title, price, category, main_image 
            FROM items 
            WHERE status = 'active' 
            AND (title LIKE %s OR description LIKE %s)
        """
        params = [f'%{keyword}%', f'%{keyword}%']
        
        # 应用筛选条件
        if filters.get('category'):
            query += " AND category = %s"
            params.append(filters['category'])
        
        if filters.get('min_price'):
            query += " AND price >= %s"
            params.append(filters['min_price'])
        
        if filters.get('max_price'):
            query += " AND price <= %s"
            params.append(filters['max_price'])
        
        query += " ORDER BY publish_time DESC LIMIT 50"
        
        results = self.db.execute_query(query, params)
        
        return {
            'status': 'success',
            'keyword': keyword,
            'results': results,
            'total': len(results)
        }
    
    def handle_publish_request(self, json_data):
        """处理商品发布"""
        # 解析商品信息
        item_info = {
            'item_id': self.generate_item_id(),
            'seller_id': json_data.get('user_id'),
            'title': json_data.get('title'),
            'category': json_data.get('category'),
            'price': json_data.get('price'),
            'original_price': json_data.get('original_price'),
            'condition': json_data.get('condition'),
            'description': json_data.get('description'),
            'images': json.dumps(json_data.get('images', [])),
            'trade_location': json_data.get('trade_location'),
            'status': 'active',
            'publish_time': datetime.now()
        }
        
        # 插入数据库
        query = """
            INSERT INTO items 
            (item_id, seller_id, title, category, price, original_price, 
             `condition`, description, images, trade_location, status, publish_time)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        
        self.db.execute_query(query, tuple(item_info.values()), fetch=False)
        
        # 更新商品缓存
        if item_info['item_id'] not in self.rg.item:
            self.rg.item[item_info['item_id']] = len(self.rg.item)
            
            # 扩展矩阵
            new_factors = np.random.rand(1, self.config.factor) / (self.config.factor ** 0.5)
            self.Q = np.vstack([self.Q, new_factors])
            self.Bi = np.append(self.Bi, 0.0)
            self.Y = np.vstack([self.Y, new_factors])
        
        logger.info(f"新商品发布: {item_info['item_id']}")
        
        return {
            'status': 'success',
            'item_id': item_info['item_id'],
            'message': '商品发布成功'
        }
    
    def generate_item_id(self):
        """生成唯一商品ID"""
        import uuid
        return f"ITEM_{uuid.uuid4().hex[:8].upper()}"
    
    def save_model(self, filepath='campus_model.pkl'):
        """保存模型"""
        model_data = {
            'P': self.P,
            'Q': self.Q,
            'Bu': self.Bu,
            'Bi': self.Bi,
            'Y': self.Y,
            'user_mapping': dict(self.rg.user) if hasattr(self.rg, 'user') else {},
            'item_mapping': dict(self.rg.item) if hasattr(self.rg, 'item') else {},
            'config': self.config.__dict__ if hasattr(self.config, '__dict__') else self.config,
            'save_time': datetime.now().isoformat()
        }
        
        with open(filepath, 'wb') as f:
            pickle.dump(model_data, f)
        
        logger.info(f"模型已保存到 {filepath}")
    
    def load_model(self, filepath='campus_model.pkl'):
        """加载模型"""
        if os.path.exists(filepath):
            with open(filepath, 'rb') as f:
                model_data = pickle.load(f)
            
            self.P = model_data['P']
            self.Q = model_data['Q']
            self.Bu = model_data['Bu']
            self.Bi = model_data['Bi']
            self.Y = model_data['Y']
            
            # 恢复映射
            if 'user_mapping' in model_data:
                self.rg.user = model_data['user_mapping']
            if 'item_mapping' in model_data:
                self.rg.item = model_data['item_mapping']
            
            logger.info(f"模型已从 {filepath} 加载")
            return True
        
        return False
    
    def close(self):
        """关闭系统，释放资源"""
        self.save_model()
        self.db.close()
        logger.info("系统已关闭")


# 全局系统实例
system = None


@app.route('/api/recommend', methods=['POST'])
def api_recommend():
    """推荐API - 接收JSON，返回个性化推荐"""
    global system
    
    try:
        json_data = request.get_json()
        if not json_data:
            return jsonify({'status': 'error', 'message': '无效的JSON数据'}), 400
        
        # 确保系统已初始化
        if not system:
            db_config = {
                'mysql_host': 'localhost',
                'mysql_user': 'root',
                'mysql_password': 'your_password',
                'mysql_database': 'campus_trading',
                'redis_host': 'localhost'
            }
            system = EnhancedCampusTradingSystem(db_config)
        
        # 处理请求
        result = system.process_json_request(json_data)
        
        # 返回JSON响应
        return jsonify(result)
        
    except Exception as e:
        logger.error(f"API错误: {e}")
        return jsonify({'status': 'error', 'message': str(e)}), 500


@app.route('/api/user/<user_id>/recommendations', methods=['GET'])
def api_user_recommendations(user_id):
    """获取用户推荐列表 - GET方法"""
    global system
    
    try:
        # 从查询参数获取选项
        top_n = int(request.args.get('top_n', 20))
        page = int(request.args.get('page', 1))
        category = request.args.get('category')
        
        # 构建请求
        json_data = {
            'type': 'recommend',
            'user_id': user_id,
            'top_n': top_n,
            'page': page,
            'filters': {
                'category': category
            }
        }
        
        result = system.process_json_request(json_data)
        return jsonify(result)
        
    except Exception as e:
        logger.error(f"API错误: {e}")
        return jsonify({'status': 'error', 'message': str(e)}), 500


@app.route('/api/feedback', methods=['POST'])
def api_feedback():
    """用户反馈API"""
    global system
    
    try:
        json_data = request.get_json()
        json_data['type'] = 'feedback'
        result = system.process_json_request(json_data)
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500


@app.route('/api/search', methods=['POST'])
def api_search():
    """搜索API - 接收JSON，返回搜索结果"""
    global system
    
    try:
        json_data = request.get_json()
        if not json_data:
            return jsonify({'status': 'error', 'message': '无效的JSON数据'}), 400
        
        # 设置请求类型为search
        json_data['type'] = 'search'
        
        # 处理搜索请求
        result = system.process_json_request(json_data)
        return jsonify(result)
        
    except Exception as e:
        logger.error(f"搜索API错误: {e}")
        return jsonify({'status': 'error', 'message': str(e)}), 500