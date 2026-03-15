#!/usr/bin/env python
# -*- coding: utf-8 -*-
import sys
import json
import numpy as np
from datetime import datetime
import os
from collections import defaultdict
from flask import Flask, request, jsonify
from flask_cors import CORS
import logging

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

class SimpleRecommender:
    """简化版推荐系统"""
    
    def __init__(self):
        self.users = {}
        self.items = {}
        self.ratings = defaultdict(dict)
        self.user_factors = {}
        self.item_factors = {}
        
    def init_test_data(self):
        """初始化测试数据"""
        # 添加测试用户
        test_users = ['2021001', '2021002', '2021003']
        for uid in test_users:
            self.users[uid] = {
                'user_id': uid,
                'department': '计算机学院',
                'grade': '2021级'
            }
        
        # 添加测试商品
        test_items = [
            ('ITEM001', 'iPhone 12', '电子产品', 2500),
            ('ITEM002', '高等数学教材', '教材教辅', 35),
            ('ITEM003', '自行车', '交通工具', 300),
            ('ITEM004', 'MacBook Pro', '电子产品', 4500),
            ('ITEM005', '英语四级真题', '教材教辅', 25)
        ]
        
        for item_id, title, category, price in test_items:
            self.items[item_id] = {
                'item_id': item_id,
                'title': title,
                'category': category,
                'price': price,
                'seller_id': '2021001'
            }
        
        # 添加测试评分
        test_ratings = [
            ('2021001', 'ITEM001', 4.5),
            ('2021001', 'ITEM002', 5.0),
            ('2021002', 'ITEM003', 4.0),
            ('2021002', 'ITEM004', 4.8),
            ('2021003', 'ITEM001', 4.2)
        ]
        
        for uid, iid, rating in test_ratings:
            self.ratings[uid][iid] = rating
        
        logger.info("测试数据初始化完成")
    
    def get_recommendations(self, user_id, top_n=5, category=None):
        """获取推荐"""
        if user_id not in self.users:
            # 新用户，返回热门商品
            return self.get_hot_items(top_n, category)
        
        # 计算推荐分数
        scores = []
        for item_id, item in self.items.items():
            # 跳过用户已经买过的
            if item_id in self.ratings.get(user_id, {}):
                continue
            
            # 类别过滤
            if category and item['category'] != category:
                continue
            
            # 计算简单分数
            score = self.calculate_score(user_id, item_id)
            scores.append({
                'item_id': item_id,
                'score': round(score, 2),
                'title': item['title'],
                'price': item['price'],
                'category': item['category']
            })
        
        # 排序并返回top_n
        scores.sort(key=lambda x: x['score'], reverse=True)
        return scores[:top_n]
    
    def calculate_score(self, user_id, item_id):
        """计算推荐分数"""
        base_score = 3.0
        
        # 基于类别的偏好
        user_ratings = self.ratings.get(user_id, {})
        if user_ratings:
            category_scores = defaultdict(list)
            for iid, rating in user_ratings.items():
                if iid in self.items:
                    cat = self.items[iid]['category']
                    category_scores[cat].append(rating)
            
            # 如果用户喜欢同类商品，加分
            item_cat = self.items[item_id]['category']
            if category_scores[item_cat]:
                avg_cat_score = sum(category_scores[item_cat]) / len(category_scores[item_cat])
                base_score += avg_cat_score * 0.3
        
        return min(5.0, base_score)
    
    def get_hot_items(self, top_n=5, category=None):
        """获取热门商品"""
        hot_items = []
        for item_id, item in self.items.items():
            if category and item['category'] != category:
                continue
            
            # 计算热度（基于评分数量）
            rating_count = sum(1 for ratings in self.ratings.values() if item_id in ratings)
            hot_items.append({
                'item_id': item_id,
                'title': item['title'],
                'price': item['price'],
                'category': item['category'],
                'popularity': rating_count
            })
        
        hot_items.sort(key=lambda x: x['popularity'], reverse=True)
        return hot_items[:top_n]
    
    def add_rating(self, user_id, item_id, rating):
        """添加评分"""
        if user_id in self.users and item_id in self.items:
            self.ratings[user_id][item_id] = rating
            logger.info(f"评分已添加: {user_id} -> {item_id} = {rating}")
            return True
        return False

# 创建全局推荐器实例
recommender = SimpleRecommender()
recommender.init_test_data()

@app.route('/api/recommend', methods=['POST'])
def api_recommend():
    """推荐API"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({'status': 'error', 'message': 'Invalid JSON'}), 400
        
        user_id = data.get('user_id')
        top_n = data.get('top_n', 5)
        category = data.get('category')
        
        if not user_id:
            return jsonify({'status': 'error', 'message': 'Missing user_id'}), 400
        
        # 获取推荐
        recommendations = recommender.get_recommendations(user_id, top_n, category)
        
        return jsonify({
            'status': 'success',
            'user_id': user_id,
            'recommendations': recommendations
        })
        
    except Exception as e:
        logger.error(f"API error: {e}")
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/search', methods=['POST'])
def api_search():
    """搜索API"""
    try:
        data = request.get_json()
        keyword = data.get('keyword', '').lower()
        
        results = []
        for item_id, item in recommender.items.items():
            if keyword in item['title'].lower():
                results.append({
                    'item_id': item_id,
                    'title': item['title'],
                    'price': item['price'],
                    'category': item['category']
                })
        
        return jsonify({
            'status': 'success',
            'keyword': keyword,
            'results': results,
            'total': len(results)
        })
        
    except Exception as e:
        logger.error(f"Search error: {e}")
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/rate', methods=['POST'])
def api_rate():
    """评分API"""
    try:
        data = request.get_json()
        user_id = data.get('user_id')
        item_id = data.get('item_id')
        rating = data.get('rating')
        
        if not all([user_id, item_id, rating]):
            return jsonify({'status': 'error', 'message': 'Missing parameters'}), 400
        
        success = recommender.add_rating(user_id, item_id, rating)
        
        return jsonify({
            'status': 'success' if success else 'error',
            'message': 'Rating added' if success else 'Failed to add rating'
        })
        
    except Exception as e:
        logger.error(f"Rate error: {e}")
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/hot', methods=['GET'])
def api_hot():
    """热门商品API"""
    try:
        top_n = int(request.args.get('top_n', 5))
        category = request.args.get('category')
        
        hot_items = recommender.get_hot_items(top_n, category)
        
        return jsonify({
            'status': 'success',
            'hot_items': hot_items
        })
        
    except Exception as e:
        logger.error(f"Hot items error: {e}")
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/health', methods=['GET'])
def api_health():
    """健康检查"""
    return jsonify({
        'status': 'running',
        'users': len(recommender.users),
        'items': len(recommender.items),
        'ratings': sum(len(r) for r in recommender.ratings.values())
    })

if __name__ == '__main__':
    print("=" * 50)
    print("Campus Trading System Started")
    print("=" * 50)
    print("Test Users: 2021001, 2021002, 2021003")
    print("Test Items: ITEM001, ITEM002, ITEM003, ITEM004, ITEM005")
    print("=" * 50)
    app.run(debug=True, host='127.0.0.1', port=5000)