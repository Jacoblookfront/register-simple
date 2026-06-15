<template>
  <div class="dashboard">
    <!-- ═══ 顶栏 · 墨色 ═══ -->
    <header class="top-bar">
      <div class="top-bar-inner">
        <div class="brand">
          <span class="brand-seal">赏</span>
          <h1>与君赏</h1>
        </div>

        <div class="header-right">
          <el-dropdown trigger="hover" @command="handleUserCommand" popper-class="user-menu">
            <div class="user-badge">
              <span class="user-avatar">☯</span>
              <span class="user-name">{{ currentUser.username }}</span>
              <span class="chevron">▾</span>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="settings">⚙️ 设置</el-dropdown-item>
                <el-dropdown-item command="uploads">📦 我的上传</el-dropdown-item>
                <el-dropdown-item v-if="currentUser.isAdmin" command="admin" divided>👑 管理后台</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>

          <button class="logout-btn" @click="handleLogout">辞别</button>
        </div>
      </div>
    </header>

    <!-- ═══ 主体 ═══ -->
    <main class="main-area">
      <!-- 操作栏 -->
      <div class="toolbar">
        <div class="search-group">
          <input
            v-model="searchTag"
            class="search-input"
            placeholder="搜标签..."
            @keyup.enter="handleSearch"
          />
          <button class="search-btn" @click="handleSearch">
            <span>🔍</span>
          </button>
        </div>

        <button class="add-btn" @click="goToEdit">
          <span>+</span>
          <span>拈句</span>
        </button>
      </div>

      <!-- ═══ 昨日最佳 ═══ -->
      <section v-if="yesterdayBestSentence" class="best-section">
        <div class="section-label">
          <span class="label-icon">🏆</span>
          <span>昨日最佳</span>
          <span class="label-line"></span>
        </div>

        <article class="best-card">
          <p class="best-text">{{ yesterdayBestSentence.content }}</p>

          <div class="card-meta">
            <div class="meta-tags">
              <span
                v-for="tag in yesterdayBestSentence.tags"
                :key="tag"
                class="tag-badge"
              >{{ tag }}</span>
            </div>

            <div class="meta-info">
              <span class="meta-author">{{ yesterdayBestSentence.username }}</span>
              <span class="meta-divider">·</span>
              <span class="meta-time">{{ formatDate(yesterdayBestSentence.created_at) }}</span>
              <button
                class="like-btn"
                :class="{ active: yesterdayBestSentence.isLiked }"
                @click="toggleLikeForYesterday(yesterdayBestSentence)"
              >
                <span class="like-star">{{ yesterdayBestSentence.isLiked ? '★' : '☆' }}</span>
                <span>{{ yesterdayBestSentence.like_count }}</span>
              </button>
            </div>
          </div>
        </article>
      </section>

      <!-- ═══ Tab 切换 ═══ -->
      <div class="tabs-row">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="tab-btn"
          :class="{ active: activeTab === tab.key }"
          @click="switchTab(tab.key)"
        >
          {{ tab.label }}
          <span v-if="activeTab === tab.key" class="tab-ink"></span>
        </button>
      </div>

      <!-- ═══ 内容列表 ═══ -->
      <div v-loading="loading" class="content-list">
        <div v-if="!loading && sentences.length === 0" class="empty-state">
          <span class="empty-icon">📜</span>
          <p>暂无内容</p>
          <p class="empty-hint">成为第一个拈句之人</p>
        </div>

        <article
          v-for="sentence in sentences"
          :key="sentence.id"
          class="sentence-card"
        >
          <p class="card-text">{{ sentence.content }}</p>

          <div class="card-meta">
            <div class="meta-tags">
              <span
                v-for="tag in sentence.tags"
                :key="tag"
                class="tag-badge"
              >{{ tag }}</span>
            </div>

            <div class="meta-info">
              <span class="meta-author">{{ sentence.username }}</span>
              <span class="meta-divider">·</span>
              <span class="meta-time">{{ formatDate(sentence.created_at) }}</span>
              <button
                class="like-btn"
                :class="{ active: sentence.isLiked }"
                @click="toggleLike(sentence)"
              >
                <span class="like-star">{{ sentence.isLiked ? '★' : '☆' }}</span>
                <span>{{ sentence.like_count }}</span>
              </button>
            </div>
          </div>
        </article>
      </div>

      <!-- ═══ 分页 ═══ -->
      <div v-if="showPagination && total > pageSize" class="pagination-wrap">
        <el-pagination
          v-model:current-page="currentPage"
          layout="prev, pager, next"
          :total="total"
          :page-size="pageSize"
          @current-change="handleCurrentChange"
        />
      </div>
    </main>

    <!-- ═══ 设置弹窗 ═══ -->
    <SettingsDialog
      v-model:visible="settingsVisible"
      :user="currentUser"
      @update-success="handleSettingsUpdate"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, watch, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import axios from 'axios'
import SettingsDialog from '../components/SettingsDialog.vue'

const router = useRouter()
const loading = ref(false)
const searchTag = ref('')
const isSearching = ref(false)
const sentences = ref([])
const currentUser = ref({})
const activeTab = ref('today')
const settingsVisible = ref(false)
const yesterdayLoading = ref(false)
const yesterdayBestSentence = ref(null)
const currentPage = ref(1)
const pageSize = ref(20)
const total = ref(0)
const showPagination = ref(false)

const tabs = [
  { key: 'today', label: '今日精选' },
  { key: 'poem', label: '诗 卷' },
  { key: 'yuyan', label: '玉 言' },
]

watch(searchTag, (val) => {
  if (!val.trim()) {
    loadTodaySentences()
    isSearching.value = false
    activeTab.value = 'today'
  }
})

onMounted(async () => {
  const today = new Date().toDateString()
  const lastLoginDate = localStorage.getItem('lastLoginDate')
  const user = localStorage.getItem('user')

  if (!user || lastLoginDate !== today) {
    localStorage.removeItem('user')
    localStorage.removeItem('lastLoginDate')
    sessionStorage.removeItem('poemChallengePassed')
    ElMessage.warning('需要重新验证身份')
    router.push('/poem-challenge')
    return
  }

  currentUser.value = JSON.parse(user)
  await loadYesterdayBest()
  await loadTodaySentences()
  document.addEventListener('copy', handleCopyEvent)
})

onUnmounted(() => {
  document.removeEventListener('copy', handleCopyEvent)
})

/* ═══ 数据加载 ═══ */

const loadTodaySentences = async () => {
  loading.value = true
  try {
    if (!currentUser.value?.id) { router.push('/login'); return }
    const response = await axios.get('/api/sentences/today', {
      params: { page: currentPage.value, pageSize: pageSize.value, userId: currentUser.value.id }
    })
    if (response.data.code === 200) {
      sentences.value = response.data.data.items.map(s => ({ ...s, isLiked: s.isLiked || false }))
      total.value = response.data.data.total
      showPagination.value = total.value > pageSize.value
    }
  } catch (error) {
    ElMessage.error('加载句子失败')
  } finally { loading.value = false }
}

const loadYesterdayBest = async () => {
  yesterdayLoading.value = true
  try {
    if (!currentUser.value?.id) return
    const response = await axios.get('/api/sentences/yesterday-best', {
      params: { userId: currentUser.value.id }
    })
    if (response.data.code === 200) {
      yesterdayBestSentence.value = response.data.data
        ? { ...response.data.data, isLiked: response.data.data.isLiked || false }
        : null
    }
  } catch (error) { console.error('加载昨日最佳失败:', error) }
  finally { yesterdayLoading.value = false }
}

const loadPoems = async () => {
  loading.value = true
  try {
    const response = await axios.get('/api/sentences/poems', {
      params: { page: currentPage.value, pageSize: pageSize.value, userId: currentUser.value.id }
    })
    if (response.data.code === 200) {
      sentences.value = response.data.data.items.map(s => ({ ...s, isLiked: s.isLiked || false }))
      total.value = response.data.data.total
    }
  } catch (error) { ElMessage.error('加载诗句失败') }
  finally { loading.value = false }
}

const loadYuyans = async () => {
  loading.value = true
  try {
    const response = await axios.get('/api/sentences/yuyans', {
      params: { page: currentPage.value, pageSize: pageSize.value, userId: currentUser.value.id }
    })
    if (response.data.code === 200) {
      sentences.value = response.data.data.items.map(s => ({ ...s, isLiked: s.isLiked || false }))
      total.value = response.data.data.total
    }
  } catch (error) { ElMessage.error('加载玉言失败') }
  finally { loading.value = false }
}

/* ═══ 交互 ═══ */

const switchTab = async (tab) => {
  activeTab.value = tab
  searchTag.value = ''
  isSearching.value = false
  currentPage.value = 1
  showPagination.value = true

  if (tab === 'today') await loadTodaySentences()
  else if (tab === 'poem') await loadPoems()
  else if (tab === 'yuyan') await loadYuyans()
}

const handleCurrentChange = (newPage) => {
  currentPage.value = newPage
  if (activeTab.value === 'today') loadTodaySentences()
  else if (activeTab.value === 'poem') loadPoems()
  else if (activeTab.value === 'yuyan') loadYuyans()
}

const handleSearch = async () => {
  if (!searchTag.value.trim()) {
    loadTodaySentences()
    isSearching.value = false
    return
  }

  loading.value = true
  isSearching.value = true
  currentPage.value = 1
  showPagination.value = false

  try {
    const response = await axios.get('/api/sentences/search', { params: { tag: searchTag.value } })
    if (response.data.code === 200) {
      sentences.value = response.data.data.map(s => ({ ...s, isLiked: false }))
    }
  } catch (error) { ElMessage.error('搜索失败') }
  finally { loading.value = false }
}

const toggleLike = async (sentence) => {
  try {
    const response = await axios.post(
      `/api/sentences/${sentence.id}/like`,
      { userId: currentUser.value.id }
    )
    if (response.data.code === 200) {
      const idx = sentences.value.findIndex(s => s.id === sentence.id)
      if (idx !== -1) {
        const liked = response.data.data.liked
        sentences.value[idx].like_count += liked ? 1 : -1
        sentences.value[idx].isLiked = liked
        ElMessage.success(liked ? '已点赞' : '已取消点赞')
      }
    }
  } catch (error) { ElMessage.error('操作失败') }
}

const toggleLikeForYesterday = async (sentence) => {
  try {
    const response = await axios.post(
      `/api/sentences/${sentence.id}/like`,
      { userId: currentUser.value.id }
    )
    if (response.data.code === 200) {
      const liked = response.data.data.liked
      yesterdayBestSentence.value.like_count += liked ? 1 : -1
      yesterdayBestSentence.value.isLiked = liked
      ElMessage.success(liked ? '已点赞' : '已取消点赞')
    }
  } catch (error) { ElMessage.error('操作失败') }
}

const goToEdit = () => router.push('/edit')

const handleUserCommand = (command) => {
  if (command === 'settings') settingsVisible.value = true
  else if (command === 'uploads') router.push('/my-uploads')
  else if (command === 'admin') router.push('/admin')
}

const handleSettingsUpdate = (updatedUser) => {
  currentUser.value = { ...currentUser.value, ...updatedUser }
  localStorage.setItem('user', JSON.stringify(currentUser.value))
}

const handleLogout = () => {
  localStorage.removeItem('user')
  localStorage.removeItem('lastLoginDate')
  sessionStorage.removeItem('poemChallengePassed')
  ElMessage.success('已辞别')
  router.push('/poem-challenge')
}

/* ═══ 工具 ═══ */

const formatDate = (dateString) => {
  if (!dateString) return ''
  const d = new Date(dateString)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/* ═══ 复制保护 ═══ */

const handleCopyEvent = (event) => {
  const selection = window.getSelection()
  if (!selection || !selection.toString().trim()) return

  const selectedText = selection.toString().trim()
  const sentenceCard = findSentenceByContent(selectedText)

  if (sentenceCard && sentenceCard.user_id === currentUser.value.id) return

  if (sentenceCard && !sentenceCard.isLiked) {
    event.preventDefault()
    ElMessage.warning('请先点赞后再复制')
  }
}

const findSentenceByContent = (selectedText) => {
  if (yesterdayBestSentence.value) {
    const content = yesterdayBestSentence.value.content.trim()
    if (content.includes(selectedText) || selectedText.includes(content))
      return yesterdayBestSentence.value
  }
  for (const sentence of sentences.value) {
    const content = sentence.content.trim()
    if (content.includes(selectedText) || selectedText.includes(content))
      return sentence
  }
  return null
}
</script>

<style scoped>
/* ═══════════════════════════════════════════
   Dashboard — 首页 · 水墨书卷风
   ═══════════════════════════════════════════ */

.dashboard {
  min-height: 100vh;
  background:
    linear-gradient(180deg, var(--xuan-paper-white), var(--xuan-paper-soft) 40%, var(--xuan-paper-warm));
  position: relative;
  z-index: 1;
}

/* ═══ 顶栏 ═══ */
.top-bar {
  background: linear-gradient(135deg,
    rgba(28, 28, 28, 0.95) 0%,
    rgba(44, 44, 44, 0.93) 100%);
  backdrop-filter: blur(12px);
  border-bottom: 2px solid var(--antique-gold);
  position: sticky;
  top: 0;
  z-index: 100;
}

.top-bar-inner {
  max-width: 1100px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 24px;
  height: 56px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-seal {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1.5px solid var(--seal-red);
  color: var(--seal-red);
  font-size: 18px;
  font-weight: 700;
  font-family: var(--font-display);
  border-radius: 3px;
  transform: rotate(-3deg);
}

.brand h1 {
  font-size: 22px;
  font-weight: 600;
  color: var(--xuan-paper-white);
  letter-spacing: 6px;
  font-family: var(--font-display);
}

.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.user-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 6px 12px;
  border-radius: 20px;
  transition: background var(--transition-fast);
}

.user-badge:hover {
  background: rgba(255,255,255,0.08);
}

.user-avatar {
  font-size: 18px;
}

.user-name {
  color: var(--xuan-paper-warm);
  font-size: 14px;
  font-family: var(--font-display);
  letter-spacing: 2px;
}

.chevron {
  color: var(--ink-faint);
  font-size: 10px;
  margin-left: 2px;
}

.logout-btn {
  padding: 6px 16px;
  font-size: 13px;
  font-family: var(--font-display);
  letter-spacing: 2px;
  color: var(--ink-faint);
  background: transparent;
  border: 1px solid rgba(255,255,255,0.15);
  border-radius: 20px;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.logout-btn:hover {
  color: var(--seal-red-light);
  border-color: var(--seal-red);
}

/* ═══ 主体 ═══ */
.main-area {
  max-width: 900px;
  margin: 0 auto;
  padding: 24px 20px 60px;
}

/* ═══ 工具栏 ═══ */
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
}

.search-group {
  display: flex;
  flex: 1;
  max-width: 400px;
}

.search-input {
  flex: 1;
  padding: 10px 16px;
  font-size: 14px;
  font-family: var(--font-body);
  color: var(--ink-heavy);
  background: rgba(255,255,255,0.8);
  border: 1px solid var(--border-light);
  border-right: none;
  border-radius: var(--radius-sm) 0 0 var(--radius-sm);
  outline: none;
  transition: all var(--transition-smooth);
}

.search-input:focus {
  border-color: var(--antique-gold);
  box-shadow: 0 2px 8px var(--antique-gold-glow);
}

.search-input::placeholder {
  color: var(--ink-faint);
  letter-spacing: 1px;
}

.search-btn {
  padding: 10px 16px;
  background: var(--xuan-paper-white);
  border: 1px solid var(--border-light);
  border-left: 0;
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.search-btn:hover {
  background: var(--antique-gold-pale);
}

.add-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 24px;
  font-size: 15px;
  font-family: var(--font-display);
  letter-spacing: 3px;
  color: var(--xuan-paper-white);
  background: linear-gradient(135deg, var(--ink-black), var(--ink-heavy));
  border: none;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all var(--transition-smooth);
}

.add-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 16px rgba(44,44,44,0.3);
}

/* ═══ 昨日最佳 ═══ */
.best-section {
  margin-bottom: 24px;
}

.section-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 14px;
  color: var(--antique-gold-dark);
  font-family: var(--font-display);
  letter-spacing: 2px;
}

.label-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(to right, var(--antique-gold), transparent);
  opacity: 0.3;
}

.best-card {
  padding: 24px 28px;
  background: linear-gradient(135deg,
    rgba(255,255,255,0.95) 0%,
    rgba(252,248,238,0.9) 100%);
  border: 1px solid var(--border-light);
  border-left: 4px solid var(--antique-gold);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-card);
  transition: all var(--transition-smooth);
  position: relative;
  overflow: hidden;
}

.best-card::after {
  content: '';
  position: absolute;
  top: -40px;
  right: -30px;
  width: 120px;
  height: 120px;
  background: radial-gradient(circle, rgba(184,152,74,0.06) 0%, transparent 70%);
  border-radius: 50%;
  pointer-events: none;
}

.best-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-gold);
}

/* ═══ Tab 切换 ═══ */
.tabs-row {
  display: flex;
  gap: 4px;
  margin-bottom: 16px;
  background: rgba(255,255,255,0.6);
  border-radius: var(--radius-sm);
  padding: 4px;
  border: 1px solid var(--border-hairline);
}

.tab-btn {
  flex: 1;
  padding: 10px 16px;
  font-size: 14px;
  font-family: var(--font-display);
  letter-spacing: 2px;
  color: var(--ink-light);
  background: transparent;
  border: none;
  border-radius: var(--radius-xs);
  cursor: pointer;
  transition: all var(--transition-smooth);
  position: relative;
}

.tab-btn.active {
  color: var(--ink-deepest);
  background: white;
  box-shadow: var(--shadow-float);
}

.tab-ink {
  position: absolute;
  bottom: 4px;
  left: 50%;
  transform: translateX(-50%);
  width: 20px;
  height: 2px;
  background: var(--seal-red);
  border-radius: 1px;
}

/* ═══ 内容区 ═══ */
.content-list {
  min-height: 200px;
}

.empty-state {
  text-align: center;
  padding: 60px 20px;
  color: var(--ink-faint);
}

.empty-icon {
  font-size: 48px;
  display: block;
  margin-bottom: 12px;
}

.empty-state p {
  font-family: var(--font-display);
  letter-spacing: 2px;
}

.empty-hint {
  font-size: 13px;
  margin-top: 4px;
}

/* ═══ 句子卡片 ═══ */
.sentence-card {
  margin-bottom: 12px;
  padding: 22px 26px;
  background: linear-gradient(135deg,
    rgba(255,254,250,0.96) 0%,
    rgba(252,249,242,0.94) 100%);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-float);
  transition: all var(--transition-smooth);
  position: relative;
}

.sentence-card:hover {
  transform: translateY(-2px);
  border-color: var(--antique-gold-light);
  box-shadow: var(--shadow-card);
}

.card-text {
  font-size: 17px;
  line-height: 1.9;
  color: var(--ink-heavy);
  margin-bottom: 14px;
  font-family: var(--font-display);
  letter-spacing: 0.03em;
  white-space: pre-wrap;
  word-break: break-word;
}

.card-text::first-letter {
  font-size: 1.3em;
  font-weight: 600;
  color: var(--ink-deepest);
}

/* ═══ 卡片底部信息 ═══ */
.card-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.meta-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.tag-badge {
  display: inline-block;
  padding: 2px 10px;
  font-size: 12px;
  font-family: var(--font-body);
  color: var(--antique-gold-dark);
  background: var(--antique-gold-pale);
  border: 1px solid rgba(184,152,74,0.2);
  border-radius: 3px;
  letter-spacing: 1px;
}

.meta-info {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--ink-faint);
  font-family: var(--font-body);
}

.meta-author {
  color: var(--ink-medium);
  font-weight: 500;
}

.meta-divider {
  color: var(--border-medium);
}

.meta-time {
  letter-spacing: 0.5px;
}

/* ═══ 点赞按钮 ═══ */
.like-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px 8px;
  font-size: 12px;
  font-family: var(--font-body);
  color: var(--ink-faint);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 16px;
  cursor: pointer;
  transition: all var(--transition-fast);
  margin-left: 4px;
}

.like-btn:hover {
  color: var(--seal-red);
  background: var(--seal-red-pale);
  border-color: var(--seal-red-pale);
}

.like-btn.active {
  color: var(--seal-red);
  font-weight: 600;
}

.like-star {
  font-size: 16px;
  transition: transform var(--transition-spring);
}

.like-btn:hover .like-star {
  transform: scale(1.2);
}

/* ═══ 分页 ═══ */
.pagination-wrap {
  margin-top: 24px;
  display: flex;
  justify-content: center;
}

/* ═══ 响应式 ═══ */
@media (max-width: 768px) {
  .top-bar-inner { padding: 0 16px; height: 50px; }
  .brand h1 { font-size: 18px; letter-spacing: 4px; }
  .brand-seal { width: 28px; height: 28px; font-size: 16px; }
  .main-area { padding: 16px 12px 40px; }
  .toolbar { flex-direction: column; }
  .search-group { max-width: none; width: 100%; }
  .add-btn { width: 100%; justify-content: center; }
  .card-text { font-size: 15px; line-height: 1.8; }
  .sentence-card { padding: 18px 16px; }
  .best-card { padding: 18px 16px; }
}

@media (max-width: 480px) {
  .top-bar-inner { padding: 0 12px; }
  .brand h1 { font-size: 16px; letter-spacing: 3px; }
  .user-name { display: none; }
  .main-area { padding: 12px 8px 32px; }
  .card-text { font-size: 14px; }
  .sentence-card { padding: 14px 12px; }
  .tab-btn { font-size: 12px; padding: 8px 6px; letter-spacing: 1px; }
  .meta-info { font-size: 11px; }
}
</style>
