// routes/sentences.js — 句子 CRUD、搜索、点赞
const express = require('express');
const db = require('../db');
const { success, fail, badRequest, notFound, forbidden } = require('../utils/response');
const { batchGetTags, batchGetUserLikes } = require('../utils/batchQuery');
const { checkSensitiveWords } = require('../utils/sensitiveFilter');
const { getAIClient, getAIModel, parseAIJson } = require('../utils/aiClient');

const router = express.Router();

// ============ AI 内容审核辅助函数 ============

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
    const client = getAIClient();
    if (!client) {
        result.passed = false;
        result.reason = 'AI 审核服务暂未配置，请稍后重试';
        return result;
    }

    try {
        const typeName = type === 'poem' ? '诗歌' : '玉言（格言警句）';
        const prompt = `你是一个专业的文学内容审核助手。请严格审核以下内容是否符合${typeName}的格式和要求，以及是否包含敏感、不当内容。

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
            result.passed = false;
            result.reason = 'AI 审核服务返回异常，请稍后重试';
            return result;
        }

        const parsed = parseAIJson(aiResponse);
        if (parsed) {
            result.details.hunyuanAI = parsed;
            if (!parsed.passed) {
                result.passed = false;
                result.reason = parsed.reason || '内容不符合要求';
            }
        } else {
            result.passed = false;
            result.reason = 'AI 审核解析失败，请稍后重试';
        }
    } catch (error) {
        console.error('AI 内容审核失败:', error.message);
        result.passed = false;
        result.reason = 'AI 审核服务异常，请稍后重试';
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
    const client = getAIClient();
    if (!client) {
        result.passed = false;
        result.reason = 'AI 标签审核服务暂未配置';
        return result;
    }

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
        if (!aiResponse) {
            result.passed = false;
            result.reason = 'AI 标签审核服务返回异常';
            return result;
        }

        const parsed = parseAIJson(aiResponse);
        if (parsed) {
            result.details.hunyuanAI = parsed;
            if (!parsed.passed) {
                result.passed = false;
                result.invalidTags = parsed.invalidTags || [];
                result.reason = parsed.reason || '标签不符合规范';
            }
        } else {
            result.passed = false;
            result.reason = 'AI 标签审核解析失败';
        }
    } catch (error) {
        console.error('AI 标签审核失败:', error.message);
        result.passed = false;
        result.reason = 'AI 标签审核服务异常';
    }

    return result;
}

// ============ 批量附加标签和点赞状态 — 解决 N+1 问题 ============

async function enrichSentences(sentences, userId) {
    if (!sentences || sentences.length === 0) return sentences;

    const sentenceIds = sentences.map(s => s.id);

    const [tagsMap, likedSet] = await Promise.all([
        batchGetTags(db, sentenceIds),
        batchGetUserLikes(db, sentenceIds, userId)
    ]);

    for (const sentence of sentences) {
        sentence.tags = tagsMap.get(sentence.id) || [];
        sentence.isLiked = likedSet.has(sentence.id);
    }

    return sentences;
}

// ============ AI 内容预检 ============
router.post('/ai/check-content', async (req, res) => {
    const { content, type } = req.body;

    if (!content) {
        return badRequest(res, '内容不能为空');
    }

    try {
        const result = await aiCheckContent(content, type || 'poem');
        return success(res, result);
    } catch (error) {
        console.error('AI检测失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 创建句子 ============
router.post('/', async (req, res) => {
    const { content, tags, userId, type } = req.body;

    if (!content || !userId) {
        return badRequest(res, '句子内容和用户 ID 不能为空');
    }

    if (!tags || !Array.isArray(tags) || tags.length === 0) {
        return badRequest(res, '至少需要一个标签');
    }

    try {
        // AI 内容审核
        const aiResult = await aiCheckContent(content, type || 'poem');
        if (!aiResult.passed) {
            // 如果未通过，仍允许保存为 rejected 状态（用户可申诉）
            const [result] = await db.query(
                'INSERT INTO sentences (content, user_id, type, status) VALUES (?, ?, ?, ?)',
                [content, userId, type || 'poem', 'rejected']
            );
            return success(res, { id: result.insertId, status: 'rejected' }, `内容审核未通过：${aiResult.reason}`);
        }

        // AI 标签审核
        const tagsResult = await aiCheckTags(tags);
        if (!tagsResult.passed) {
            const [result] = await db.query(
                'INSERT INTO sentences (content, user_id, type, status) VALUES (?, ?, ?, ?)',
                [content, userId, type || 'poem', 'rejected']
            );
            return success(res, { id: result.insertId, status: 'rejected' }, `标签审核未通过：${tagsResult.reason}`);
        }

        // 审核通过
        const [result] = await db.query(
            'INSERT INTO sentences (content, user_id, type, status) VALUES (?, ?, ?, ?)',
            [content, userId, type || 'poem', 'approved']
        );

        const sentenceId = result.insertId;

        // 批量处理标签
        for (const tagName of tags) {
            const [existingTags] = await db.query('SELECT id FROM tags WHERE name = ?', [tagName]);

            let tagId;
            if (existingTags.length > 0) {
                tagId = existingTags[0].id;
            } else {
                const [tagResult] = await db.query('INSERT INTO tags (name) VALUES (?)', [tagName]);
                tagId = tagResult.insertId;
            }

            await db.query(
                'INSERT INTO sentence_tags (sentence_id, tag_id) VALUES (?, ?)',
                [sentenceId, tagId]
            );
        }

        return success(res, { id: sentenceId, status: 'approved' }, '句子发布成功');
    } catch (error) {
        console.error('创建句子失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 获取今日句子（优化 N+1） ============
router.get('/today', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const pageSize = parseInt(req.query.pageSize) || 20;
        const offset = (page - 1) * pageSize;
        const userId = req.query.userId;

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const [[{ total }]] = await db.query(
            `SELECT COUNT(DISTINCT s.id) as total
             FROM sentences s
             WHERE DATE(s.created_at) = DATE(?) AND s.status = 'approved'`,
            [today]
        );

        const [sentences] = await db.query(
            `SELECT s.id, s.content, s.user_id, s.created_at, u.username,
                    COUNT(l.id) as like_count
             FROM sentences s
             JOIN users u ON s.user_id = u.id
             LEFT JOIN likes l ON s.id = l.sentence_id
             WHERE DATE(s.created_at) = DATE(?) AND s.status = 'approved'
             GROUP BY s.id, s.user_id, u.username
             ORDER BY like_count DESC, s.created_at DESC
             LIMIT ? OFFSET ?`,
            [today, pageSize, offset]
        );

        await enrichSentences(sentences, userId);

        return success(res, { items: sentences, total, page, pageSize });
    } catch (error) {
        console.error('获取今日句子失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 搜索句子（优化 N+1） ============
router.get('/search', async (req, res) => {
    const { tag, userId } = req.query;

    if (!tag) {
        return badRequest(res, '搜索关键词不能为空');
    }

    try {
        const [sentences] = await db.query(
            `SELECT s.id, s.content, s.user_id, s.created_at, u.username,
                    COUNT(l.id) as like_count
             FROM sentences s
             JOIN users u ON s.user_id = u.id
             JOIN sentence_tags st ON s.id = st.sentence_id
             JOIN tags t ON st.tag_id = t.id
             LEFT JOIN likes l ON s.id = l.sentence_id
             WHERE t.name LIKE ? AND s.status = 'approved'
             GROUP BY s.id, s.user_id, u.username
             ORDER BY s.created_at DESC`,
            [`%${tag}%`]
        );

        await enrichSentences(sentences, userId);

        return success(res, sentences);
    } catch (error) {
        console.error('搜索句子失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 获取所有诗句（优化 N+1） ============
router.get('/poems', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const pageSize = parseInt(req.query.pageSize) || 20;
        const offset = (page - 1) * pageSize;
        const userId = req.query.userId;

        const [[{ total }]] = await db.query(
            `SELECT COUNT(DISTINCT s.id) as total
             FROM sentences s
             WHERE s.type = 'poem' AND s.status = 'approved'`
        );

        const [sentences] = await db.query(
            `SELECT s.id, s.content, s.user_id, s.created_at, u.username,
                    COUNT(l.id) as like_count
             FROM sentences s
             JOIN users u ON s.user_id = u.id
             LEFT JOIN likes l ON s.id = l.sentence_id
             WHERE s.type = 'poem' AND s.status = 'approved'
             GROUP BY s.id, s.user_id, u.username
             ORDER BY s.created_at DESC
             LIMIT ? OFFSET ?`,
            [pageSize, offset]
        );

        await enrichSentences(sentences, userId);

        return success(res, { items: sentences, total, page, pageSize });
    } catch (error) {
        console.error('获取诗句列表失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 获取所有玉言（优化 N+1） ============
router.get('/yuyans', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const pageSize = parseInt(req.query.pageSize) || 20;
        const offset = (page - 1) * pageSize;
        const userId = req.query.userId;

        const [[{ total }]] = await db.query(
            `SELECT COUNT(DISTINCT s.id) as total
             FROM sentences s
             WHERE s.type = 'yuyan' AND s.status = 'approved'`
        );

        const [sentences] = await db.query(
            `SELECT s.id, s.content, s.user_id, s.created_at, u.username,
                    COUNT(l.id) as like_count
             FROM sentences s
             JOIN users u ON s.user_id = u.id
             LEFT JOIN likes l ON s.id = l.sentence_id
             WHERE s.type = 'yuyan' AND s.status = 'approved'
             GROUP BY s.id, s.user_id, u.username
             ORDER BY s.created_at DESC
             LIMIT ? OFFSET ?`,
            [pageSize, offset]
        );

        await enrichSentences(sentences, userId);

        return success(res, { items: sentences, total, page, pageSize });
    } catch (error) {
        console.error('获取玉言列表失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 获取昨日最佳（优化 N+1） ============
router.get('/yesterday-best', async (req, res) => {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const yesterdayStart = new Date(today);
        yesterdayStart.setDate(yesterdayStart.getDate() - 1);

        const yesterdayEnd = new Date(today);
        yesterdayEnd.setMilliseconds(-1);

        const [sentences] = await db.query(
            `SELECT s.id, s.content, s.user_id, s.created_at, u.username,
                    COUNT(DISTINCT l.id) as like_count
             FROM sentences s
             JOIN users u ON s.user_id = u.id
             LEFT JOIN likes l ON s.id = l.sentence_id
             WHERE s.created_at >= ? AND s.created_at <= ? AND s.status = 'approved'
             GROUP BY s.id, s.user_id, u.username, s.content, s.created_at
             ORDER BY like_count DESC, s.created_at DESC
             LIMIT 1`,
            [yesterdayStart, yesterdayEnd]
        );

        if (sentences.length === 0) {
            return success(res, null);
        }

        await enrichSentences(sentences, req.query.userId);

        return success(res, sentences[0]);
    } catch (error) {
        console.error('获取昨日最佳失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 点赞/取消点赞 ============
router.post('/:id/like', async (req, res) => {
    const sentenceId = req.params.id;
    const { userId } = req.body;

    if (!userId) {
        return badRequest(res, '用户 ID 不能为空');
    }

    try {
        const [existingLikes] = await db.query(
            'SELECT id FROM likes WHERE sentence_id = ? AND user_id = ?',
            [sentenceId, userId]
        );

        if (existingLikes.length > 0) {
            await db.query(
                'DELETE FROM likes WHERE sentence_id = ? AND user_id = ?',
                [sentenceId, userId]
            );
            return success(res, { liked: false }, '已取消点赞');
        } else {
            await db.query(
                'INSERT INTO likes (sentence_id, user_id) VALUES (?, ?)',
                [sentenceId, userId]
            );
            return success(res, { liked: true }, '点赞成功');
        }
    } catch (error) {
        console.error('点赞操作失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 删除句子 ============
router.delete('/:id', async (req, res) => {
    const sentenceId = req.params.id;
    const { userId } = req.body;

    if (!userId) {
        return badRequest(res, '用户 ID 不能为空');
    }

    try {
        const [sentences] = await db.query('SELECT * FROM sentences WHERE id = ?', [sentenceId]);

        if (sentences.length === 0) {
            return notFound(res, '句子不存在');
        }

        const sentence = sentences[0];

        const [users] = await db.query('SELECT id, is_admin FROM users WHERE id = ?', [userId]);

        if (users.length === 0) {
            return notFound(res, '用户不存在');
        }

        const isAdmin = users[0].is_admin === 1;
        const isOwner = sentence.user_id === userId;

        if (!isAdmin && !isOwner) {
            return forbidden(res, '无权删除此内容');
        }

        // 批量删除关联数据
        await Promise.all([
            db.query('DELETE FROM sentence_tags WHERE sentence_id = ?', [sentenceId]),
            db.query('DELETE FROM likes WHERE sentence_id = ?', [sentenceId])
        ]);

        await db.query('DELETE FROM sentences WHERE id = ?', [sentenceId]);

        return success(res, null, '删除成功');
    } catch (error) {
        console.error('删除句子失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 获取用户上传的内容（优化 N+1） ============
router.get('/my-uploads', async (req, res) => {
    const { userId, type } = req.query;

    if (!userId) {
        return badRequest(res, '用户 ID 不能为空');
    }

    try {
        let query = `SELECT s.id, s.content, s.user_id, s.created_at, s.type, s.status,
                            COUNT(DISTINCT l.id) as like_count
                     FROM sentences s
                     LEFT JOIN likes l ON s.id = l.sentence_id
                     WHERE s.user_id = ? AND s.status != 'pending'`;

        const queryParams = [userId];

        if (type) {
            query += ' AND s.type = ?';
            queryParams.push(type);
        }

        query += ' GROUP BY s.id, s.user_id, s.content, s.created_at, s.type, s.status ORDER BY s.created_at DESC';

        const [sentences] = await db.query(query, queryParams);

        await enrichSentences(sentences, userId);

        return success(res, sentences);
    } catch (error) {
        console.error('获取用户上传内容失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 获取所有标签 ============
router.get('/tags', async (req, res) => {
    try {
        const [tags] = await db.query('SELECT id, name FROM tags ORDER BY name');
        return success(res, tags);
    } catch (error) {
        console.error('获取标签失败:', error);
        return fail(res, '服务器错误');
    }
});

module.exports = router;
