<template>
  <div class="uploads-page">
    <header class="top-bar">
      <div class="top-bar-inner">
        <div class="brand">
          <span class="brand-seal">赏</span>
          <h1>我的上传</h1>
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
          @click="switchTab(t.key)"
        >{{ t.label }}</button>
      </div>

      <div v-loading="loading" class="cards-list">
        <div v-if="!loading && uploads.length === 0" class="empty-state">
          <span class="empty-icon">📜</span>
          <p>暂无上传</p>
        </div>

        <article v-for="item in uploads" :key="item.id" class="item-card">
          <div class="card-top">
            <span class="type-badge" :class="item.type">
              {{ item.type === 'poem' ? '诗' : '玉言' }}
            </span>
            <span class="status-badge" :class="item.status">
              {{ statusLabel(item.status) }}
            </span>
            <span class="card-date">{{ formatDate(item.created_at) }}</span>
          </div>

          <p class="card-text">{{ item.content }}</p>

          <div class="card-bottom">
            <div class="tags-row">
              <span v-for="tag in item.tags" :key="tag" class="tag-chip">{{ tag }}</span>
            </div>
            <div class="actions">
              <span class="like-count">★ {{ item.like_count }}</span>
              <button class="delete-btn" @click="handleDelete(item)">删除</button>
            </div>
          </div>
        </article>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import axios from 'axios'

const router = useRouter()
const loading = ref(false)
const uploads = ref([])
const activeTab = ref('all')
const currentUser = ref({})

const tabs = [
  { key: 'all', label: '全部' },
  { key: 'poem', label: '诗' },
  { key: 'yuyan', label: '玉言' },
]

const statusLabel = (s) => ({ pending: '待审核', rejected: '已拒绝', approved: '已通过' }[s] || s)

onMounted(() => {
  const user = localStorage.getItem('user')
  if (!user) { router.push('/login'); return }
  currentUser.value = JSON.parse(user)
  loadUploads()
})

const loadUploads = async () => {
  loading.value = true
  try {
    const params = { userId: currentUser.value.id }
    if (activeTab.value !== 'all') params.type = activeTab.value
    const res = await axios.get('/api/sentences/my-uploads', { params })
    if (res.data.code === 200) uploads.value = res.data.data
  } catch (e) { ElMessage.error('加载失败') }
  finally { loading.value = false }
}

const switchTab = (tab) => { activeTab.value = tab; loadUploads() }

const formatDate = (d) => {
  if (!d) return ''
  const dt = new Date(d)
  return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`
}

const goBack = () => router.push('/')
const handleLogout = () => {
  localStorage.removeItem('user')
  ElMessage.success('已辞别')
  router.push('/login')
}

const handleDelete = async (item) => {
  try {
    await ElMessageBox.confirm('确定要删除吗？', '删除确认', {
      confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning'
    })
    const res = await axios.delete(`/api/sentences/${item.id}`, { data: { userId: currentUser.value.id } })
    if (res.data.code === 200) { ElMessage.success('已删除'); loadUploads() }
  } catch (e) { if (e !== 'cancel') ElMessage.error('删除失败') }
}
</script>

<style scoped>
.uploads-page {
  min-height: 100vh;
  background: linear-gradient(180deg, var(--xuan-paper-white), var(--xuan-paper-soft));
  z-index: 1;
  position: relative;
}

.top-bar {
  background: linear-gradient(135deg, rgba(28,28,28,0.95), rgba(44,44,44,0.93));
  border-bottom: 2px solid var(--antique-gold);
  position: sticky;
  top: 0;
  z-index: 100;
}

.top-bar-inner {
  max-width: 900px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px;
  height: 52px;
}

.brand { display: flex; align-items: center; gap: 10px; }

.brand-seal {
  display: flex; align-items: center; justify-content: center;
  width: 28px; height: 28px;
  border: 1.5px solid var(--seal-red);
  color: var(--seal-red); font-size: 15px; font-weight: 700;
  font-family: var(--font-display); border-radius: 2px; transform: rotate(-3deg);
}

.brand h1 {
  font-size: 18px; color: var(--xuan-paper-white);
  letter-spacing: 4px; font-family: var(--font-display);
}

.header-actions { display: flex; gap: 10px; }

.nav-btn, .logout-btn {
  padding: 6px 14px; font-size: 12px; font-family: var(--font-display);
  letter-spacing: 1px; background: transparent; border-radius: 20px; cursor: pointer;
  transition: all var(--transition-fast);
}

.nav-btn {
  color: var(--ink-faint); border: 1px solid rgba(255,255,255,0.15);
}
.nav-btn:hover { color: var(--xuan-paper-white); border-color: rgba(255,255,255,0.3); }

.logout-btn {
  color: var(--ink-faint); border: 1px solid rgba(255,255,255,0.08);
}
.logout-btn:hover { color: var(--seal-red-light); border-color: var(--seal-red); }

.main-area { max-width: 800px; margin: 0 auto; padding: 20px 16px 60px; }

.tab-row {
  display: flex; gap: 4px; margin-bottom: 16px;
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

.cards-list { min-height: 200px; }

.empty-state { text-align: center; padding: 60px 20px; color: var(--ink-faint); }
.empty-icon { font-size: 48px; display: block; margin-bottom: 12px; }

.item-card {
  margin-bottom: 12px; padding: 20px 24px;
  background: rgba(255,254,250,0.96);
  border: 1px solid var(--border-light); border-radius: var(--radius-md);
  box-shadow: var(--shadow-float); transition: all var(--transition-smooth);
}
.item-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-card); }

.card-top { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }

.type-badge {
  padding: 2px 10px; font-size: 11px; font-family: var(--font-body);
  border-radius: 3px; letter-spacing: 1px;
}
.type-badge.poem { color: var(--bamboo-green); background: var(--bamboo-green-pale); }
.type-badge.yuyan { color: var(--dusk-purple); background: var(--dusk-purple-pale); }

.status-badge {
  padding: 2px 10px; font-size: 11px; font-family: var(--font-body);
  border-radius: 3px;
}
.status-badge.approved { color: var(--bamboo-green); background: var(--bamboo-green-pale); }
.status-badge.pending { color: var(--antique-gold-dark); background: var(--antique-gold-pale); }
.status-badge.rejected { color: var(--seal-red); background: var(--seal-red-pale); }

.card-date { margin-left: auto; font-size: 11px; color: var(--ink-faint); }

.card-text {
  font-size: 15px; line-height: 1.8; color: var(--ink-heavy);
  font-family: var(--font-display); white-space: pre-wrap; word-break: break-word;
  margin-bottom: 12px;
}

.card-bottom {
  display: flex; justify-content: space-between; align-items: center;
  gap: 8px; padding-top: 10px; border-top: 1px solid var(--border-hairline);
}

.tags-row { display: flex; gap: 4px; flex-wrap: wrap; }

.tag-chip {
  padding: 1px 8px; font-size: 11px; color: var(--antique-gold-dark);
  background: var(--antique-gold-pale); border-radius: 3px; font-family: var(--font-body);
}

.actions { display: flex; align-items: center; gap: 10px; }

.like-count { font-size: 12px; color: var(--antique-gold); }

.delete-btn {
  padding: 4px 14px; font-size: 12px; font-family: var(--font-body);
  color: var(--seal-red); background: transparent;
  border: 1px solid var(--seal-red-pale); border-radius: 4px;
  cursor: pointer; transition: all var(--transition-fast);
}
.delete-btn:hover { background: var(--seal-red-pale); color: var(--seal-red-dark); }

@media (max-width: 768px) {
  .item-card { padding: 16px; }
  .card-text { font-size: 14px; }
}
</style>
