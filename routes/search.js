const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { optionalAuth } = require('../middleware/auth');

router.get('/products', optionalAuth, async (req, res) => {
    const { keyword, page = 1, pageSize = 20, categoryId, minPrice, maxPrice, sortBy } = req.query;

    if (!keyword || keyword.trim() === '') {
        return res.json({ code: 400, message: '请输入搜索关键词' });
    }

    try {
        const offset = (parseInt(page) - 1) * parseInt(pageSize);
        const conditions = ['p.status = 1'];
        const values = [];

        // 使用 LIKE 进行模糊匹配，替换原来的 MATCH AGAINST
        conditions.push('(p.title LIKE ? OR p.description LIKE ?)');
        const searchPattern = `%${keyword.trim()}%`;
        values.push(searchPattern, searchPattern);

        if (categoryId) {
            conditions.push('p.category_id = ?');
            values.push(parseInt(categoryId));
        }

        if (minPrice) {
            conditions.push('p.price >= ?');
            values.push(parseFloat(minPrice));
        }

        if (maxPrice) {
            conditions.push('p.price <= ?');
            values.push(parseFloat(maxPrice));
        }

        const whereClause = conditions.join(' AND ');
        const countValues = [...values];

        let orderBy = 'p.publish_time DESC';
        if (sortBy === 'price_asc') {
            orderBy = 'p.price ASC';
        } else if (sortBy === 'price_desc') {
            orderBy = 'p.price DESC';
        } else if (sortBy === 'relevance') {
            // 简单相关性排序：标题匹配优先
            orderBy = 'CASE WHEN p.title LIKE ? THEN 1 ELSE 0 END DESC, p.publish_time DESC';
            values.push(searchPattern);
        }

        const [rows] = await db.execute(
            `SELECT p.id, p.title, p.price, p.condition_level, p.category_id, 
                    p.view_count, p.favorite_count, p.images, p.publish_time,
                    u.username as seller_name, u.avatar as seller_avatar, u.reputation as seller_reputation,
                    c.name as category_name
             FROM products p
             JOIN users u ON p.seller_id = u.id
             LEFT JOIN categories c ON p.category_id = c.id
             WHERE ${whereClause}
             ORDER BY ${orderBy}
             LIMIT ? OFFSET ?`,
            [...values, parseInt(pageSize), offset]
        );

        const [countRows] = await db.execute(
            `SELECT COUNT(*) as total FROM products p WHERE ${whereClause}`,
            countValues
        );

        const products = rows.map(p => ({
            ...p,
            images: p.images ? p.images.split(',') : []
        }));

        res.json({
            code: 200,
            message: '搜索成功',
            data: {
                list: products,
                total: countRows[0].total,
                page: parseInt(page),
                pageSize: parseInt(pageSize),
                keyword
            }
        });
    } catch (error) {
        res.json({ code: 500, message: '搜索失败: ' + error.message });
    }
});

router.get('/users', async (req, res) => {
    const { keyword, page = 1, pageSize = 20 } = req.query;

    if (!keyword || keyword.trim() === '') {
        return res.json({ code: 400, message: '请输入搜索关键词' });
    }

    try {
        const offset = (parseInt(page) - 1) * parseInt(pageSize);
        const searchPattern = `%${keyword.trim()}%`;

        const [rows] = await db.execute(
            `SELECT id, username, email, avatar, reputation, follower_count, created_at
             FROM users
             WHERE username LIKE ? OR email LIKE ?
             ORDER BY reputation DESC
             LIMIT ? OFFSET ?`,
            [searchPattern, searchPattern, parseInt(pageSize), offset]
        );

        const [countRows] = await db.execute(
            `SELECT COUNT(*) as total FROM users WHERE username LIKE ? OR email LIKE ?`,
            [searchPattern, searchPattern]
        );

        res.json({
            code: 200,
            message: '搜索成功',
            data: {
                list: rows,
                total: countRows[0].total,
                page: parseInt(page),
                pageSize: parseInt(pageSize),
                keyword
            }
        });
    } catch (error) {
        res.json({ code: 500, message: '搜索失败: ' + error.message });
    }
});

router.get('/suggest', async (req, res) => {
    const { keyword } = req.query;

    if (!keyword || keyword.trim().length < 2) {
        return res.json({ code: 200, data: { suggestions: [] } });
    }

    try {
        const searchPattern = `${keyword.trim()}%`;

        const [titleRows] = await db.execute(
            `SELECT DISTINCT title FROM products 
             WHERE status = 1 AND title LIKE ? 
             LIMIT 5`,
            [searchPattern]
        );

        const suggestions = titleRows.map(row => row.title);

        res.json({
            code: 200,
            data: { suggestions }
        });
    } catch (error) {
        res.json({ code: 500, message: '获取建议失败: ' + error.message });
    }
});

module.exports = router;
