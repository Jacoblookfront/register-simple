<template>
  <div class="admin-page">
    <header class="top-bar">
      <div class="top-bar-inner">
        <div class="brand">
          <span class="brand-seal">印</span>
          <h1>管理后台</h1>
        </div>
        <div class="header-actions">
          <button class="nav-btn" @click="goBack">← 首页</button>
          <button class="logout-btn" @click="handleLogout">辞别</button>
        </div>
      </div>
    </header>

    <main class="main-area">
      <div class="tab-row">
        <button v-for="t in tabs" :key="t.key"
          class="tab-btn" :class="{ active: activeTab === t.key }"
          @click="activeTab = t.key"
        >{{ t.label }}</button>
      </div>

      <!-- ═══ 用户管理 ═══ -->
      <section v-if="activeTab === 'users'" v-loading="usersLoading">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr>
              <th>ID</th><th>用户名</th><th>角色</th><th>注册时间</th><th>最后登录</th><th>操作</th>
            </tr></thead>
            <tbody>
              <tr v-for="u in users" :key="u.id">
                <td class="id-col">{{ u.id }}</td>
                <td>{{ u.username }}</td>
                <td><span class="role-badge" :class="{ admin: u.is_admin }">{{ u.is_admin ? '管理员' : '用户' }}</span></td>
                <td>{{ fmt(u.created_at) }}</td>
                <td>{{ fmt(u.last_login_at) }}</td>
                <td>
                  <button
                    v-if="!u.is_admin && u.id !== currentUser.id"
                    class="action-btn danger"
                    @click="handleDeleteUser(u)"
                  >删除</button>
                  <span v-else class="no-action">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- ═══ 待审核 ═══ -->
      <section v-if="activeTab === 'pending'" v-loading="pendingLoading">
        <div v-if="!pendingLoading && pendingSentences.length === 0" class="empty-state">
          <span class="empty-icon">✓</span><p>暂无待审核</p>
        </div>

        <article v-for="item in pendingSentences" :key="item.id" class="review-card">
          <div class="card-top">
            <span class="type-badge" :class="item.type">{{ item.type === 'poem' ? '诗' : '玉言' }}</span>
            <span class="author">by {{ item.username }}</span>
            <span v-if="item.appeal_count > 0" class="appeal-mark">申诉 #{{ item.appeal_count }}</span>
            <span class="time">{{ fmt(item.created_at) }}</span>
          </div>
          <p class="card-text">{{ item.content }}</p>
          <div class="card-bottom">
            <div class="tags-row">
              <span v-for="t in item.tags" :key="t" class="tag-chip">{{ t }}</span>
            </div>
            <div class="action-group">
              <button v-if="item.appeal_count" class="action-btn info" @click="viewAppealDetail(item)">查看申诉</button>
              <button class="action-btn success" @click="handleApproveSentence(item)">通过</button>
              <button class="action-btn danger" @click="handleRejectSentence(item)">不通过</button>
            </div>
          </div>
        </article>
      </section>

      <!-- ═══ 内容管理 ═══ -->
      <section v-if="activeTab === 'content'" v-loading="contentLoading">
        <div class="filter-bar">
          <select v-model="contentType" class="filter-select">
            <option value="all">全部</option>
            <option value="poem">诗</option>
            <option value="yuyan">玉言</option>
          </select>
          <input v-model="searchKeyword" class="filter-input" placeholder="搜索内容或作者..." />
          <button class="action-btn info" @click="loadAllContent">搜索</button>
        </div>

        <article v-for="item in allContent" :key="item.id" class="review-card">
          <div class="card-top">
            <span class="type-badge" :class="item.type">{{ item.type === 'poem' ? '诗' : '玉言' }}</span>
            <span class="author">by {{ item.username }}</span>
            <span class="time">{{ fmt(item.created_at) }}</span>
          </div>
          <p class="card-text">{{ item.content }}</p>
          <div class="card-bottom">
            <div class="tags-row">
              <span v-for="t in item.tags" :key="t" class="tag-chip">{{ t }}</span>
            </div>
            <div class="action-group">
              <button class="action-btn warning" @click="handleAdminReject(item)">拒绝</button>
              <button class="action-btn danger" @click="handleDeleteContent(item)">删除</button>
            </div>
          </div>
        </article>
      </section>
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import axios from 'axios'

const router = useRouter()
const activeTab = ref('users')
const currentUser = ref({})
const users = ref([])
const usersLoading = ref(false)
const allContent = ref([])
const contentLoading = ref(false)
const contentType = ref('all')
const searchKeyword = ref('')
const pendingSentences = ref([])
const pendingLoading = ref(false)

const tabs = [
  { key: 'users', label: '用户管理' },
  { key: 'pending', label: '待审核' },
  { key: 'content', label: '内容管理' },
]

onMounted(() => {
  const user = localStorage.getItem('user')
  if (!user) { router.push('/login'); return }
  currentUser.value = JSON.parse(user)
  if (!currentUser.value.isAdmin) { ElMessage.error('无权访问'); router.push('/dashboard'); return }
  loadUsers()
})

watch(activeTab, (t) => {
  if (t === 'pending') loadPendingSentences()
  else if (t === 'content') loadAllContent()
})

const fmt = (d) => {
  if (!d) return ''
  const dt = new Date(d)
  return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')} ${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`
}

/* ═══ 用户 ═══ */
const loadUsers = async () => {
  usersLoading.value = true
  try {
    const res = await axios.get('/api/users/list', { params: { adminId: currentUser.value.id } })
    if (res.data.code === 200) users.value = res.data.data
  } catch (e) { ElMessage.error('加载用户列表失败') }
  finally { usersLoading.value = false }
}

const handleDeleteUser = async (user) => {
  try {
    await ElMessageBox.confirm(`确定删除用户 "${user.username}" 及其所有内容？`, '删除确认', {
      confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning'
    })
    const res = await axios.delete(`/api/users/${user.id}`, { data: { adminId: currentUser.value.id } })
    if (res.data.code === 200) { ElMessage.success('已删除'); loadUsers() }
  } catch (e) { if (e !== 'cancel') ElMessage.error(e.response?.data?.message || '删除失败') }
}

/* ═══ 待审核 ═══ */
const loadPendingSentences = async () => {
  pendingLoading.value = true
  try {
    const res = await axios.get('/api/sentences/pending-review', { params: { adminId: currentUser.value.id } })
    if (res.data.code === 200) pendingSentences.value = res.data.data
  } catch (e) { ElMessage.error('加载失败') }
  finally { pendingLoading.value = false }
}

const handleApproveSentence = async (item) => {
  try {
    await ElMessageBox.confirm(`确定通过这条${item.type === 'poem' ? '诗' : '玉言'}？`, '审核确认', {
      confirmButtonText: '确定', cancelButtonText: '取消', type: 'success'
    })
    // 检查是否有申诉
    const appealRes = await axios.get('/api/appeals/pending', { params: { adminId: currentUser.value.id } })
    let appealId = null
    if (appealRes.data.code === 200) {
      const a = appealRes.data.data.find(a => a.sentence_id === item.id)
      if (a) appealId = a.id
    }
    let res
    if (appealId) {
      res = await axios.post('/api/appeals/review', {
        appealId, adminId: currentUser.value.id, approved: true
      })
    } else {
      res = await axios.post('/api/sentences/review', {
        sentenceId: item.id, adminId: currentUser.value.id, approved: true
      })
    }
    if (res.data.code === 200) { ElMessage.success('已通过'); loadPendingSentences() }
  } catch (e) { if (e !== 'cancel') ElMessage.error('审核失败') }
}

const handleRejectSentence = async (item) => {
  try {
    const { value: reason } = await ElMessageBox.prompt('请输入拒绝理由（可选）：', '审核确认', {
      confirmButtonText: '确定', cancelButtonText: '取消',
      inputType: 'textarea', inputPlaceholder: '拒绝理由...', type: 'warning'
    })
    const appealRes = await axios.get('/api/appeals/pending', { params: { adminId: currentUser.value.id } })
    let appealId = null
    if (appealRes.data.code === 200) {
      const a = appealRes.data.data.find(a => a.sentence_id === item.id)
      if (a) appealId = a.id
    }
    let res
    if (appealId) {
      res = await axios.post('/api/appeals/review', {
        appealId, adminId: currentUser.value.id, approved: false, adminNote: reason
      })
    } else {
      res = await axios.delete(`/api/sentences/${item.id}`, { data: { userId: currentUser.value.id } })
    }
    if (res.data.code === 200) { ElMessage.success('已拒绝'); loadPendingSentences() }
  } catch (e) { if (e !== 'cancel') ElMessage.error('操作失败') }
}

const viewAppealDetail = async (item) => {
  try {
    const res = await axios.get('/api/appeals/pending', { params: { adminId: currentUser.value.id } })
    if (res.data.code === 200) {
      const appeal = res.data.data.find(a => a.sentence_id === item.id)
      if (appeal) {
        await ElMessageBox.alert(
          `<div style="text-align:left"><p><strong>用户：</strong>${appeal.username}</p><p><strong>时间：</strong>${fmt(appeal.created_at)}</p><p><strong>理由：</strong></p><p style="background:#f5f5f5;padding:10px;border-radius:4px">${appeal.reason}</p></div>`,
          '申诉详情', { dangerouslyUseHTMLString: true, confirmButtonText: '关闭' }
        )
      }
    }
  } catch (e) { ElMessage.error('获取详情失败') }
}

/* ═══ 内容管理 ═══ */
const loadAllContent = async () => {
  contentLoading.value = true
  try {
    let url = '/api/sentences/today'
    const params = { userId: currentUser.value.id, pageSize: 100, page: 1 }
    if (contentType.value === 'poem') url = '/api/sentences/poems'
    else if (contentType.value === 'yuyan') url = '/api/sentences/yuyans'
    const res = await axios.get(url, { params })
    if (res.data.code === 200) {
      let items = res.data.data.items || (Array.isArray(res.data.data) ? res.data.data : [])
      if (searchKeyword.value) {
        items = items.filter(i => i.content.includes(searchKeyword.value) || i.username.includes(searchKeyword.value))
      }
      allContent.value = items
    }
  } catch (e) { ElMessage.error('加载失败') }
  finally { contentLoading.value = false }
}

const handleAdminReject = async (item) => {
  try {
    const { value: reason } = await ElMessageBox.prompt('请输入拒绝理由：', '拒绝内容', {
      confirmButtonText: '确定', cancelButtonText: '取消',
      inputType: 'textarea', inputPlaceholder: '理由...',
      inputValidator: (v) => !v?.trim() ? '理由不能为空' : true, type: 'warning'
    })
    const res = await axios.post('/api/sentences/reject', {
      sentenceId: item.id, adminId: currentUser.value.id, reason
    })
    if (res.data.code === 200) { ElMessage.success('已拒绝'); loadAllContent() }
  } catch (e) { if (e !== 'cancel') ElMessage.error('操作失败') }
}

const handleDeleteContent = async (item) => {
  try {
    await ElMessageBox.confirm('确定删除？', '删除确认', {
      confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning'
    })
    const res = await axios.delete(`/api/sentences/${item.id}`, { data: { userId: currentUser.value.id } })
    if (res.data.code === 200) { ElMessage.success('已删除'); loadAllContent() }
  } catch (e) { if (e !== 'cancel') ElMessage.error('删除失败') }
}

const goBack = () => router.push('/dashboard')
const handleLogout = () => {
  localStorage.removeItem('user'); localStorage.removeItem('lastLoginDate')
  sessionStorage.removeItem('poemChallengePassed')
  ElMessage.success('已辞别'); router.push('/poem-challenge')
}
</script>

<style scoped>
.admin-page {
  min-height: 100vh;
  background: linear-gradient(180deg, var(--xuan-paper-white), var(--xuan-paper-soft));
  z-index: 1;
  position: relative;
}

.top-bar {
  background: linear-gradient(135deg, rgba(28,28,28,0.95), rgba(44,44,44,0.93));
  border-bottom: 2px solid var(--antique-gold);
  position: sticky; top: 0; z-index: 100;
}

.top-bar-inner {
  max-width: 1200px; margin: 0 auto;
  display: flex; justify-content: space-between; align-items: center;
  padding: 0 20px; height: 52px;
}

.brand { display: flex; align-items: center; gap: 10px; }
.brand-seal {
  display: flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; border: 1.5px solid var(--antique-gold);
  color: var(--antique-gold); font-size: 14px; font-weight: 700;
  font-family: var(--font-display); border-radius: 2px; transform: rotate(-3deg);
}
.brand h1 { font-size: 18px; color: var(--xuan-paper-white); letter-spacing: 4px; font-family: var(--font-display); }

.header-actions { display: flex; gap: 10px; }
.nav-btn, .logout-btn {
  padding: 6px 14px; font-size: 12px; font-family: var(--font-display);
  letter-spacing: 1px; background: transparent; border-radius: 20px; cursor: pointer;
  transition: all var(--transition-fast);
}
.nav-btn { color: var(--ink-faint); border: 1px solid rgba(255,255,255,0.15); }
.nav-btn:hover { color: var(--xuan-paper-white); border-color: rgba(255,255,255,0.3); }
.logout-btn { color: var(--ink-faint); border: 1px solid rgba(255,255,255,0.08); }
.logout-btn:hover { color: var(--seal-red-light); border-color: var(--seal-red); }

.main-area { max-width: 1100px; margin: 0 auto; padding: 20px 16px 60px; }

/* ═══ Tab ═══ */
.tab-row {
  display: flex; gap: 4px; margin-bottom: 20px;
  background: rgba(255,255,255,0.6); border-radius: var(--radius-sm);
  padding: 4px; border: 1px solid var(--border-hairline);
}
.tab-btn {
  flex: 1; padding: 10px; font-size: 14px; font-family: var(--font-display);
  letter-spacing: 2px; color: var(--ink-light); background: transparent;
  border: none; border-radius: var(--radius-xs); cursor: pointer;
  transition: all var(--transition-smooth);
}
.tab-btn.active { color: var(--ink-deepest); background: white; box-shadow: var(--shadow-float); }

/* ═══ 过滤栏 ═══ */
.filter-bar { display: flex; gap: 8px; margin-bottom: 16px; align-items: center; flex-wrap: wrap; }
.filter-select {
  padding: 8px 12px; font-size: 13px; font-family: var(--font-body);
  border: 1px solid var(--border-light); border-radius: var(--radius-sm);
  background: white; outline: none; color: var(--ink-medium);
}
.filter-input {
  flex: 1; min-width: 200px; padding: 8px 12px; font-size: 13px;
  font-family: var(--font-body); border: 1px solid var(--border-light);
  border-radius: var(--radius-sm); outline: none; background: white;
}
.filter-input:focus { border-color: var(--antique-gold); }

/* ═══ 表格 ═══ */
.table-wrap { overflow-x: auto; background: white; border-radius: var(--radius-md); border: 1px solid var(--border-light); }
.data-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.data-table th {
  padding: 12px 14px; text-align: left; font-weight: 600;
  color: var(--ink-medium); background: var(--xuan-paper-soft);
  font-family: var(--font-display); letter-spacing: 1px;
  border-bottom: 2px solid var(--border-medium);
}
.data-table td {
  padding: 10px 14px; color: var(--ink-heavy);
  border-bottom: 1px solid var(--border-hairline);
}
.data-table tr:hover td { background: var(--xuan-paper-soft); }
.id-col { color: var(--ink-faint); font-size: 12px; }

.role-badge {
  padding: 2px 10px; font-size: 11px; border-radius: 3px;
  background: var(--porcelain-blue-pale); color: var(--porcelain-blue);
}
.role-badge.admin { background: var(--seal-red-pale); color: var(--seal-red-dark); }

/* ═══ 审核卡片 ═══ */
.empty-state { text-align: center; padding: 60px 20px; color: var(--ink-faint); }
.empty-icon { font-size: 40px; display: block; margin-bottom: 8px; color: var(--bamboo-green); }

.review-card {
  margin-bottom: 12px; padding: 20px 24px;
  background: rgba(255,254,250,0.96); border: 1px solid var(--border-light);
  border-radius: var(--radius-md); box-shadow: var(--shadow-float);
  transition: all var(--transition-smooth);
}
.review-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-card); }

.card-top { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
.type-badge { padding: 2px 10px; font-size: 11px; border-radius: 3px; }
.type-badge.poem { color: var(--bamboo-green); background: var(--bamboo-green-pale); }
.type-badge.yuyan { color: var(--dusk-purple); background: var(--dusk-purple-pale); }
.author { font-size: 13px; color: var(--ink-medium); }
.appeal-mark {
  padding: 2px 10px; font-size: 11px; color: #856404;
  background: #fff3cd; border-radius: 12px; font-weight: 600;
}
.time { margin-left: auto; font-size: 11px; color: var(--ink-faint); }

.card-text {
  font-size: 15px; line-height: 1.8; color: var(--ink-heavy);
  font-family: var(--font-display); white-space: pre-wrap; word-break: break-word;
  margin-bottom: 12px;
}

.card-bottom {
  display: flex; justify-content: space-between; align-items: center;
  gap: 8px; padding-top: 10px; border-top: 1px solid var(--border-hairline);
  flex-wrap: wrap;
}
.tags-row { display: flex; gap: 4px; flex-wrap: wrap; }
.tag-chip {
  padding: 1px 8px; font-size: 11px; color: var(--antique-gold-dark);
  background: var(--antique-gold-pale); border-radius: 3px;
}

.action-group { display: flex; gap: 6px; flex-wrap: wrap; }

.action-btn {
  padding: 5px 14px; font-size: 12px; font-family: var(--font-body);
  border: 1px solid; border-radius: 4px; cursor: pointer;
  background: transparent; transition: all var(--transition-fast);
}
.action-btn.success { color: var(--bamboo-green); border-color: var(--bamboo-green-pale); }
.action-btn.success:hover { background: var(--bamboo-green-pale); }
.action-btn.danger { color: var(--seal-red); border-color: var(--seal-red-pale); }
.action-btn.danger:hover { background: var(--seal-red-pale); }
.action-btn.warning { color: var(--antique-gold-dark); border-color: var(--antique-gold-pale); }
.action-btn.warning:hover { background: var(--antique-gold-pale); }
.action-btn.info { color: var(--porcelain-blue); border-color: var(--porcelain-blue-pale); }
.action-btn.info:hover { background: var(--porcelain-blue-pale); }

.no-action { color: var(--ink-faint); font-size: 13px; }

@media (max-width: 768px) {
  .review-card { padding: 16px; }
  .card-text { font-size: 14px; }
  .data-table { font-size: 12px; }
  .data-table th, .data-table td { padding: 8px 6px; }
}
</style>
