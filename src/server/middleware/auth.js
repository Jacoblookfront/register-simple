// middleware/auth.js — 认证中间件
const db = require('../db');

/**
 * 要求用户已登录（通过 userId header 或 body）
 * 将解析后的用户信息附加到 req.currentUser
 */
async function requireAuth(req, res, next) {
    const userId = req.body.userId || req.query.userId;
    // 对于 DELETE 请求，body 可能在其他地方
    // 我们统一用 getUserId 辅助函数

    if (!userId) {
        return res.status(400).json({ code: 400, message: '用户 ID 不能为空' });
    }

    try {
        const [users] = await db.query(
            'SELECT id, username, is_admin, created_at, last_login_at FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            return res.status(401).json({ code: 401, message: '用户不存在' });
        }

        req.currentUser = users[0];
        next();
    } catch (error) {
        console.error('认证中间件错误:', error);
        return res.status(500).json({ code: 500, message: '服务器错误' });
    }
}

/**
 * 要求管理员权限（需先通过 requireAuth）
 */
function requireAdmin(req, res, next) {
    if (!req.currentUser || req.currentUser.is_admin !== 1) {
        return res.status(403).json({ code: 403, message: '无权限执行此操作' });
    }
    next();
}

/**
 * 从请求中提取 userId（兼容 body, query, params）
 */
function getUserId(req) {
    return req.body.userId || req.body.adminId || req.query.userId || req.query.adminId;
}

module.exports = { requireAuth, requireAdmin, getUserId };
