<template>
  <div class="auth-page">
    <div class="auth-card">
      <!-- 装饰顶边 -->
      <div class="card-accent"></div>

      <!-- 标题 -->
      <div class="auth-header">
        <router-link to="/poem-challenge" class="back-home">← 回雅集</router-link>
        <h2>登 录</h2>
        <p class="subtitle">既见君子，云胡不喜</p>
      </div>

      <el-form
        ref="loginFormRef"
        :model="loginForm"
        :rules="loginRules"
        label-width="72px"
        @keyup.enter="handleLogin"
        class="auth-form"
      >
        <el-form-item label="用户名" prop="username">
          <el-input
            v-model="loginForm.username"
            placeholder="请输入用户名"
            prefix-icon=""
          >
            <template #prefix>
              <span class="input-icon">☷</span>
            </template>
          </el-input>
        </el-form-item>

        <el-form-item label="密码" prop="password">
          <el-input
            v-model="loginForm.password"
            type="password"
            placeholder="请输入密码"
            show-password
          >
            <template #prefix>
              <span class="input-icon">☲</span>
            </template>
          </el-input>
        </el-form-item>

        <el-form-item label-width="0">
          <button
            type="button"
            class="auth-btn"
            :class="{ loading: loading }"
            :disabled="loading"
            @click="handleLogin"
          >
            <span v-if="loading" class="btn-loading">
              <i>·</i><i>·</i><i>·</i>
            </span>
            <span v-else>入 席</span>
          </button>
        </el-form-item>
      </el-form>

      <div class="auth-footer">
        <span>尚无席位？</span>
        <router-link to="/register">注册入席 →</router-link>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import axios from 'axios'

const router = useRouter()
const loginFormRef = ref(null)
const loading = ref(false)

const loginForm = reactive({ username: '', password: '' })

const loginRules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

const handleLogin = async () => {
  await loginFormRef.value?.validate(async (valid) => {
    if (!valid || loading.value) return
    loading.value = true

    try {
      const response = await axios.post('/api/login', {
        username: loginForm.username,
        password: loginForm.password
      })

      if (response.data.code === 200) {
        localStorage.setItem('user', JSON.stringify(response.data.data))
        localStorage.setItem('lastLoginDate', new Date().toDateString())
        ElMessage.success('登录成功！')
        setTimeout(() => router.push('/dashboard'), 500)
      }
    } catch (error) {
      ElMessage.error(error.response?.data?.message || '登录失败')
    } finally {
      loading.value = false
    }
  })
}
</script>

<style scoped>
/* ═══════════════════════════════════════════
   登录页 — 水墨宫廷风
   ═══════════════════════════════════════════ */

.auth-page {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 20px;
  z-index: 1;
  background:
    radial-gradient(ellipse at 70% 20%, rgba(184,152,74,0.05) 0%, transparent 50%),
    radial-gradient(ellipse at 30% 80%, rgba(91,124,153,0.04) 0%, transparent 45%),
    linear-gradient(180deg, var(--xuan-paper-white), var(--xuan-paper-soft));
}

.auth-card {
  width: 420px;
  max-width: 94vw;
  padding: 0 0 32px;
  background: rgba(252,250,246,0.96);
  backdrop-filter: blur(20px);
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-light);
  box-shadow: var(--shadow-elevated);
  overflow: hidden;
}

/* ═══ 顶部装饰条 ═══ */
.card-accent {
  height: 4px;
  background: linear-gradient(
    90deg,
    var(--seal-red),
    var(--antique-gold) 40%,
    var(--porcelain-blue) 70%,
    var(--bamboo-green)
  );
}

/* ═══ 标题 ═══ */
.auth-header {
  text-align: center;
  padding: 32px 32px 8px;
}

.back-home {
  display: inline-block;
  font-size: 13px;
  color: var(--ink-faint);
  letter-spacing: 2px;
  margin-bottom: 12px;
  font-family: var(--font-body);
  transition: color var(--transition-fast);
}

.back-home:hover {
  color: var(--antique-gold);
}

.auth-header h2 {
  font-size: 28px;
  font-weight: 600;
  color: var(--ink-deepest);
  letter-spacing: 12px;
  margin-bottom: 8px;
  font-family: var(--font-display);
}

.subtitle {
  font-size: 13px;
  color: var(--ink-faint);
  letter-spacing: 3px;
  font-family: var(--font-display);
}

/* ═══ 表单 ═══ */
.auth-form {
  padding: 28px 32px 0;
}

.input-icon {
  font-size: 16px;
  color: var(--ink-faint);
  opacity: 0.6;
}

/* ═══ 按钮 ═══ */
.auth-btn {
  width: 100%;
  padding: 14px;
  margin-top: 8px;
  font-size: 17px;
  font-family: var(--font-display);
  letter-spacing: 8px;
  color: var(--xuan-paper-white);
  background: linear-gradient(135deg, var(--seal-red), var(--seal-red-dark));
  border: none;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all var(--transition-smooth);
  box-shadow: 0 4px 16px rgba(196, 60, 60, 0.25);
  position: relative;
  overflow: hidden;
}

.auth-btn::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, transparent 0%, rgba(255,255,255,0.12) 50%, transparent 100%);
  transform: translateX(-100%);
  transition: transform 0.6s ease;
}

.auth-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 6px 24px rgba(196, 60, 60, 0.35);
}

.auth-btn:hover:not(:disabled)::after {
  transform: translateX(100%);
}

.auth-btn:active:not(:disabled) {
  transform: translateY(0);
}

.auth-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.btn-loading i {
  animation: dotPulse 1.2s ease-in-out infinite;
  font-style: normal;
  margin: 0 2px;
}
.btn-loading i:nth-child(2) { animation-delay: 0.2s; }
.btn-loading i:nth-child(3) { animation-delay: 0.4s; }

@keyframes dotPulse {
  0%, 100% { opacity: 0.2; }
  50% { opacity: 1; }
}

/* ═══ 底部链接 ═══ */
.auth-footer {
  text-align: center;
  margin-top: 24px;
  padding: 0 32px;
  font-size: 13px;
  color: var(--ink-faint);
  letter-spacing: 1px;
}

.auth-footer a {
  color: var(--seal-red);
  font-weight: 500;
  letter-spacing: 2px;
  margin-left: 4px;
  transition: color var(--transition-fast);
}

.auth-footer a:hover {
  color: var(--seal-red-light);
}

/* ═══ Element Plus 覆盖 ═══ */
:deep(.el-form-item__label) {
  color: var(--ink-medium);
  font-weight: 500;
  font-family: var(--font-display);
  letter-spacing: 2px;
}

:deep(.el-input__wrapper) {
  background: rgba(255,255,255,0.7) !important;
  box-shadow: 0 1px 4px var(--border-hairline) !important;
  border: 1px solid var(--border-light) !important;
  border-radius: var(--radius-sm) !important;
}

:deep(.el-input__wrapper:hover) {
  border-color: var(--antique-gold-light) !important;
}

:deep(.el-input__wrapper.is-focus) {
  border-color: var(--seal-red) !important;
  box-shadow: 0 2px 12px var(--seal-red-glow) !important;
}

/* ═══ 响应式 ═══ */
@media (max-width: 768px) {
  .auth-header { padding: 24px 24px 4px; }
  .auth-form { padding: 20px 24px 0; }
  .auth-footer { padding: 0 24px; }
  .auth-header h2 { font-size: 24px; letter-spacing: 8px; }
}

@media (max-width: 480px) {
  .auth-card { padding-bottom: 24px; }
  .auth-header { padding: 20px 18px 0; }
  .auth-form { padding: 16px 18px 0; }
  .auth-footer { padding: 0 18px; }
  .auth-header h2 { font-size: 22px; letter-spacing: 6px; }
  .auth-btn { font-size: 15px; letter-spacing: 6px; padding: 12px; }
}
</style>
