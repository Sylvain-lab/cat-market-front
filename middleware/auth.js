const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'cat_market_secret_key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const generateToken = (payload) => {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

const verifyToken = (token) => {
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch (error) {
        return null;
    }
};

const authMiddleware = (req, res, next) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
        return res.json({ code: 401, message: '未登录，请先登录' });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
        return res.json({ code: 401, message: 'Token已过期或无效，请重新登录' });
    }

    req.user = decoded;
    next();
};

const adminMiddleware = (req, res, next) => {
    if (!req.user || !req.user.is_admin) {
        return res.json({ code: 403, message: '无管理员权限' });
    }
    next();
};

const optionalAuth = (req, res, next) => {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (token) {
        const decoded = verifyToken(token);
        if (decoded) {
            req.user = decoded;
        }
    }
    next();
};

module.exports = {
    generateToken,
    verifyToken,
    authMiddleware,
    adminMiddleware,
    optionalAuth,
    JWT_SECRET,
    JWT_EXPIRES_IN
};
