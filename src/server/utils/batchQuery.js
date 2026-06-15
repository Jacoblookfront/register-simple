// utils/batchQuery.js — 批量查询工具，解决 N+1 问题

/**
 * 批量获取句子的标签 — 一次查询替代 N 次查询
 * @param {object} db - 数据库连接池
 * @param {number[]} sentenceIds - 句子 ID 数组
 * @returns {Map<number, string[]>} sentenceId -> tags[]
 */
async function batchGetTags(db, sentenceIds) {
    if (!sentenceIds || sentenceIds.length === 0) return new Map();

    const placeholders = sentenceIds.map(() => '?').join(',');
    const [rows] = await db.query(
        `SELECT st.sentence_id, t.name
         FROM tags t
         JOIN sentence_tags st ON t.id = st.tag_id
         WHERE st.sentence_id IN (${placeholders})
         ORDER BY t.name`,
        sentenceIds
    );

    const map = new Map();
    for (const row of rows) {
        if (!map.has(row.sentence_id)) {
            map.set(row.sentence_id, []);
        }
        map.get(row.sentence_id).push(row.name);
    }

    // 确保所有 sentenceId 都有值（即使是空数组）
    for (const id of sentenceIds) {
        if (!map.has(id)) map.set(id, []);
    }

    return map;
}

/**
 * 批量获取用户对句子的点赞状态
 * @returns {Set<number>} 用户已点赞的 sentenceId 集合
 */
async function batchGetUserLikes(db, sentenceIds, userId) {
    if (!sentenceIds || sentenceIds.length === 0 || !userId) return new Set();

    const placeholders = sentenceIds.map(() => '?').join(',');
    const [rows] = await db.query(
        `SELECT sentence_id FROM likes
         WHERE sentence_id IN (${placeholders}) AND user_id = ?`,
        [...sentenceIds, userId]
    );

    return new Set(rows.map(r => r.sentence_id));
}

module.exports = { batchGetTags, batchGetUserLikes };
