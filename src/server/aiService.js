// aiService.js — AI 服务（重构后使用共享工具模块）
const { getAIClient, getAIModel, parseAIJson } = require('./utils/aiClient');
const { checkSensitiveWords } = require('./utils/sensitiveFilter');

async function checkWithHunyuanAI(content, type) {
    const client = getAIClient();
    if (!client) {
        console.warn('未配置混元API Key，使用本地规则检测');
        return null;
    }

    try {
        const prompt = `你是一个专业的文学内容审核助手。请严格审核以下内容是否符合${type === 'poem' ? '诗歌' : '玉言（格言警句）'}的格式和要求，以及是否包含敏感、不当内容。

审核标准：
1. 内容必须是${type === 'poem' ? '诗歌体裁，具有韵律美和意境' : '有哲理的格言、警句或感悟，语言精炼'}
2. 不能包含暴力、色情、政治敏感、违法等不良内容
3. 不能是无意义的乱码、重复字符或无关内容
4. ${type === 'poem' ? '诗句应该有意境、押韵或对仗' : '玉言应该有明确的观点和启发性'}

待审核内容：
"""${content}"""

请以JSON格式返回审核结果，格式如下：
{
  "passed": true或false,
  "reason": "通过或不通过的具体原因",
  "contentType": "poem或yuyan",
  "qualityScore": 0-100的评分
}`;

        const response = await client.chat.completions.create({
            model: getAIModel(),
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3,
            top_p: 0.8
        });

        const aiResponse = response.choices?.[0]?.message?.content;
        if (!aiResponse) {
            console.error('混元AI响应格式异常:', response);
            return null;
        }

        return parseAIJson(aiResponse);
    } catch (error) {
        console.error('混元AI检测失败:', error.message);
        return null;
    }
}

async function checkTagsWithHunyuanAI(tags) {
    const client = getAIClient();
    if (!client || !tags || tags.length === 0) return null;

    try {
        const tagsList = tags.join('、');
        const prompt = `你是一个专业的内容审核助手。请审核以下标签列表是否包含不正规、敏感、不当或违规的内容。

审核标准：
1. 不能包含暴力、色情、赌博、毒品、恐怖、反动、违法、犯罪等内容
2. 不能包含侮辱性、歧视性、攻击性的词汇
3. 不能包含低俗、淫秽、脏话等不当内容
4. 不能包含政治敏感、宗教极端等内容
5. 应该是正常的文学分类、主题或情感标签

待审核的标签列表：
"""${tagsList}"""

请以JSON格式返回审核结果，格式如下：
{
  "passed": true或false,
  "reason": "通过或不通过的具体原因，如果不通过请指出哪些标签有问题",
  "invalidTags": ["有问题的标签1", "有问题的标签2"]
}`;

        const response = await client.chat.completions.create({
            model: getAIModel(),
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3,
            top_p: 0.8
        });

        const aiResponse = response.choices?.[0]?.message?.content;
        if (!aiResponse) return null;

        return parseAIJson(aiResponse);
    } catch (error) {
        console.error('混元AI标签审核失败:', error.message);
        return null;
    }
}

async function aiCheckContent(content, type) {
    const result = { passed: true, reason: '', details: {} };

    // 1. 本地敏感词检测
    const sensitiveCheck = checkSensitiveWords(content);
    result.details.sensitiveCheck = sensitiveCheck;

    if (sensitiveCheck.hasSensitive) {
        result.passed = false;
        result.reason = `检测到敏感内容：${sensitiveCheck.matchedWords.join('、')}`;
        return result;
    }

    // 2. AI 审核
    const hunyuanResult = await checkWithHunyuanAI(content, type);

    if (hunyuanResult) {
        result.details.hunyuanAI = hunyuanResult;
        if (!hunyuanResult.passed) {
            result.passed = false;
            result.reason = hunyuanResult.reason || '内容不符合要求';
            return result;
        }
    } else {
        result.passed = false;
        result.reason = 'AI 审核服务暂时不可用，请稍后重试';
        return result;
    }

    return result;
}

async function aiCheckTags(tags) {
    const result = { passed: true, reason: '', invalidTags: [], details: {} };

    if (!tags || tags.length === 0) {
        result.passed = false;
        result.reason = '标签不能为空';
        return result;
    }

    // 1. 本地敏感词检测
    const allTagsText = tags.join(' ');
    const sensitiveCheck = checkSensitiveWords(allTagsText);
    result.details.sensitiveCheck = sensitiveCheck;

    if (sensitiveCheck.hasSensitive) {
        const invalidTagsList = tags.filter(tag => checkSensitiveWords(tag).hasSensitive);
        result.passed = false;
        result.invalidTags = invalidTagsList;
        result.reason = `标签中包含敏感内容：${sensitiveCheck.matchedWords.join('、')}`;
        return result;
    }

    // 2. AI 审核
    const hunyuanResult = await checkTagsWithHunyuanAI(tags);

    if (hunyuanResult) {
        result.details.hunyuanAI = hunyuanResult;
        if (!hunyuanResult.passed) {
            result.passed = false;
            result.invalidTags = hunyuanResult.invalidTags || [];
            result.reason = hunyuanResult.reason || '标签不符合规范';
            return result;
        }
    } else {
        result.passed = false;
        result.reason = 'AI 标签审核服务暂时不可用，请稍后重试';
        return result;
    }

    return result;
}

module.exports = { aiCheckContent, aiCheckTags, checkSensitiveWords, checkWithHunyuanAI };
