#!/usr/bin/env python
# -*- coding: utf-8 -*-
import sys
import json
from datetime import datetime
import os
from collections import defaultdict
try:
    from flask import Flask, request, jsonify
    from flask_cors import CORS
    flask_available = True
except Exception:
    flask_available = False
import logging
import argparse

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

if flask_available:
    app = Flask(__name__)
    CORS(app)

class SimpleRecommender:
    def __init__(self):
        self.users = {}
        self.items = {}
        self.ratings = defaultdict(dict)
        
    def init_test_data(self):
        test_users = ['2021001', '2021002', '2021003']
        for uid in test_users:
            self.users[uid] = {
                'user_id': uid,
                'department': 'Computer Science',
                'grade': '2021'
            }
        
        test_items = [
            ('ITEM001', 'iPhone 12', 'Electronics', 2500),
            ('ITEM002', 'Math Textbook', 'Books', 35),
            ('ITEM003', 'Bicycle', 'Transportation', 300),
            ('ITEM004', 'MacBook Pro', 'Electronics', 4500),
            ('ITEM005', 'English Test Book', 'Books', 25)
        ]
        
        for item_id, title, category, price in test_items:
            self.items[item_id] = {
                'item_id': item_id,
                'title': title,
                'category': category,
                'price': price,
                'seller_id': '2021001'
            }
        
        test_ratings = [
            ('2021001', 'ITEM001', 4.5),
            ('2021001', 'ITEM002', 5.0),
            ('2021002', 'ITEM003', 4.0),
            ('2021002', 'ITEM004', 4.8),
            ('2021003', 'ITEM001', 4.2)
        ]
        
        for uid, iid, rating in test_ratings:
            self.ratings[uid][iid] = rating
        
        print("Test data initialized successfully")
    
    def get_recommendations(self, user_id, top_n=5, category=None):
        if user_id not in self.users:
            return self.get_hot_items(top_n, category)
        
        scores = []
        for item_id, item in self.items.items():
            if item_id in self.ratings.get(user_id, {}):
                continue
            
            if category and item['category'] != category:
                continue
            
            score = 3.0
            scores.append({
                'item_id': item_id,
                'score': round(score, 2),
                'title': item['title'],
                'price': item['price'],
                'category': item['category']
            })
        
        scores.sort(key=lambda x: x['score'], reverse=True)
        return scores[:top_n]
    
    def get_hot_items(self, top_n=5, category=None):
        hot_items = []
        for item_id, item in self.items.items():
            if category and item['category'] != category:
                continue
            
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

recommender = SimpleRecommender()
recommender.init_test_data()

if flask_available:
    @app.route('/api/recommend', methods=['POST'])
    def api_recommend():
        try:
            data = request.get_json()
            if not data:
                return jsonify({'status': 'error', 'message': 'Invalid JSON'}), 400
            user_id = data.get('user_id')
            top_n = data.get('top_n', 5)
            category = data.get('category')
            if not user_id:
                return jsonify({'status': 'error', 'message': 'Missing user_id'}), 400
            recommendations = recommender.get_recommendations(user_id, top_n, category)
            return jsonify({
                'status': 'success',
                'user_id': user_id,
                'recommendations': recommendations
            })
        except Exception as e:
            return jsonify({'status': 'error', 'message': str(e)}), 500
    @app.route('/api/search', methods=['POST'])
    def api_search():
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
            return jsonify({'status': 'error', 'message': str(e)}), 500
    @app.route('/api/hot', methods=['GET'])
    def api_hot():
        try:
            top_n = int(request.args.get('top_n', 5))
            category = request.args.get('category')
            hot_items = recommender.get_hot_items(top_n, category)
            return jsonify({
                'status': 'success',
                'hot_items': hot_items
            })
        except Exception as e:
            return jsonify({'status': 'error', 'message': str(e)}), 500

def run_cli():
    parser = argparse.ArgumentParser()
    subparsers = parser.add_subparsers(dest='cmd')
    p1 = subparsers.add_parser('recommend')
    p1.add_argument('--user_id', required=True)
    p1.add_argument('--top_n', type=int, default=5)
    p1.add_argument('--category')
    p2 = subparsers.add_parser('hot')
    p2.add_argument('--top_n', type=int, default=5)
    p2.add_argument('--category')
    p3 = subparsers.add_parser('search')
    p3.add_argument('--keyword', required=True)
    args = parser.parse_args()
    if not args.cmd:
        parser.print_help()
        return
    if args.cmd == 'recommend':
        res = recommender.get_recommendations(args.user_id, args.top_n, args.category)
        print(json.dumps({'status': 'success', 'user_id': args.user_id, 'recommendations': res}, ensure_ascii=False, indent=2))
    elif args.cmd == 'hot':
        res = recommender.get_hot_items(args.top_n, args.category)
        print(json.dumps({'status': 'success', 'hot_items': res}, ensure_ascii=False, indent=2))
    elif args.cmd == 'search':
        keyword = args.keyword.lower()
        results = []
        for item_id, item in recommender.items.items():
            if keyword in item['title'].lower():
                results.append({'item_id': item_id, 'title': item['title'], 'price': item['price'], 'category': item['category']})
        print(json.dumps({'status': 'success', 'keyword': keyword, 'results': results, 'total': len(results)}, ensure_ascii=False, indent=2))

if __name__ == '__main__':
    if len(sys.argv) > 1:
        run_cli()
    else:
        print("=" * 50)
        print("CAMPUS TRADING SYSTEM STARTED")
        print("=" * 50)
        print("Server running at: http://127.0.0.1:5000")
        print("=" * 50)
        app.run(debug=True, host='127.0.0.1', port=5000)
