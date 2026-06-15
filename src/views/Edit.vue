<template>
  <div class="edit-page">
    <header class="top-bar">
      <div class="top-bar-inner">
        <div class="brand">
          <span class="brand-seal">赏</span>
          <h1>拈句</h1>
        </div>
        <button class="back-btn" @click="goBack">← 返回</button>
      </div>
    </header>

    <main class="main-area">
      <div class="form-card">
        <div class="form-header">
          <span class="form-icon">✍</span>
          <span>落笔生花</span>
        </div>

        <el-form :model="sentenceForm" label-width="0" size="large" @submit.prevent>
          <!-- 内容 -->
          <div class="field-group">
            <label class="field-label">内容</label>
            <textarea
              v-model="sentenceForm.content"
              class="content-area"
              :rows="5"
              placeholder="在此写下你的诗句或玉言..."
              maxlength="500"
            ></textarea>
            <div class="char-count">{{ sentenceForm.content.length }}/500</div>
          </div>

          <!-- 类型 -->
          <div class="field-group">
            <label class="field-label">体裁</label>
            <div class="type-toggle">
              <button
                class="type-btn"
                :class="{ active: sentenceForm.type === 'poem' }"
                @click="sentenceForm.type = 'poem'"
              >诗</button>
              <button
                class="type-btn"
                :class="{ active: sentenceForm.type === 'yuyan' }"
                @click="sentenceForm.type = 'yuyan'"
              >玉言</button>
            </div>
          </div>

          <!-- 标签 -->
          <div class="field-group">
            <label class="field-label">标签</label>
            <div class="tags-area">
              <span
                v-for="(tag, i) in sentenceForm.tags"
                :key="i"
                class="tag-chip"
              >
                {{ tag }}
                <button class="tag-remove" @click="removeTag(i)">×</button>
              </span>

              <input
                v-if="inputVisible"
                ref="InputRef"
                v-model="inputValue"
                class="tag-input"
                placeholder="输入标签"
                @blur="handleInputConfirm"
                @keyup.enter="handleInputConfirm"
              />

              <button
                v-if="!inputVisible && sentenceForm.tags.length < 5"
                class="add-tag-btn"
                @click="showInput"
              >
                + 添加
              </button>
            </div>
          </div>

          <!-- 按钮 -->
          <div class="form-actions">
            <button
              class="submit-btn"
              :class="{ loading: submitLoading }"
              :disabled="submitLoading"
              @click="handleSubmit"
            >
              <span v-if="submitLoading">
                <i>·</i><i>·</i><i>·</i>
              </span>
              <span v-else>发布</span>
            </button>
            <button class="cancel-btn" @click="goBack">取消</button>
          </div>
        </el-form>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import axios from 'axios'

const router = useRouter()
const currentUser = ref({})
const submitLoading = ref(false)
const sentenceForm = reactive({ content: '', type: 'poem', tags: [] })
const inputVisible = ref(false)
const inputValue = ref('')
const InputRef = ref(null)

onMounted(() => {
  const user = localStorage.getItem('user')
  if (!user) { router.push('/login'); return }
  currentUser.value = JSON.parse(user)
})

const showInput = () => {
  inputVisible.value = true
  nextTick(() => InputRef.value?.focus())
}

const handleInputConfirm = () => {
  const val = inputValue.value.trim()
  if (val && !sentenceForm.tags.includes(val)) {
    sentenceForm.tags.push(val)
  }
  inputVisible.value = false
  inputValue.value = ''
}

const removeTag = (i) => sentenceForm.tags.splice(i, 1)

/* ═══ 申诉流程（共享） ═══ */

const handleAppealFlow = async (rejectReason) => {
  try {
    await ElMessageBox.confirm(
      `${rejectReason}\n\n您可以修改后重新提交，或者提交申诉请求人工审核。`,
      '内容审核未通过',
      { confirmButtonText: '提交申诉', cancelButtonText: '知道了', type: 'warning', distinguishCancelAndClose: true }
    )

    const saveResponse = await axios.post('/api/sentences', {
      content: sentenceForm.content, tags: sentenceForm.tags,
      userId: currentUser.value.id, type: sentenceForm.type
    })

    if (saveResponse.data.code === 200 && saveResponse.data.data.status === 'rejected') {
      const { value: reason } = await ElMessageBox.prompt(
        '请输入申诉理由：', '提交申诉',
        {
          confirmButtonText: '提交', cancelButtonText: '取消',
          inputType: 'textarea', inputPlaceholder: '请详细说明您的申诉理由...',
          inputValidator: (v) => {
            if (!v?.trim()) return '申诉理由不能为空'
            if (v.length > 500) return '申诉理由不能超过500字'
            return true
          }
        }
      )

      await axios.post('/api/appeals/submit', {
        sentenceId: saveResponse.data.data.id,
        userId: currentUser.value.id, reason: reason.trim()
      })

      await ElMessageBox.alert(
        '申诉已提交成功，管理员将尽快审核。',
        '申诉成功', { confirmButtonText: '知道了', type: 'success' }
      )

      sentenceForm.content = ''
      sentenceForm.tags = []
      sentenceForm.type = 'poem'
      router.push('/my-uploads')
    }
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    throw error
  }
}

/* ═══ 提交 ═══ */

const handleSubmit = async () => {
  if (!sentenceForm.content.trim()) { ElMessage.error('请输入内容'); return }
  if (sentenceForm.tags.length === 0) { ElMessage.error('请至少添加一个标签'); return }

  submitLoading.value = true

  try {
    // AI 预检
    const checkRes = await axios.post('/api/ai/check-content', {
      content: sentenceForm.content, type: sentenceForm.type
    })

    if (checkRes.data.code === 200 && !checkRes.data.data.passed) {
      await handleAppealFlow(checkRes.data.data.reason)
      return
    }

    // 提交句子
    const res = await axios.post('/api/sentences', {
      content: sentenceForm.content, tags: sentenceForm.tags,
      userId: currentUser.value.id, type: sentenceForm.type
    })

    if (res.data.code === 200 && res.data.data.status === 'approved') {
      ElMessage.success('发布成功！')
      sentenceForm.content = ''
      sentenceForm.tags = []
      sentenceForm.type = 'poem'
      setTimeout(() => router.push('/dashboard'), 800)
    }
  } catch (error) {
    const msg = error.response?.data?.message
    if (msg && error.response?.data?.code === 400) {
      try { await handleAppealFlow(msg) } catch (e) {
        if (e !== 'cancel' && e !== 'close') ElMessage.error('申诉提交失败')
      }
    } else {
      ElMessage.error(msg || '发布失败')
    }
  } finally { submitLoading.value = false }
}

const goBack = () => router.back()
</script>

<style scoped>
/* ═══════════════════════════════════════════
   编辑页 — 拈句 · 落笔生花
   ═══════════════════════════════════════════ */

.edit-page {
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
  max-width: 800px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px;
  height: 52px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-seal {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1.5px solid var(--seal-red);
  color: var(--seal-red);
  font-size: 15px;
  font-weight: 700;
  font-family: var(--font-display);
  border-radius: 2px;
  transform: rotate(-3deg);
}

.brand h1 {
  font-size: 18px;
  color: var(--xuan-paper-white);
  letter-spacing: 4px;
  font-family: var(--font-display);
}

.back-btn {
  padding: 6px 16px;
  font-size: 13px;
  font-family: var(--font-display);
  color: var(--ink-faint);
  background: transparent;
  border: 1px solid rgba(255,255,255,0.15);
  border-radius: 20px;
  cursor: pointer;
  letter-spacing: 1px;
  transition: all var(--transition-fast);
}

.back-btn:hover {
  color: var(--xuan-paper-white);
  border-color: rgba(255,255,255,0.3);
}

/* ═══ 主体 ═══ */
.main-area {
  max-width: 700px;
  margin: 0 auto;
  padding: 28px 16px 60px;
}

.form-card {
  background: rgba(252,250,246,0.96);
  backdrop-filter: blur(10px);
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-light);
  box-shadow: var(--shadow-card);
  padding: 36px 32px;
}

.form-header {
  text-align: center;
  margin-bottom: 32px;
  font-size: 18px;
  color: var(--ink-heavy);
  font-family: var(--font-display);
  letter-spacing: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.form-icon {
  font-size: 20px;
}

/* ═══ 字段 ═══ */
.field-group {
  margin-bottom: 24px;
}

.field-label {
  display: block;
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--ink-medium);
  font-family: var(--font-display);
  letter-spacing: 2px;
}

/* ═══ 内容区 ═══ */
.content-area {
  width: 100%;
  padding: 16px;
  font-size: 17px;
  font-family: var(--font-display);
  color: var(--ink-heavy);
  line-height: 1.9;
  background: rgba(255,255,255,0.8);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-md);
  resize: vertical;
  outline: none;
  transition: all var(--transition-smooth);
  letter-spacing: 0.03em;
}

.content-area::placeholder {
  color: var(--ink-faint);
  letter-spacing: 2px;
}

.content-area:focus {
  border-color: var(--bamboo-green);
  box-shadow: 0 2px 16px rgba(107,140,66,0.1);
  background: white;
}

.char-count {
  text-align: right;
  font-size: 12px;
  color: var(--ink-faint);
  margin-top: 4px;
  font-family: var(--font-body);
}

/* ═══ 类型切换 ═══ */
.type-toggle {
  display: flex;
  gap: 8px;
}

.type-btn {
  flex: 1;
  padding: 12px;
  font-size: 16px;
  font-family: var(--font-display);
  letter-spacing: 4px;
  color: var(--ink-light);
  background: rgba(255,255,255,0.6);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all var(--transition-smooth);
}

.type-btn.active {
  color: var(--bamboo-green);
  background: var(--bamboo-green-pale);
  border-color: var(--bamboo-green);
  font-weight: 600;
}

.type-btn:hover:not(.active) {
  border-color: var(--border-medium);
}

/* ═══ 标签 ═══ */
.tags-area {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 10px 12px;
  background: rgba(255,255,255,0.7);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-sm);
}

.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  font-size: 13px;
  color: var(--antique-gold-dark);
  background: var(--antique-gold-pale);
  border: 1px solid rgba(184,152,74,0.25);
  border-radius: 4px;
  font-family: var(--font-body);
}

.tag-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  padding: 0;
  font-size: 13px;
  color: var(--ink-faint);
  background: transparent;
  border: none;
  cursor: pointer;
  border-radius: 50%;
  transition: all var(--transition-fast);
}

.tag-remove:hover {
  color: var(--seal-red);
  background: var(--seal-red-pale);
}

.tag-input {
  width: 100px;
  padding: 4px 8px;
  font-size: 13px;
  font-family: var(--font-body);
  border: 1px dashed var(--border-medium);
  border-radius: 4px;
  outline: none;
  background: transparent;
}

.add-tag-btn {
  padding: 4px 12px;
  font-size: 12px;
  font-family: var(--font-body);
  color: var(--ink-light);
  background: transparent;
  border: 1px dashed var(--border-medium);
  border-radius: 4px;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.add-tag-btn:hover {
  color: var(--bamboo-green);
  border-color: var(--bamboo-green);
}

/* ═══ 按钮 ═══ */
.form-actions {
  display: flex;
  gap: 12px;
  margin-top: 32px;
}

.submit-btn {
  flex: 2;
  padding: 14px;
  font-size: 16px;
  font-family: var(--font-display);
  letter-spacing: 4px;
  color: var(--xuan-paper-white);
  background: linear-gradient(135deg, var(--seal-red), var(--seal-red-dark));
  border: none;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all var(--transition-smooth);
  box-shadow: 0 4px 16px rgba(196,60,60,0.2);
}

.submit-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 6px 24px rgba(196,60,60,0.35);
}

.submit-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.submit-btn.loading i {
  animation: dotPulse 1.2s ease-in-out infinite;
  font-style: normal;
  margin: 0 2px;
}
.submit-btn.loading i:nth-child(2) { animation-delay: 0.2s; }
.submit-btn.loading i:nth-child(3) { animation-delay: 0.4s; }

@keyframes dotPulse {
  0%, 100% { opacity: 0.2; }
  50% { opacity: 1; }
}

.cancel-btn {
  flex: 1;
  padding: 14px;
  font-size: 14px;
  font-family: var(--font-display);
  letter-spacing: 2px;
  color: var(--ink-light);
  background: transparent;
  border: 1px solid var(--border-medium);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.cancel-btn:hover {
  border-color: var(--ink-faint);
  color: var(--ink-medium);
}

/* ═══ 响应式 ═══ */
@media (max-width: 768px) {
  .form-card { padding: 24px 18px; }
  .content-area { font-size: 15px; }
  .form-actions { flex-direction: column; }
  .submit-btn, .cancel-btn { width: 100%; }
}

@media (max-width: 480px) {
  .main-area { padding: 16px 8px 40px; }
  .form-card { padding: 20px 14px; }
}
</style>
