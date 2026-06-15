// routes/ai.js — AI 诗词挑战
const express = require('express');
const { success, fail, badRequest } = require('../utils/response');
const { getAIClient, getAIModel, parseAIJson } = require('../utils/aiClient');

const router = express.Router();

// ============ 生成诗句挑战 ============
router.post('/generate-poem-challenge', async (req, res) => {
    try {
        const client = getAIClient();
        if (!client) {
            return fail(res, '未配置AI API Key');
        }

        const prompt = `你是一个古诗词专家，请从经典的唐诗宋词中选择一句著名的上句，并给出对应的下句。

严格要求：
1. 必须选择真实存在的古诗词，不能编造或修改
2. firstLine只包含上句（逗号前的部分），不能包含标点符号
3. secondLine只包含下句（逗号后的部分），不能包含标点符号
4. 上下句必须来自同一首诗，且顺序正确
5. 选择耳熟能详的经典诗句，不要太冷门
6. 返回的JSON格式必须严格符合示例

例如：
{
  "firstLine": "床前明月光",
  "secondLine": "疑是地上霜"
}

或者：
{
  "firstLine": "白日依山尽",
  "secondLine": "黄河入海流"
}

注意：
- 不要包含句号、逗号等任何标点符号
- 不要添加额外的字或词
- 确保文字与原版完全一致

请直接返回JSON格式，不要有其他文字说明。`;

        const response = await client.chat.completions.create({
            model: getAIModel(),
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.9,
            top_p: 0.7
        });

        const aiResponse = response.choices?.[0]?.message?.content;

        if (!aiResponse) {
            return fail(res, 'AI响应异常');
        }

        const result = parseAIJson(aiResponse);
        if (result) {
            return success(res, result);
        }

        return fail(res, '解析AI响应失败');
    } catch (error) {
        console.error('生成诗句挑战失败:', error.message);
        return fail(res, '生成诗句挑战失败');
    }
});

// ============ 验证诗句答案 ============
router.post('/verify-poem-answer', async (req, res) => {
    const { userAnswer, correctAnswer } = req.body;

    if (!userAnswer || !correctAnswer) {
        return badRequest(res, '缺少必要参数');
    }

    try {
        const client = getAIClient();
        if (!client) {
            return fail(res, '未配置AI API Key');
        }

        const prompt = `请判断用户回答的诗句是否与正确答案完全一致（允许标点符号的差异，但文字必须100%正确）。

正确答案：${correctAnswer}
用户回答：${userAnswer}

请返回JSON格式：
{
  "isCorrect": true或false,
  "reason": "判断原因"
}

注意：只有当文字内容完全一致时才返回true，标点符号可以忽略。`;

        const response = await client.chat.completions.create({
            model: getAIModel(),
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.1,
            top_p: 0.5
        });

        const aiResponse = response.choices?.[0]?.message?.content;

        if (!aiResponse) {
            return fail(res, 'AI响应异常');
        }

        const result = parseAIJson(aiResponse);
        if (result) {
            return success(res, result);
        }

        return fail(res, '解析AI响应失败');
    } catch (error) {
        console.error('验证诗句答案失败:', error.message);
        return fail(res, '验证诗句答案失败');
    }
});

module.exports = router;
