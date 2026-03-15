const express = require('express');
const router = express.Router();
const transactionModel = require('../models/Transaction');
const { authMiddleware } = require('../middleware/auth');

router.post('/create', authMiddleware, async (req, res) => {
    const { productId } = req.body;
    
    if (!productId) {
        return res.json({ code: 400, message: '商品ID不能为空' });
    }

    const result = await transactionModel.create(productId, req.user.id);
    res.json(result);
});

router.post('/complete/:id', authMiddleware, async (req, res) => {
    const result = await transactionModel.complete(parseInt(req.params.id), req.user.id);
    res.json(result);
});

router.post('/cancel/:id', authMiddleware, async (req, res) => {
    const { reason } = req.body;
    const result = await transactionModel.cancel(parseInt(req.params.id), req.user.id, reason);
    res.json(result);
});

router.get('/detail/:id', authMiddleware, async (req, res) => {
    const result = await transactionModel.getById(parseInt(req.params.id));
    res.json(result);
});

router.get('/by-no/:transactionNo', authMiddleware, async (req, res) => {
    const result = await transactionModel.getByNo(req.params.transactionNo);
    res.json(result);
});

router.get('/my', authMiddleware, async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const role = req.query.role || 'all';
    const status = req.query.status !== undefined ? parseInt(req.query.status) : null;

    const result = await transactionModel.getMyTransactions(req.user.id, role, status, page, pageSize);
    res.json(result);
});

module.exports = router;
