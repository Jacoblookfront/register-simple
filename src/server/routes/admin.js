// routes/admin.js — 管理员功能：用户管理、内容审核、申诉处理
const express = require('express');
const db = require('../db');
const { success, fail, badRequest, notFound, forbidden } = require('../utils/response');
const { batchGetTags } = require('../utils/batchQuery');

const router = express.Router();

// ============ 管理员权限验证辅助函数 ============
async function verifyAdmin(adminId) {
    if (!adminId) return false;

    const [admins] = await db.query(
        'SELECT id FROM users WHERE id = ? AND is_admin = 1',
        [adminId]
    );
    return admins.length > 0;
}

// ============ 获取所有用户列表 ============
router.get('/users/list', async (req, res) => {
    const { adminId } = req.query;

    if (!adminId) {
        return badRequest(res, '管理员 ID 不能为空');
    }

    if (!(await verifyAdmin(adminId))) {
        return forbidden(res);
    }

    try {
        const [users] = await db.query(
            'SELECT id, username, created_at, last_login_at, is_admin FROM users ORDER BY created_at DESC'
        );
        return success(res, users);
    } catch (error) {
        console.error('获取用户列表失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 删除用户 ============
router.delete('/users/:id', async (req, res) => {
    const targetUserId = req.params.id;
    const { adminId } = req.body;

    if (!adminId) {
        return badRequest(res, '管理员 ID 不能为空');
    }

    if (!(await verifyAdmin(adminId))) {
        return forbidden(res);
    }

    if (adminId == targetUserId) {
        return badRequest(res, '不能删除自己');
    }

    try {
        const [targetUser] = await db.query('SELECT id FROM users WHERE id = ?', [targetUserId]);

        if (targetUser.length === 0) {
            return notFound(res, '用户不存在');
        }

        // 先获取该用户的所有句子 ID
        const [sentences] = await db.query('SELECT id FROM sentences WHERE user_id = ?', [targetUserId]);

        if (sentences.length > 0) {
            const sentenceIds = sentences.map(s => s.id);
            const placeholders = sentenceIds.map(() => '?').join(',');

            // 批量删除关联数据
            await Promise.all([
                db.query(`DELETE FROM sentence_tags WHERE sentence_id IN (${placeholders})`, sentenceIds),
                db.query(`DELETE FROM likes WHERE sentence_id IN (${placeholders})`, sentenceIds)
            ]);
        }

        // 删除用户的所有内容
        await Promise.all([
            db.query('DELETE FROM sentences WHERE user_id = ?', [targetUserId]),
            db.query('DELETE FROM likes WHERE user_id = ?', [targetUserId]),
            db.query('DELETE FROM appeals WHERE user_id = ?', [targetUserId])
        ]);

        await db.query('DELETE FROM users WHERE id = ?', [targetUserId]);

        return success(res, null, '用户删除成功');
    } catch (error) {
        console.error('删除用户失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 获取待审核句子列表 ============
router.get('/sentences/pending-review', async (req, res) => {
    const { adminId } = req.query;

    if (!adminId) {
        return badRequest(res, '管理员 ID 不能为空');
    }

    if (!(await verifyAdmin(adminId))) {
        return forbidden(res);
    }

    try {
        const [sentences] = await db.query(
            `SELECT s.id, s.content, s.user_id, s.type, s.status, s.created_at, u.username,
                    COUNT(DISTINCT l.id) as like_count,
                    (SELECT COUNT(*) FROM appeals WHERE sentence_id = s.id AND status = 'pending') as appeal_count
             FROM sentences s
             JOIN users u ON s.user_id = u.id
             LEFT JOIN likes l ON s.id = l.sentence_id
             WHERE s.status = 'pending'
             GROUP BY s.id, s.user_id, u.username, s.content, s.type, s.status, s.created_at
             ORDER BY s.created_at DESC`
        );

        // 批量获取标签
        if (sentences.length > 0) {
            const sentenceIds = sentences.map(s => s.id);
            const tagsMap = await batchGetTags(db, sentenceIds);

            for (const sentence of sentences) {
                sentence.tags = tagsMap.get(sentence.id) || [];
            }
        }

        return success(res, sentences);
    } catch (error) {
        console.error('获取待审核句子失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 审核句子（通过/不通过） ============
router.post('/sentences/review', async (req, res) => {
    const { sentenceId, adminId, approved } = req.body;

    if (!sentenceId || !adminId || approved === undefined) {
        return badRequest(res, '缺少必要参数');
    }

    if (!(await verifyAdmin(adminId))) {
        return forbidden(res);
    }

    try {
        const [sentences] = await db.query('SELECT id FROM sentences WHERE id = ?', [sentenceId]);

        if (sentences.length === 0) {
            return notFound(res, '句子不存在');
        }

        if (approved) {
            await db.query('UPDATE sentences SET status = "approved" WHERE id = ?', [sentenceId]);
            return success(res, null, '审核通过，内容已发布到首页');
        } else {
            await Promise.all([
                db.query('DELETE FROM sentence_tags WHERE sentence_id = ?', [sentenceId]),
                db.query('DELETE FROM likes WHERE sentence_id = ?', [sentenceId])
            ]);
            await db.query('DELETE FROM sentences WHERE id = ?', [sentenceId]);
            return success(res, null, '已拒绝，内容已删除');
        }
    } catch (error) {
        console.error('审核句子失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 拒绝内容（用户可申诉） ============
router.post('/sentences/reject', async (req, res) => {
    const { sentenceId, adminId } = req.body;

    if (!sentenceId || !adminId) {
        return badRequest(res, '缺少必要参数');
    }

    if (!(await verifyAdmin(adminId))) {
        return forbidden(res);
    }

    try {
        await db.query('UPDATE sentences SET status = "rejected" WHERE id = ?', [sentenceId]);
        return success(res, null, '已拒绝该内容，用户可以进行申诉');
    } catch (error) {
        console.error('拒绝内容失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 提交申诉 ============
router.post('/appeals/submit', async (req, res) => {
    const { sentenceId, userId, reason } = req.body;

    if (!sentenceId || !userId) {
        return badRequest(res, '缺少必要参数');
    }

    if (!reason || reason.trim().length === 0) {
        return badRequest(res, '申诉理由不能为空');
    }

    try {
        const [sentences] = await db.query(
            'SELECT * FROM sentences WHERE id = ? AND user_id = ?',
            [sentenceId, userId]
        );

        if (sentences.length === 0) {
            return notFound(res, '句子不存在或无权申诉');
        }

        if (sentences[0].status !== 'rejected') {
            return badRequest(res, '只有被拒绝的内容才能申诉');
        }

        // 检查是否已有待处理的申诉
        const [existingAppeals] = await db.query(
            'SELECT id FROM appeals WHERE sentence_id = ? AND status = "pending"',
            [sentenceId]
        );

        if (existingAppeals.length > 0) {
            return badRequest(res, '该句子已有待处理的申诉');
        }

        const [result] = await db.query(
            'INSERT INTO appeals (sentence_id, user_id, reason) VALUES (?, ?, ?)',
            [sentenceId, userId, reason]
        );

        await db.query('UPDATE sentences SET status = "pending" WHERE id = ?', [sentenceId]);

        return success(res, { appealId: result.insertId }, '申诉提交成功，请等待管理员审核');
    } catch (error) {
        console.error('提交申诉失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 获取用户申诉列表 ============
router.get('/appeals/my-appeals', async (req, res) => {
    const { userId } = req.query;

    if (!userId) {
        return badRequest(res, '用户 ID 不能为空');
    }

    try {
        const [appeals] = await db.query(
            `SELECT a.id, a.sentence_id, a.reason, a.status, a.admin_note,
                    a.created_at, a.reviewed_at, s.content, s.type
             FROM appeals a
             JOIN sentences s ON a.sentence_id = s.id
             WHERE a.user_id = ?
             ORDER BY a.created_at DESC`,
            [userId]
        );

        return success(res, appeals);
    } catch (error) {
        console.error('获取申诉列表失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 获取待审核申诉列表 ============
router.get('/appeals/pending', async (req, res) => {
    const { adminId } = req.query;

    if (!adminId) {
        return badRequest(res, '管理员 ID 不能为空');
    }

    if (!(await verifyAdmin(adminId))) {
        return forbidden(res);
    }

    try {
        const [appeals] = await db.query(
            `SELECT a.id, a.sentence_id, a.user_id, a.reason, a.status,
                    a.admin_note, a.created_at, a.reviewed_at,
                    s.content, s.type, u.username
             FROM appeals a
             JOIN sentences s ON a.sentence_id = s.id
             JOIN users u ON a.user_id = u.id
             WHERE a.status = 'pending'
             ORDER BY a.created_at DESC`
        );

        return success(res, appeals);
    } catch (error) {
        console.error('获取待审核申诉失败:', error);
        return fail(res, '服务器错误');
    }
});

// ============ 审核申诉 ============
router.post('/appeals/review', async (req, res) => {
    const { appealId, adminId, approved, adminNote } = req.body;

    if (!appealId || !adminId || approved === undefined) {
        return badRequest(res, '缺少必要参数');
    }

    if (!(await verifyAdmin(adminId))) {
        return forbidden(res);
    }

    try {
        const [appeals] = await db.query(
            'SELECT * FROM appeals WHERE id = ? AND status = "pending"',
            [appealId]
        );

        if (appeals.length === 0) {
            return notFound(res, '申诉不存在或已处理');
        }

        const appeal = appeals[0];

        await db.query(
            'UPDATE appeals SET status = ?, admin_note = ?, reviewed_at = NOW(), reviewed_by = ? WHERE id = ?',
            [approved ? 'approved' : 'rejected', adminNote || '', adminId, appealId]
        );

        if (approved) {
            await db.query('UPDATE sentences SET status = "approved" WHERE id = ?', [appeal.sentence_id]);
            return success(res, null, '申诉已通过，内容已发布到首页');
        } else {
            await Promise.all([
                db.query('DELETE FROM sentence_tags WHERE sentence_id = ?', [appeal.sentence_id]),
                db.query('DELETE FROM likes WHERE sentence_id = ?', [appeal.sentence_id])
            ]);
            await db.query('DELETE FROM sentences WHERE id = ?', [appeal.sentence_id]);
            return success(res, null, '申诉已驳回，内容已删除');
        }
    } catch (error) {
        console.error('审核申诉失败:', error);
        return fail(res, '服务器错误');
    }
});

module.exports = router;
