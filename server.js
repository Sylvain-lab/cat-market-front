require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const pkg = require('./package.json');

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const uploadsPath = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsPath)) {
    fs.mkdirSync(uploadsPath, { recursive: true });
}
app.use('/uploads', express.static(uploadsPath));

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const transactionRoutes = require('./routes/transactions');
const adminRoutes = require('./routes/admin');
const searchRoutes = require('./routes/search');

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/search', searchRoutes);

const getHealthPayload = () => ({
    code: 200,
    message: 'ok',
    data: {
        status: 'ok',
        version: pkg.version,
        git_sha: process.env.GIT_SHA || null,
        app_version: process.env.APP_VERSION || null,
        uptime_sec: Math.floor(process.uptime())
    }
});

app.get('/api/health', (req, res) => {
    res.json(getHealthPayload());
});

app.get('/health', (req, res) => {
    res.json({
        ...getHealthPayload(),
        data: {
            ...getHealthPayload().data,
            note: 'use /api/health for API-prefixed healthcheck'
        }
    });
});

app.get('/', (req, res) => {
    res.json({
        code: 200,
        message: '二手猫商城API服务运行中',
        version: pkg.version,
        endpoints: {
            auth: '/api/auth',
            products: '/api/products',
            transactions: '/api/transactions',
            admin: '/api/admin',
            search: '/api/search'
        }
    });
});

app.get('/api', (req, res) => {
    res.json({
        code: 200,
        message: '二手猫商城API',
        version: pkg.version,
        documentation: '/api/docs'
    });
});

app.use((err, req, res, _next) => {
    console.error(err.stack);
    if (err.message === '不支持的文件类型') {
        return res.json({ code: 400, message: '不支持的文件类型，仅支持jpg、png、gif、webp格式' });
    }
    res.status(500).json({
        code: 500,
        message: '服务器内部错误',
        error: err.message
    });
});

app.use((req, res) => {
    res.status(404).json({
        code: 404,
        message: '请求的资源不存在'
    });
});

if (require.main === module) {
    app.listen(port, () => {
        console.log(`二手猫商城API服务已启动`);
        console.log(`服务地址: http://localhost:${port}`);
        console.log(`API文档: http://localhost:${port}/api`);
    });
}

module.exports = app;
