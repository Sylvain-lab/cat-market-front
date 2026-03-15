import requests
import json
import os
import sys
import traceback
from datetime import datetime

class CatMarketAPITester:
    def __init__(self, base_url="https://ershoumao.yhsun.cn/api"):
        self.base_url = base_url
        self.token = None
        self.current_user = None
        self.admin_token = None
        self.session = requests.Session()
        self.debug_mode = False
        
        # 分类映射表
        self.category_map = {
            # 教材教辅类
            1: "📚 教材教辅",
            101: "📖 教材课本",
            102: "🎯 考研考公",
            103: "🌐 外语考证",
            104: "📝 辅导习题",
            105: "📰 课外读物",
            
            # 数码电器类
            2: "💻 数码电器",
            201: "📱 手机通讯",
            202: "💻 电脑平板",
            203: "🎧 影音娱乐",
            204: "💡 生活电器",
            205: "💾 存储设备",
            206: "🔌 数码配件",
            
            # 生活用品类
            3: "🏠 生活用品",
            301: "🛏️ 宿舍神器",
            302: "📦 收纳整理",
            303: "🧴 日用百货",
            304: "🛋️ 家居家纺",
            305: "🧹 清洁工具",
            
            # 文体运动类
            4: "⚽ 文体运动",
            401: "🏀 球类运动",
            402: "💪 健身器材",
            403: "🎸 音乐乐器",
            404: "🎲 棋牌桌游",
            405: "🚲 户外出行",
            
            # 服饰美妆类
            5: "👔 服饰美妆",
            501: "👕 上衣服装",
            502: "👖 裤子裙子",
            503: "👟 鞋子箱包",
            504: "💄 美妆护肤",
            505: "🧴 个人护理",
            
            # 其他闲置类
            6: "📦 其他闲置",
            601: "🎁 免费赠送",
            602: "🎓 校园特色",
            603: "🍜 食品饮料",
            604: "🐾 宠物用品",
            605: "🔧 其他杂物",
            606: "📦 批量处理"
        }
        
    def print_menu(self):
        print("\n" + "="*50)
        print("🐱 C2C二手猫商城系统 API 测试工具")
        print(f"服务器: {self.base_url.replace('/api', '')}")
        print(f"调试模式: {'开启' if self.debug_mode else '关闭'}")
        print("="*50)
        print("1. 用户认证模块")
        print("2. 商品管理模块") 
        print("3. 交易管理模块")
        print("4. 搜索功能模块")
        print("5. 管理员功能模块")
        print("6. 完整流程测试")
        print("7. 切换调试模式")
        print("0. 退出")
        print("="*50)
    
    def print_response(self, response):
        print(f"状态码: {response.status_code}")
        print(f"响应头: {dict(response.headers)}")
        
        try:
            data = response.json()
            print(f"响应数据: {json.dumps(data, ensure_ascii=False, indent=2)}")
        except json.JSONDecodeError:
            print(f"响应内容 (非JSON): {response.text[:500]}...")
        except Exception as e:
            print(f"解析响应时出错: {e}")
            print(f"原始响应: {response.text[:500]}...")
    
    def make_request(self, method, url, **kwargs):
        """统一的请求方法，包含详细的错误处理"""
        try:
            if self.debug_mode:
                print(f"\n[DEBUG] 发送请求: {method} {url}")
                print(f"[DEBUG] 请求参数: {kwargs}")
            
            response = self.session.request(method, url, **kwargs)
            
            if self.debug_mode:
                print(f"[DEBUG] 响应状态: {response.status_code}")
            
            return response
            
        except requests.exceptions.ConnectionError as e:
            print(f"\n❌ 连接错误: 无法连接到服务器 {url}")
            print(f"   错误详情: {e}")
            print(f"   请检查: ")
            print(f"   - 服务器是否正在运行")
            print(f"   - 端口是否正确 (当前配置: {self.base_url})")
            print(f"   - 网络连接是否正常")
            return None
            
        except requests.exceptions.Timeout as e:
            print(f"\n❌ 请求超时: 服务器响应时间过长")
            print(f"   错误详情: {e}")
            return None
            
        except requests.exceptions.RequestException as e:
            print(f"\n❌ 请求异常: {e}")
            print(f"   错误类型: {type(e).__name__}")
            return None
            
        except Exception as e:
            print(f"\n❌ 未知错误: {e}")
            print(f"   错误堆栈: {traceback.format_exc()}")
            return None
    
    def get_headers(self, include_auth=True):
        headers = {"Content-Type": "application/json"}
        if include_auth and self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        return headers
    
    def format_category_name(self, category_id):
        """根据分类ID获取格式化的分类名称"""
        return self.category_map.get(category_id, f"未知分类({category_id})")
    
    def show_category_tree(self):
        """显示完整的分类树"""
        print("\n" + "="*60)
        print("📁 商品分类一览表")
        print("="*60)
        
        # 六大类
        main_categories = [
            (1, "📚 教材教辅类", [101, 102, 103, 104, 105]),
            (2, "💻 数码电器类", [201, 202, 203, 204, 205, 206]),
            (3, "🏠 生活用品类", [301, 302, 303, 304, 305]),
            (4, "⚽ 文体运动类", [401, 402, 403, 404, 405]),
            (5, "👔 服饰美妆类", [501, 502, 503, 504, 505]),
            (6, "📦 其他闲置类", [601, 602, 603, 604, 605, 606])
        ]
        
        for main_id, main_name, sub_ids in main_categories:
            print(f"\n{main_name} (ID: {main_id})")
            for sub_id in sub_ids:
                sub_name = self.category_map.get(sub_id, "")
                print(f"  ├─ {sub_name} (ID: {sub_id})")
        
        print("\n" + "="*60)
    
    def test_auth_module(self):
        print("\n=== 用户认证模块测试 ===")
        
        while True:
            print("\n1. 用户注册")
            print("2. 用户登录")
            print("3. 获取个人信息")
            print("4. 更新个人信息")
            print("5. 关注用户")
            print("6. 获取粉丝列表")
            print("7. 获取关注列表")
            print("8. 检查关注状态")
            print("0. 返回主菜单")
            
            choice = input("请选择操作: ").strip()
            
            if choice == "1":
                # 用户注册
                username = input("用户名: ").strip()
                password = input("密码: ").strip()
                email = input("邮箱 (@bjut.edu.cn 或 @emails.bjut.edu.cn): ").strip()
                
                data = {
                    "username": username,
                    "password": password,
                    "email": email,
                    "major": 1,
                    "grade": 2,
                    "gender": 1,
                    "interest_tags": [1, 3, 5]
                }
                
                response = self.make_request("POST", f"{self.base_url}/auth/register", 
                                           json=data, 
                                           headers=self.get_headers(False))
                if response:
                    self.print_response(response)
                
                if response.status_code == 200:
                    result = response.json()
                    if result.get("code") == 200:
                        self.token = result["data"]["token"]
                        print("✅ 注册成功并自动登录!")
            
            elif choice == "2":
                # 用户登录
                username = input("用户名: ").strip()
                password = input("密码: ").strip()
                
                data = {
                    "username": username,
                    "password": password
                }
                
                response = self.make_request("POST", f"{self.base_url}/auth/login", 
                                           json=data, 
                                           headers=self.get_headers(False))
                if response:
                    self.print_response(response)
                    
                    if response.status_code == 200:
                        result = response.json()
                        if result.get("code") == 200:
                            self.token = result["data"]["token"]
                            self.current_user = result["data"]
                            print("✅ 登录成功!")
            
            elif choice == "3":
                # 获取个人信息
                if not self.token:
                    print("请先登录!")
                    continue
                    
                response = self.make_request("GET", f"{self.base_url}/auth/profile", 
                                          headers=self.get_headers())
                if response:
                    self.print_response(response)
            
            elif choice == "4":
                # 更新个人信息
                if not self.token:
                    print("请先登录!")
                    continue
                    
                data = {
                    "major": 2,
                    "grade": 3,
                    "gender": 2,
                    "interest_tags": [2, 4, 6]
                }
                
                response = self.session.put(f"{self.base_url}/auth/profile", 
                                          json=data, 
                                          headers=self.get_headers())
                self.print_response(response)
            
            elif choice == "5":
                # 关注用户
                if not self.token:
                    print("请先登录!")
                    continue
                    
                user_id = input("要关注的用户ID: ").strip()
                response = self.session.post(f"{self.base_url}/auth/follow/{user_id}", 
                                           headers=self.get_headers())
                self.print_response(response)
            
            elif choice == "6":
                # 获取粉丝列表
                if not self.token:
                    print("请先登录!")
                    continue
                    
                response = self.session.get(f"{self.base_url}/auth/followers", 
                                          headers=self.get_headers())
                self.print_response(response)
            
            elif choice == "7":
                # 获取关注列表
                if not self.token:
                    print("请先登录!")
                    continue
                    
                response = self.session.get(f"{self.base_url}/auth/following", 
                                          headers=self.get_headers())
                self.print_response(response)
            
            elif choice == "8":
                # 检查关注状态
                if not self.token:
                    print("请先登录!")
                    continue
                    
                user_id = input("要检查的用户ID: ").strip()
                response = self.session.get(f"{self.base_url}/auth/check-follow/{user_id}", 
                                          headers=self.get_headers())
                self.print_response(response)
            
            elif choice == "0":
                break
            else:
                print("无效选择!")
    
    def test_products_module(self):
        print("\n=== 商品管理模块测试 ===")
        
        while True:
            print("\n" + "="*50)
            print("📦 商品管理菜单")
            print("="*50)
            print("1. 获取商品分类列表")
            print("2. 获取商品标签列表")
            print("3. 获取商品列表")
            print("4. 获取商品详情")
            print("5. 发布商品")
            print("6. 更新商品信息")
            print("7. 收藏商品")
            print("8. 获取收藏列表")
            print("9. 获取我的商品")
            print("10. 获取推荐商品")
            print("0. 返回主菜单")
            print("="*50)
            
            choice = input("请选择操作: ").strip()
            
            if choice == "1":
                # 获取商品分类列表
                self.show_category_tree()
                response = self.session.get(f"{self.base_url}/products/categories", 
                                          headers=self.get_headers(False))
                self.print_response(response)
                
                # 添加分类说明提示
                try:
                    data = response.json()
                    if data.get("code") == 200:
                        categories = data.get("data", [])
                        print(f"\n📊 系统返回分类数: {len(categories)}")
                except:
                    pass
            
            elif choice == "2":
                # 获取商品标签列表
                response = self.session.get(f"{self.base_url}/products/tags", 
                                          headers=self.get_headers(False))
                self.print_response(response)
                
                # 添加标签分类提示
                try:
                    data = response.json()
                    if data.get("code") == 200:
                        tags = data.get("data", [])
                        print(f"\n🏷️ 标签总数: {len(tags)}")
                        print("标签类别: 新旧程度、交易方式、教材专用、食品专用、专业标签等")
                        
                        # 显示前10个标签
                        print("\n📋 前10个标签示例:")
                        for i, tag in enumerate(tags[:10]):
                            print(f"  {i+1}. {tag.get('name')}")
                except:
                    pass
            
            elif choice == "3":
                # 获取商品列表
                print("\n📋 商品筛选")
                print("-"*30)
                
                # 显示分类选择提示
                print("可选分类:")
                print("  大类: 1-教材教辅, 2-数码电器, 3-生活用品, 4-文体运动, 5-服饰美妆, 6-其他闲置")
                print("  小类示例: 101-教材课本, 201-手机通讯, 301-宿舍神器, 401-球类运动, 501-上衣服装, 601-免费赠送")
                
                try:
                    category_id = input("\n分类ID(可选，直接回车跳过): ").strip()
                    min_price = input("最低价格(可选): ").strip()
                    max_price = input("最高价格(可选): ").strip()
                    
                    params = {
                        "page": 1,
                        "pageSize": 10
                    }
                    
                    if category_id:
                        cat_id = int(category_id)
                        params["categoryId"] = cat_id
                        print(f"📌 筛选分类: {self.format_category_name(cat_id)}")
                    
                    if min_price:
                        params["minPrice"] = float(min_price)
                    if max_price:
                        params["maxPrice"] = float(max_price)
                        
                    response = self.session.get(f"{self.base_url}/products/list", 
                                              params=params, 
                                              headers=self.get_headers(False))
                    self.print_response(response)
                    
                    # 显示商品统计
                    try:
                        data = response.json()
                        if data.get("code") == 200:
                            items = data.get("data", {}).get("list", [])
                            total = data.get("data", {}).get("total", 0)
                            print(f"\n📊 共找到 {total} 件商品，当前显示 {len(items)} 件")
                            
                            # 显示前3件商品的分类分布
                            if items:
                                print("\n📌 当前列表商品分类:")
                                cat_stats = {}
                                for item in items[:5]:
                                    cat_id = item.get("category_id")
                                    cat_name = self.format_category_name(cat_id)
                                    cat_stats[cat_name] = cat_stats.get(cat_name, 0) + 1
                                
                                for cat_name, count in cat_stats.items():
                                    print(f"  • {cat_name}: {count}件")
                    except:
                        pass
                        
                except Exception as e:
                    print(f"❌ 输入错误: {e}")
            
            elif choice == "4":
                # 获取商品详情
                product_id = input("商品ID: ").strip()
                response = self.session.get(f"{self.base_url}/products/detail/{product_id}", 
                                          headers=self.get_headers())
                self.print_response(response)
                
                # 显示商品分类信息
                try:
                    data = response.json()
                    if data.get("code") == 200:
                        product = data.get("data", {})
                        cat_id = product.get("category_id")
                        if cat_id:
                            print(f"\n📌 商品分类: {self.format_category_name(cat_id)}")
                except:
                    pass
            
            elif choice == "5":
                # 发布商品
                if not self.token:
                    print("请先登录!")
                    continue
                    
                print("\n📝 发布新商品")
                print("="*50)
                
                # 显示分类树供用户参考
                self.show_category_tree()
                
                try:
                    title = input("\n商品标题: ").strip()
                    description = input("商品描述: ").strip()
                    price = float(input("价格: ").strip())
                    condition_level = int(input("新旧程度(1-10): ").strip())
                    category_id = int(input("分类ID: ").strip())
                    contact_info = input("联系方式: ").strip()
                    
                    # 显示选择的分类
                    print(f"\n📌 您选择的分类: {self.format_category_name(category_id)}")
                    
                    # 特殊分类提示
                    if category_id >= 600:
                        print("\n⚠️  提示: 您在'其他闲置'类目发布商品")
                        if category_id == 603:  # 食品饮料
                            print("   • 食品饮料: 请确保商品未开封且在保质期内")
                            print("   • 建议添加标签: 未开封、保质期充足")
                        elif category_id == 604:  # 宠物用品
                            print("   • 宠物用品: 禁止交易活体宠物")
                        elif category_id == 601:  # 免费赠送
                            print("   • 免费赠送: 请注明自提地点和时间")
                    
                    confirm = input("\n确认发布? (y/n): ").strip().lower()
                    if confirm != 'y':
                        print("已取消发布")
                        continue
                    
                    data = {
                        "title": title,
                        "description": description,
                        "price": price,
                        "conditionLevel": condition_level,
                        "categoryId": category_id,
                        "tags": [1, 2],  # 默认使用全新、几乎全新标签
                        "contactInfo": contact_info,
                        "onlineService": "",
                        "expireDays": 30,
                        "images": []
                    }
                    
                    response = self.session.post(f"{self.base_url}/products/create", 
                                               json=data, 
                                               headers=self.get_headers())
                    self.print_response(response)
                    
                except Exception as e:
                    print(f"❌ 输入错误: {e}")
            
            elif choice == "6":
                # 更新商品信息
                if not self.token:
                    print("请先登录!")
                    continue
                    
                product_id = input("商品ID: ").strip()
                
                print("\n📝 更新商品信息(直接回车保持原值):")
                title = input("新标题(可选): ").strip()
                description = input("新描述(可选): ").strip()
                price_input = input("新价格(可选): ").strip()
                condition_input = input("新旧程度(可选): ").strip()
                
                data = {}
                if title:
                    data["title"] = title
                if description:
                    data["description"] = description
                if price_input:
                    data["price"] = float(price_input)
                if condition_input:
                    data["conditionLevel"] = int(condition_input)
                
                if data:
                    response = self.session.put(f"{self.base_url}/products/update/{product_id}", 
                                              json=data, 
                                              headers=self.get_headers())
                    self.print_response(response)
                else:
                    print("未输入任何更新内容")
            
            elif choice == "7":
                # 收藏商品
                if not self.token:
                    print("请先登录!")
                    continue
                    
                product_id = input("商品ID: ").strip()
                response = self.session.post(f"{self.base_url}/products/favorite/{product_id}", 
                                           headers=self.get_headers())
                self.print_response(response)
            
            elif choice == "8":
                # 获取收藏列表
                if not self.token:
                    print("请先登录!")
                    continue
                    
                response = self.session.get(f"{self.base_url}/products/favorites", 
                                          headers=self.get_headers())
                self.print_response(response)
                
                # 显示收藏统计
                try:
                    data = response.json()
                    if data.get("code") == 200:
                        items = data.get("data", {}).get("list", [])
                        print(f"\n❤️ 您收藏了 {len(items)} 件商品")
                except:
                    pass
            
            elif choice == "9":
                # 获取我的商品
                if not self.token:
                    print("请先登录!")
                    continue
                    
                response = self.session.get(f"{self.base_url}/products/my", 
                                          headers=self.get_headers())
                self.print_response(response)
                
                # 显示我的商品统计
                try:
                    data = response.json()
                    if data.get("code") == 200:
                        items = data.get("data", {}).get("list", [])
                        print(f"\n📦 您发布了 {len(items)} 件商品")
                except:
                    pass
            
            elif choice == "10":
                # 获取推荐商品
                if not self.token:
                    print("请先登录!")
                    continue
                
                try:
                    page = int(input("页码(默认1): ").strip() or "1")
                    page_size = int(input("每页数量(默认20): ").strip() or "20")
                    
                    params = {"page": page, "pageSize": page_size}
                    response = self.session.get(f"{self.base_url}/products/recommend", 
                                              params=params,
                                              headers=self.get_headers())
                    self.print_response(response)
                    
                    # 添加推荐分析
                    try:
                        data = response.json()
                        if data.get("code") == 200:
                            items = data.get("data", {}).get("list", [])
                            total = data.get("data", {}).get("total", 0)
                            print(f"\n🎯 为您推荐 {len(items)} 件商品 (共 {total} 件)")
                            
                            # 统计推荐商品的分类分布
                            if items:
                                from collections import Counter
                                categories = []
                                for item in items:
                                    cat_id = item.get("category_id")
                                    if cat_id:
                                        categories.append(self.format_category_name(cat_id))
                                
                                if categories:
                                    cat_counter = Counter(categories)
                                    print("\n📊 推荐商品分类分布:")
                                    for cat_name, count in cat_counter.most_common(5):
                                        print(f"  • {cat_name}: {count}件")
                            
                            # 结构校验
                            assert isinstance(items, list), "list 应为数组"
                            if len(items) > 0:
                                sample = items[0]
                                required_keys = ["id", "title", "price", "category_id", "weight"]
                                for k in required_keys:
                                    assert k in sample, f"缺少字段: {k}"
                    except Exception as e:
                        print(f"解析推荐结果失败: {e}")
                except Exception as e:
                    print(f"输入错误: {e}")
            
            elif choice == "0":
                break
            else:
                print("无效选择!")
    
    def test_transactions_module(self):
        print("\n=== 交易管理模块测试 ===")
        
        while True:
            print("\n1. 创建交易")
            print("2. 完成交易")
            print("3. 取消交易")
            print("4. 获取交易详情")
            print("5. 获取我的交易列表")
            print("0. 返回主菜单")
            
            choice = input("请选择操作: ").strip()
            
            if choice == "1":
                # 创建交易
                if not self.token:
                    print("请先登录!")
                    continue
                    
                product_id = input("商品ID: ").strip()
                data = {"productId": int(product_id)}
                
                response = self.session.post(f"{self.base_url}/transactions/create", 
                                           json=data, 
                                           headers=self.get_headers())
                self.print_response(response)
            
            elif choice == "2":
                # 完成交易
                if not self.token:
                    print("请先登录!")
                    continue
                    
                transaction_id = input("交易ID: ").strip()
                response = self.session.post(f"{self.base_url}/transactions/complete/{transaction_id}", 
                                           headers=self.get_headers())
                self.print_response(response)
            
            elif choice == "3":
                # 取消交易
                if not self.token:
                    print("请先登录!")
                    continue
                    
                transaction_id = input("交易ID: ").strip()
                data = {"reason": "测试取消原因"}
                response = self.session.post(f"{self.base_url}/transactions/cancel/{transaction_id}", 
                                           json=data, 
                                           headers=self.get_headers())
                self.print_response(response)
            
            elif choice == "4":
                # 获取交易详情
                if not self.token:
                    print("请先登录!")
                    continue
                    
                transaction_id = input("交易ID: ").strip()
                response = self.session.get(f"{self.base_url}/transactions/detail/{transaction_id}", 
                                          headers=self.get_headers())
                self.print_response(response)
            
            elif choice == "5":
                # 获取我的交易列表
                if not self.token:
                    print("请先登录!")
                    continue
                    
                response = self.session.get(f"{self.base_url}/transactions/my", 
                                          headers=self.get_headers())
                self.print_response(response)
            
            elif choice == "0":
                break
            else:
                print("无效选择!")
    
    def test_search_module(self):
        print("\n=== 搜索功能模块测试 ===")
        
        while True:
            print("\n1. 搜索商品")
            print("2. 搜索用户")
            print("3. 获取搜索建议")
            print("0. 返回主菜单")
            
            choice = input("请选择操作: ").strip()
            
            if choice == "1":
                # 搜索商品
                keyword = input("搜索关键词: ").strip()
                params = {
                    "keyword": keyword,
                    "page": 1,
                    "pageSize": 10
                }
                response = self.session.get(f"{self.base_url}/search/products", 
                                          params=params, 
                                          headers=self.get_headers(False))
                self.print_response(response)
                
                # 显示搜索结果统计
                try:
                    data = response.json()
                    if data.get("code") == 200:
                        items = data.get("data", {}).get("list", [])
                        total = data.get("data", {}).get("total", 0)
                        print(f"\n🔍 找到 {total} 件相关商品")
                        
                        # 显示搜索结果的分类分布
                        if items:
                            from collections import Counter
                            categories = []
                            for item in items[:10]:
                                cat_id = item.get("category_id")
                                if cat_id:
                                    categories.append(self.format_category_name(cat_id))
                            
                            if categories:
                                cat_counter = Counter(categories)
                                print("搜索结果分类:")
                                for cat_name, count in cat_counter.most_common(3):
                                    print(f"  • {cat_name}: {count}件")
                except:
                    pass
            
            elif choice == "2":
                # 搜索用户
                keyword = input("搜索关键词: ").strip()
                params = {
                    "keyword": keyword,
                    "page": 1,
                    "pageSize": 10
                }
                response = self.session.get(f"{self.base_url}/search/users", 
                                          params=params, 
                                          headers=self.get_headers(False))
                self.print_response(response)
            
            elif choice == "3":
                # 获取搜索建议
                keyword = input("搜索关键词(至少2字符): ").strip()
                params = {"keyword": keyword}
                response = self.session.get(f"{self.base_url}/search/suggest", 
                                          params=params, 
                                          headers=self.get_headers(False))
                self.print_response(response)
            
            elif choice == "0":
                break
            else:
                print("无效选择!")
    
    def test_admin_module(self):
        print("\n=== 管理员功能模块测试 ===")
        
        # 首先需要管理员登录
        if not self.admin_token:
            print("请先使用管理员账户登录:")
            username = input("管理员用户名: ").strip()
            password = input("管理员密码: ").strip()
            
            data = {
                "username": username,
                "password": password
            }
            
            response = self.session.post(f"{self.base_url}/auth/login", 
                                       json=data, 
                                       headers=self.get_headers(False))
            self.print_response(response)
            
            if response.status_code == 200:
                result = response.json()
                if result.get("code") == 200 and result["data"].get("is_admin") == 1:
                    self.admin_token = result["data"]["token"]
                    print("✅ 管理员登录成功!")
                else:
                    print("❌ 非管理员账户或登录失败!")
                    return
        
        while True:
            print("\n1. 获取用户列表")
            print("2. 调整用户信誉度")
            print("0. 返回主菜单")
            
            choice = input("请选择操作: ").strip()
            
            headers = {"Content-Type": "application/json", 
                      "Authorization": f"Bearer {self.admin_token}"}
            
            if choice == "1":
                # 获取用户列表
                response = self.session.get(f"{self.base_url}/admin/users", 
                                          headers=headers)
                self.print_response(response)
            
            elif choice == "2":
                # 调整用户信誉度
                user_id = input("用户ID: ").strip()
                delta = input("信誉度变化值 (+/-): ").strip()
                
                data = {
                    "userId": int(user_id),
                    "delta": int(delta)
                }
                
                response = self.session.put(f"{self.base_url}/admin/user/reputation", 
                                          json=data, 
                                          headers=headers)
                self.print_response(response)
            
            elif choice == "0":
                break
            else:
                print("无效选择!")
    
    def test_full_workflow(self):
        print("\n=== 完整流程测试 ===")
        print("将模拟完整的用户购物流程...")
        
        # 1. 用户注册
        print("\n1. 用户注册")
        register_data = {
            "username": f"testuser_{int(datetime.now().timestamp())}",
            "password": "test123456",
            "email": f"test{int(datetime.now().timestamp())}@emails.bjut.edu.cn",
            "major": 1,
            "grade": 2,
            "gender": 1,
            "interest_tags": [1, 3, 5]
        }
        
        response = self.session.post(f"{self.base_url}/auth/register", 
                                   json=register_data, 
                                   headers=self.get_headers(False))
        print(f"注册响应: {response.status_code}")
        
        if response.status_code == 200:
            result = response.json()
            if result.get("code") == 200:
                self.token = result["data"]["token"]
                print("✓ 用户注册成功")
            else:
                print(f"✗ 用户注册失败: {result.get('message')}")
                return False
        else:
            print(f"✗ 用户注册失败: {response.text}")
            return False
        
        # 2. 获取商品分类
        print("\n2. 获取商品分类")
        self.show_category_tree()
        response = self.session.get(f"{self.base_url}/products/categories", 
                                  headers=self.get_headers(False))
        print(f"分类响应: {response.status_code}")
        if response.status_code != 200: return False
        
        # 3. 浏览商品列表
        print("\n3. 浏览商品列表")
        params = {"page": 1, "pageSize": 5}
        response = self.session.get(f"{self.base_url}/products/list", 
                                  params=params, 
                                  headers=self.get_headers(False))
        print(f"商品列表响应: {response.status_code}")
        if response.status_code != 200: return False
        
        # 4. 查看商品详情
        print("\n4. 查看商品详情")
        product_id = None
        if response.status_code == 200:
            result = response.json()
            if result.get("code") == 200 and result["data"]["list"]:
                product_id = result["data"]["list"][0]["id"]
                response = self.session.get(f"{self.base_url}/products/detail/{product_id}", 
                                          headers=self.get_headers())
                print(f"商品详情响应: {response.status_code}")
                
                # 显示商品分类
                try:
                    data = response.json()
                    if data.get("code") == 200:
                        product = data.get("data", {})
                        cat_id = product.get("category_id")
                        if cat_id:
                            print(f"商品分类: {self.format_category_name(cat_id)}")
                except:
                    pass
                    
                if response.status_code != 200: return False
            else:
                print("⚠ 没有商品可供测试详情")
        
        # 5. 收藏商品
        if product_id:
            print("\n5. 收藏商品")
            response = self.session.post(f"{self.base_url}/products/favorite/{product_id}", 
                                       headers=self.get_headers())
            print(f"收藏响应: {response.status_code}")
            if response.status_code != 200: return False
        
        # 6. 搜索商品
        print("\n6. 搜索商品")
        params = {"keyword": "手机", "page": 1, "pageSize": 5}
        response = self.session.get(f"{self.base_url}/search/products", 
                                  params=params, 
                                  headers=self.get_headers(False))
        print(f"搜索响应: {response.status_code}")
        if response.status_code != 200: return False
        
        # 7. 清理测试数据
        print("\n7. 清理测试数据")
        
        # 删除发布的商品
        if product_id:
            print(f"正在删除测试商品 (ID: {product_id})...")
            response = self.session.delete(f"{self.base_url}/products/{product_id}", 
                                         headers=self.get_headers())
            print(f"删除商品响应: {response.status_code}")
            if response.status_code != 200: 
                print("⚠ 删除商品失败")
        
        # 删除测试用户
        if self.token:
            print("正在删除测试用户...")
            response = self.session.delete(f"{self.base_url}/auth/delete", 
                                         headers=self.get_headers())
            print(f"删除用户响应: {response.status_code}")
            if response.status_code != 200:
                print("⚠ 删除用户失败")
        
        print("\n✓ 完整流程测试完成!")
        return True
    
    def check_server_connection(self):
        """详细的服务器连接检查"""
        print("\n🔍 正在检查服务器连接...")
        
        # 检查基础URL
        base_url = self.base_url.replace("/api", "")
        print(f"服务器地址: {base_url}")
        
        # 测试根路径
        print("\n1. 测试根路径连接...")
        response = self.make_request("GET", base_url, timeout=10)
        if response is None:
            return False
        
        if response.status_code == 200:
            print("✓ 根路径连接正常")
        else:
            print(f"✗ 根路径连接异常 (状态码: {response.status_code})")
            return False
        
        # 测试API路径
        print("\n2. 测试API路径连接...")
        response = self.make_request("GET", self.base_url, timeout=10)
        if response is None:
            return False
        
        if response.status_code == 200:
            print("✓ API路径连接正常")
            return True
        else:
            print(f"✗ API路径连接异常 (状态码: {response.status_code})")
            return False
    
    def run(self):
        print("🐱 C2C二手猫商城系统 API 测试工具启动...")
        print(f"目标服务器: {self.base_url.replace('/api', '')}")
        
        # 询问是否启用调试模式
        debug_choice = input("是否启用调试模式? (y/n): ").strip().lower()
        if debug_choice == 'y':
            self.debug_mode = True
            print("🔧 调试模式已启用")
        
        # 测试服务器连接
        if not self.check_server_connection():
            print("\n❌ 服务器连接失败，请检查以下问题:")
            print("1. 确保后端服务正在运行")
            print("2. 检查端口配置 (当前端口: 3010)")
            print("3. 检查防火墙设置")
            print("4. 检查网络连接")
            
            retry = input("\n是否重试连接? (y/n): ").strip().lower()
            if retry == 'y':
                if not self.check_server_connection():
                    print("连接仍然失败，程序退出")
                    return
            else:
                print("程序退出")
                return
        
        print("\n✅ 服务器连接正常，开始测试...")
        
        while True:
            self.print_menu()
            choice = input("请选择测试模块: ").strip()
            
            if choice == "1":
                self.test_auth_module()
            elif choice == "2":
                self.test_products_module()
            elif choice == "3":
                self.test_transactions_module()
            elif choice == "4":
                self.test_search_module()
            elif choice == "5":
                self.test_admin_module()
            elif choice == "6":
                self.test_full_workflow()
            elif choice == "7":
                # 切换调试模式
                self.debug_mode = not self.debug_mode
                print(f"调试模式 {'已启用' if self.debug_mode else '已禁用'}")
            elif choice == "0":
                print("感谢使用，再见!")
                break
            else:
                print("无效选择，请重新输入!")

if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == '--ci':
        print("=== CI 模式启动 ===")
        tester = CatMarketAPITester(base_url="https://ershoumao.yhsun.cn/api")
        
        # CI 模式下，如果连接失败尝试等待
        import time
        max_retries = 5
        for i in range(max_retries):
            if tester.check_server_connection():
                break
            print(f"等待服务器启动 ({i+1}/{max_retries})...")
            time.sleep(5)
        else:
            print("❌ 服务器连接超时")
            sys.exit(1)
            
        success = tester.test_full_workflow()
        if success:
            print("所有测试通过")
            sys.exit(0)
        else:
            print("❌ 测试失败")
            sys.exit(1)
            
    tester = CatMarketAPITester()
    tester.run()