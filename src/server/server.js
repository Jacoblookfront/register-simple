// server.js — 与君赏 后端服务入口
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const session = require('express-session');

const app = express();

// 信任 Nginx 反代 — 必须在路由模块加载前设置
// （因为 rate-limiter 在模块加载时验证 x-forwarded-for）
app.set('trust proxy', 1);

// 路由模块
const authRoutes = require('./routes/auth');
const sentencesRoutes = require('./routes/sentences');
const adminRoutes = require('./routes/admin');
const aiRoutes = require('./routes/ai');

// ============ 中间件 ============
app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true
}));
app.use(express.json());

// Session配置（用于存储验证码）
app.use(session({
    secret: process.env.SESSION_SECRET || 'change-me-in-production',
    resave: false,
    saveUninitialized: true,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: 5 * 60 * 1000 // 5分钟
    }
}));

// ============ 路由注册 ============
app.use('/api', authRoutes);       // /api/login, /api/register, /api/captcha, /api/check-username, /api/user/profile
app.use('/api/sentences', sentencesRoutes);  // /api/sentences/...
app.use('/api', adminRoutes);      // /api/users/..., /api/appeals/..., /api/sentences/pending-review, etc.

// 为了兼容前端旧路径，sentences 路由同时挂载到 /api (提供 /api/tags, /api/ai/check-content)
app.use('/api', sentencesRoutes);

app.use('/api', aiRoutes);         // /api/generate-poem-challenge, /api/verify-poem-answer

// ============ 健康检查 ============
app.get('/api/health', (req, res) => {
    res.json({ code: 200, message: 'ok', uptime: process.uptime() });
});

// ============ 全局错误处理 ============
app.use((err, req, res, next) => {
    console.error('未捕获错误:', err);
    res.status(500).json({ code: 500, message: '服务器内部错误' });
});

// ============ 启动服务器 ============
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
    console.log('=================================');
    console.log(`  📝 与君赏 服务已启动`);
    console.log(`  🔗 http://localhost:${PORT}`);
    console.log(`  📋 环境: ${process.env.NODE_ENV || 'development'}`);
    console.log('=================================');
    console.log('接口列表:');
    console.log('  POST   /api/register                  用户注册');
    console.log('  POST   /api/login                     用户登录');
    console.log('  GET    /api/captcha                   获取验证码');
    console.log('  GET    /api/check-username            检查用户名');
    console.log('  PUT    /api/user/profile              更新用户资料');
    console.log('  POST   /api/sentences                 创建句子');
    console.log('  GET    /api/sentences/today           今日句子');
    console.log('  GET    /api/sentences/search          搜索句子');
    console.log('  GET    /api/sentences/poems           所有诗句');
    console.log('  GET    /api/sentences/yuyans          所有玉言');
    console.log('  GET    /api/sentences/yesterday-best  昨日最佳');
    console.log('  POST   /api/sentences/:id/like        点赞/取消点赞');
    console.log('  DELETE /api/sentences/:id             删除句子');
    console.log('  GET    /api/sentences/my-uploads      我的上传');
    console.log('  GET    /api/sentences/tags            所有标签');
    console.log('  POST   /api/sentences/ai/check-content AI内容检测');
    console.log('  GET    /api/users/list                用户列表(管理员)');
    console.log('  DELETE /api/users/:id                 删除用户(管理员)');
    console.log('  GET    /api/sentences/pending-review  待审核(管理员)');
    console.log('  POST   /api/sentences/review          审核句子(管理员)');
    console.log('  POST   /api/sentences/reject          拒绝句子(管理员)');
    console.log('  POST   /api/appeals/submit            提交申诉');
    console.log('  GET    /api/appeals/my-appeals        我的申诉');
    console.log('  GET    /api/appeals/pending           待审核申诉(管理员)');
    console.log('  POST   /api/appeals/review            审核申诉(管理员)');
    console.log('  POST   /api/generate-poem-challenge   生成诗词挑战');
    console.log('  POST   /api/verify-poem-answer        验证诗词答案');
    console.log('=================================');
});
