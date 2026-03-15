const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const userModel = require('../models/User');
const { generateToken, authMiddleware } = require('../middleware/auth');

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@(emails\.bjut\.edu\.cn|bjut\.edu\.cn)$/;

const registerValidation = [
    body('username')
        .isLength({ min: 3, max: 50 })
        .withMessage('用户名长度需在3-50字符之间')
        .matches(/^[a-zA-Z0-9_]+$/)
        .withMessage('用户名只能包含字母、数字和下划线'),
    body('password')
        .isLength({ min: 6, max: 100 })
        .withMessage('密码长度需在6-100字符之间'),
    body('email')
        .matches(EMAIL_REGEX)
        .withMessage('请使用@emails.bjut.edu.cn或@bjut.edu.cn邮箱')
];

const loginValidation = [
    body('username').notEmpty().withMessage('用户名不能为空'),
    body('password').notEmpty().withMessage('密码不能为空')
];

router.post('/register', registerValidation, async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.json({ code: 400, message: errors.array()[0].msg });
    }

    const { username, password, email, major, grade, gender, interest_tags } = req.body;

    const result = await userModel.create(
        username,
        password,
        email,
        major,
        grade,
        gender,
        interest_tags
    );

    if (result.code === 200) {
        const token = generateToken({
            id: result.data.userId,
            username,
            is_admin: false
        });
        result.data.token = token;
    }

    res.json(result);
});

router.post('/login', loginValidation, async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.json({ code: 400, message: errors.array()[0].msg });
    }

    const { username, password } = req.body;
    const result = await userModel.login(username, password);

    if (result.code === 200) {
        const token = generateToken({
            id: result.data.id,
            username: result.data.username,
            is_admin: result.data.is_admin
        });
        result.data.token = token;
    }

    res.json(result);
});

router.get('/profile', authMiddleware, async (req, res) => {
    const result = await userModel.getById(req.user.id);
    res.json(result);
});

router.put('/profile', authMiddleware, async (req, res) => {
    const result = await userModel.update(req.user.id, req.body);
    res.json(result);
});

router.get('/user/:id', async (req, res) => {
    const result = await userModel.getById(parseInt(req.params.id));
    res.json(result);
});

router.post('/follow/:id', authMiddleware, async (req, res) => {
    const result = await userModel.follow(req.user.id, parseInt(req.params.id));
    res.json(result);
});

router.get('/followers', authMiddleware, async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const result = await userModel.getFollowers(req.user.id, page, pageSize);
    res.json(result);
});

router.get('/following', authMiddleware, async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const result = await userModel.getFollowing(req.user.id, page, pageSize);
    res.json(result);
});

router.get('/check-follow/:id', authMiddleware, async (req, res) => {
    const isFollowing = await userModel.checkFollowStatus(req.user.id, parseInt(req.params.id));
    res.json({ code: 200, data: { is_following: isFollowing } });
});

router.delete('/delete', authMiddleware, async (req, res) => {
    const result = await userModel.delete(req.user.id);
    res.json(result);
});

module.exports = router;
