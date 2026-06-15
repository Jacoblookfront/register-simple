// utils/response.js — 统一响应格式

function success(res, data = null, message = 'ok') {
    return res.json({ code: 200, message, data });
}

function fail(res, message = '服务器错误', code = 500) {
    return res.status(code).json({ code, message });
}

function badRequest(res, message) {
    return fail(res, message, 400);
}

function notFound(res, message = '资源不存在') {
    return fail(res, message, 404);
}

function forbidden(res, message = '无权限执行此操作') {
    return fail(res, message, 403);
}

module.exports = { success, fail, badRequest, notFound, forbidden };
