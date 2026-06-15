// middleware/rateLimiter.js — 限流配置
const rateLimit = require('express-rate-limit');

const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: { code: 429, message: '注册尝试次数过多，请15分钟后再试' },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false }
});

const captchaLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 20,
    message: { code: 429, message: '获取验证码次数过多，请稍后再试' },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false }
});

const usernameCheckLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 30,
    message: { code: 429, message: '检查用户名次数过多，请稍后再试' },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false }
});

module.exports = { registerLimiter, captchaLimiter, usernameCheckLimiter };
