const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const productModel = require('../models/Product');
const { authMiddleware, optionalAuth } = require('../middleware/auth');

const uploadDir = path.join(__dirname, '../uploads/products');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const ext = path.extname(file.originalname);
        cb(null, `product_${Date.now()}_${Math.random().toString(36).substr(2, 6)}${ext}`);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: function (req, file, cb) {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (!allowedTypes.includes(file.mimetype)) {
            return cb(new Error('不支持的文件类型'));
        }
        cb(null, true);
    }
});

router.post('/create', authMiddleware, async (req, res) => {
    const { title, description, price, conditionLevel, categoryId, tags, contactInfo, onlineService, expireDays, images } = req.body;

    if (!title || !price || !contactInfo) {
        return res.json({ code: 400, message: '标题、价格和联系方式为必填项' });
    }

    const productData = {
        title,
        description,
        price,
        conditionLevel: conditionLevel || 5,
        categoryId,
        tags,
        contactInfo,
        onlineService,
        expireDays: expireDays || 30,
        images
    };

    const result = await productModel.create(req.user.id, productData);
    res.json(result);
});

router.post('/upload', authMiddleware, upload.array('images', 9), (req, res) => {
    if (!req.files || req.files.length === 0) {
        return res.json({ code: 400, message: '请选择要上传的图片' });
    }

    const imageUrls = req.files.map(file => `/uploads/products/${file.filename}`);
    res.json({ code: 200, message: '上传成功', data: { images: imageUrls } });
});

router.get('/detail/:id', optionalAuth, async (req, res) => {
    const userId = req.user ? req.user.id : null;
    const result = await productModel.getById(parseInt(req.params.id), userId);
    res.json(result);
});

router.put('/update/:id', authMiddleware, async (req, res) => {
    const result = await productModel.update(parseInt(req.params.id), req.user.id, req.body);
    res.json(result);
});

router.put('/status/:id', authMiddleware, async (req, res) => {
    const { status } = req.body;
    if (![1, 2, 3].includes(status)) {
        return res.json({ code: 400, message: '无效的状态值' });
    }
    const result = await productModel.updateStatus(parseInt(req.params.id), req.user.id, status);
    res.json(result);
});

router.delete('/:id', authMiddleware, async (req, res) => {
    const result = await productModel.delete(parseInt(req.params.id), req.user.id);
    res.json(result);
});

router.get('/list', optionalAuth, async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const filters = {
        categoryId: req.query.categoryId ? parseInt(req.query.categoryId) : null,
        sellerId: req.query.sellerId ? parseInt(req.query.sellerId) : null,
        minPrice: req.query.minPrice ? parseFloat(req.query.minPrice) : null,
        maxPrice: req.query.maxPrice ? parseFloat(req.query.maxPrice) : null,
        conditionLevel: req.query.conditionLevel ? parseInt(req.query.conditionLevel) : null,
        sortBy: req.query.sortBy || null
    };

    const result = await productModel.getList(filters, page, pageSize);
    res.json(result);
});

router.get('/recommend', authMiddleware, async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const result = await productModel.getRecommendList(req.user.id, page, pageSize);
    res.json(result);
});

router.post('/favorite/:id', authMiddleware, async (req, res) => {
    const result = await productModel.toggleFavorite(req.user.id, parseInt(req.params.id));
    res.json(result);
});

router.get('/favorites', authMiddleware, async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const result = await productModel.getFavorites(req.user.id, page, pageSize);
    res.json(result);
});

router.get('/my', authMiddleware, async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const status = req.query.status ? parseInt(req.query.status) : null;
    const result = await productModel.getMyProducts(req.user.id, status, page, pageSize);
    res.json(result);
});

router.get('/categories', async (req, res) => {
    const db = require('../config/db');
    try {
        const [rows] = await db.execute('SELECT * FROM categories ORDER BY sort_order');
        res.json({ code: 200, data: rows });
    } catch (error) {
        res.json({ code: 500, message: '获取分类失败' });
    }
});

router.get('/tags', async (req, res) => {
    const db = require('../config/db');
    try {
        const [rows] = await db.execute('SELECT * FROM product_tags');
        res.json({ code: 200, data: rows });
    } catch (error) {
        res.json({ code: 500, message: '获取标签失败' });
    }
});

module.exports = router;
