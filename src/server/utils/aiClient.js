// utils/aiClient.js — 单例模式 AI 客户端
const { OpenAI } = require('openai');
require('dotenv').config();

let client = null;

function getAIClient() {
    if (!client) {
        const apiKey = process.env.HUNYUAN_API_KEY;
        if (!apiKey) {
            console.warn('未配置 HUNYUAN_API_KEY，AI 功能将不可用');
            return null;
        }
        client = new OpenAI({
            apiKey: apiKey,
            baseURL: 'https://api.hunyuan.cloud.tencent.com/v1'
        });
    }
    return client;
}

function getAIModel() {
    return process.env.HUNYUAN_MODEL || 'hunyuan-lite';
}

/**
 * 从 AI 响应文本中解析 JSON
 */
function parseAIJson(text) {
    if (!text) return null;
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    try {
        return JSON.parse(jsonMatch[0]);
    } catch (e) {
        console.error('解析 AI JSON 响应失败:', e.message);
        return null;
    }
}

module.exports = { getAIClient, getAIModel, parseAIJson };
