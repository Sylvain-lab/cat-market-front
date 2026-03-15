const express = require('express');
const router = express.Router();
const db = require('../config/db');
const userModel = require('../models/User');
const transactionModel = require('../models/Transaction');
const recommendWeightModel = require('../models/RecommendWeight');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

router.use(authMiddleware);
router.use(adminMiddleware);

router.get('/users', async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const offset = (page - 1) * pageSize;

    try {
        const [rows] = await db.execute(
            `SELECT id, username, email, major, grade, gender, avatar, reputation, 
                    follower_count, created_at, last_login, is_admin
             FROM users 
             ORDER BY created_at DESC 
             LIMIT ? OFFSET ?`,
            [pageSize, offset]
        );

        const [countRows] = await db.execute('SELECT COUNT(*) as total FROM users');

        res.json({
            code: 200,
            data: {
                list: rows,
                total: countRows[0].total,
                page,
                pageSize
            }
        });
    } catch (error) {
        res.json({ code: 500, message: '获取用户列表失败: ' + error.message });
    }
});

router.put('/user/reputation', async (req, res) => {
    const { userId, delta } = req.body;

    if (!userId || delta === undefined) {
        return res.json({ code: 400, message: '缺少必要参数' });
    }

    const result = await userModel.updateReputation(userId, delta);
    res.json(result);
});

router.get('/products', async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const status = req.query.status;
    const offset = (page - 1) * pageSize;

    try {
        let whereClause = '1=1';
        const values = [];

        if (status !== undefined) {
            whereClause += ' AND p.status = ?';
            values.push(parseInt(status));
        }

        const [rows] = await db.execute(
            `SELECT p.*, u.username as seller_name, c.name as category_name
             FROM products p
             JOIN users u ON p.seller_id = u.id
             LEFT JOIN categories c ON p.category_id = c.id
             WHERE ${whereClause}
             ORDER BY p.created_at DESC 
             LIMIT ? OFFSET ?`,
            [...values, pageSize, offset]
        );

        const [countRows] = await db.execute(
            `SELECT COUNT(*) as total FROM products p WHERE ${whereClause}`,
            values
        );

        res.json({
            code: 200,
            data: {
                list: rows,
                total: countRows[0].total,
                page,
                pageSize
            }
        });
    } catch (error) {
        res.json({ code: 500, message: '获取商品列表失败: ' + error.message });
    }
});

router.put('/product/status', async (req, res) => {
    const { productId, status } = req.body;

    if (!productId || !status) {
        return res.json({ code: 400, message: '缺少必要参数' });
    }

    try {
        await db.execute('UPDATE products SET status = ? WHERE id = ?', [status, productId]);
        res.json({ code: 200, message: '状态更新成功' });
    } catch (error) {
        res.json({ code: 500, message: '更新失败: ' + error.message });
    }
});

router.get('/transactions', async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const result = await transactionModel.getAllTransactions(page, pageSize);
    res.json(result);
});

router.get('/user/:userId/weights', async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 50;
    const result = await recommendWeightModel.getUserWeights(parseInt(req.params.userId), page, pageSize);
    res.json(result);
});

router.put('/user/weight', async (req, res) => {
    const { userId, productId, delta } = req.body;

    if (!userId || !productId || delta === undefined) {
        return res.json({ code: 400, message: '缺少必要参数' });
    }

    const result = await recommendWeightModel.updateWeight(userId, productId, delta);
    res.json(result);
});

router.put('/user/weight/set', async (req, res) => {
    const { userId, productId, weight } = req.body;

    if (!userId || !productId || weight === undefined) {
        return res.json({ code: 400, message: '缺少必要参数' });
    }

    const result = await recommendWeightModel.setWeight(userId, productId, weight);
    res.json(result);
});

router.put('/user/weights/batch', async (req, res) => {
    const { userId, updates } = req.body;

    if (!userId || !updates || !Array.isArray(updates)) {
        return res.json({ code: 400, message: '缺少必要参数' });
    }

    const result = await recommendWeightModel.batchUpdateWeight(userId, updates);
    res.json(result);
});

router.get('/stats', async (req, res) => {
    try {
        const [userCount] = await db.execute('SELECT COUNT(*) as count FROM users');
        const [productCount] = await db.execute('SELECT COUNT(*) as count FROM products');
        const [sellingCount] = await db.execute('SELECT COUNT(*) as count FROM products WHERE status = 1');
        const [soldCount] = await db.execute('SELECT COUNT(*) as count FROM products WHERE status = 2');
        const [transactionCount] = await db.execute('SELECT COUNT(*) as count FROM transactions');
        const [completedCount] = await db.execute('SELECT COUNT(*) as count FROM transactions WHERE status = 1');

        res.json({
            code: 200,
            data: {
                userCount: userCount[0].count,
                productCount: productCount[0].count,
                sellingCount: sellingCount[0].count,
                soldCount: soldCount[0].count,
                transactionCount: transactionCount[0].count,
                completedCount: completedCount[0].count
            }
        });
    } catch (error) {
        res.json({ code: 500, message: '获取统计数据失败: ' + error.message });
    }
});

router.get('/majors', async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM majors ORDER BY id');
        res.json({ code: 200, data: rows });
    } catch (error) {
        res.json({ code: 500, message: '获取专业列表失败' });
    }
});

router.get('/grades', async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM grades ORDER BY year');
        res.json({ code: 200, data: rows });
    } catch (error) {
        res.json({ code: 500, message: '获取年级列表失败' });
    }
});

router.get('/interest-tags', async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM interest_tags ORDER BY id');
        res.json({ code: 200, data: rows });
    } catch (error) {
        res.json({ code: 500, message: '获取兴趣标签失败' });
    }
});

module.exports = router;
