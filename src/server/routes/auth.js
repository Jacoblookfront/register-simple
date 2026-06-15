// routes/auth.js — 登录、注册、验证码、用户信息
const express = require('express');
const bcrypt = require('bcryptjs');
const svgCaptcha = require('svg-captcha');
const db = require('../db');
const { registerLimiter, captchaLimiter, usernameCheckLimiter } = require('../middleware/rateLimiter');
const { requireAuth } = require('../middleware/auth');
const { success, fail, badRequest } = require('../utils/response');

const router = express.Router();

// ============ 获取图形验证码 ============
router.get('/captcha', captchaLimiter, (req, res) => {
    const captcha = svgCaptcha.create({
        size: 4,
        ignoreChars: '0o1i',
        noise: 3,
        color: true,
        background: '#f9f7f1',
        width: 120,
        height: 40,
        fontSize: 50
    });

    req.session.captcha = captcha.text.toLowerCase();
    req.session.captchaTime = Date.now();

    return success(res, { svg: captcha.data });
});

// ============ 用户注册 ============
router.post('/register', registerLimiter, async (req, res) => {
    const { username, password, captcha } = req.body;

    if (!username || !password) {
        return badRequest(res, '用户名和密码不能为空');
    }

    // 先验证密码长度（避免浪费用户填验证码的时间）
    if (password.length < 6) {
        return badRequest(res, '密码长度不能少于6位');
    }

    // 验证验证码
    if (!captcha) {
        return badRequest(res, '请输入验证码');
    }
    if (!req.session.captcha) {
        return badRequest(res, '验证码已过期，请刷新');
    }

    const captchaAge = Date.now() - req.session.captchaTime;
    if (captchaAge > 5 * 60 * 1000) {
        return badRequest(res, '验证码已过期，请刷新');
    }

    if (captcha.toLowerCase() !== req.session.captcha) {
        return badRequest(res, '验证码错误');
    }

    // 验证通过后清除验证码
    delete req.session.captcha;
    delete req.session.captchaTime;

    try {
        // 检查用户名是否已存在
        const [existingUsers] = await db.query(
            'SELECT id FROM users WHERE username = ?',
            [username]
        );

        if (existingUsers.length > 0) {
            return badRequest(res, '用户名已存在');
        }

        // 密码加密
        const hashedPassword = await bcrypt.hash(password, 10);

        // 插入新用户
        const [result] = await db.query(
            'INSERT INTO users (username, password) VALUES (?, ?)',
            [username, hashedPassword]
        );

        return success(res, { id: result.insertId, username }, '注册成功');
    } catch (error) {
        console.error('注册失败:', error);
        return fail(res, '服务器错误，请稍后重试');
    }
});

// ============ 用户登录 ============
router.post('/login', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return badRequest(res, '用户名和密码不能为空');
    }

    try {
        const [users] = await db.query(
            'SELECT * FROM users WHERE username = ?',
            [username]
        );

        if (users.length === 0) {
            return badRequest(res, '用户名或密码错误');
        }

        const user = users[0];
        const isValidPassword = await bcrypt.compare(password, user.password);

        if (!isValidPassword) {
            return badRequest(res, '用户名或密码错误');
        }

        // 更新最后登录时间
        await db.query(
            'UPDATE users SET last_login_at = ? WHERE id = ?',
            [new Date(), user.id]
        );

        return success(res, {
            id: user.id,
            username: user.username,
            isAdmin: user.is_admin === 1,
            createdAt: user.created_at,
            lastLoginAt: new Date()
        }, '登录成功');
    } catch (error) {
        console.error('登录失败:', error);
        return fail(res, '服务器错误，请稍后重试');
    }
});

// ============ 检查用户名是否可用 ============
router.get('/check-username', usernameCheckLimiter, async (req, res) => {
    const { username } = req.query;

    if (!username) {
        return badRequest(res, '用户名不能为空');
    }

    try {
        const [users] = await db.query(
            'SELECT id FROM users WHERE username = ?',
            [username]
        );

        return success(res, {
            exists: users.length > 0,
            message: users.length > 0 ? '用户名已存在' : '用户名可用'
        });
    } catch (error) {
        console.error('检查用户名失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 更新用户资料 ============
router.put('/user/profile', async (req, res) => {
    const { userId, username, password } = req.body;

    if (!userId) {
        return badRequest(res, '用户 ID 不能为空');
    }

    try {
        const updateFields = [];
        const values = [];

        if (username) {
            const [existingUsers] = await db.query(
                'SELECT id FROM users WHERE username = ? AND id != ?',
                [username, userId]
            );

            if (existingUsers.length > 0) {
                return badRequest(res, '用户名已存在');
            }

            updateFields.push('username = ?');
            values.push(username);
        }

        if (password) {
            if (password.length < 6) {
                return badRequest(res, '密码长度不能少于 6 位');
            }
            const hashedPassword = await bcrypt.hash(password, 10);
            updateFields.push('password = ?');
            values.push(hashedPassword);
        }

        if (updateFields.length === 0) {
            return badRequest(res, '至少需要修改一项信息');
        }

        values.push(userId);
        await db.query(
            `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
            values
        );

        return success(res, { username }, '修改成功');
    } catch (error) {
        console.error('更新用户资料失败:', error);
        return fail(res, '服务器错误');
    }
});

module.exports = router;
