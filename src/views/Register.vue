<template>
  <div class="auth-page">
    <div class="auth-card">
      <div class="card-accent"></div>

      <div class="auth-header">
        <router-link to="/login" class="back-link">← 返回登录</router-link>
        <h2>注 册</h2>
        <p class="subtitle">有朋自远方来，不亦乐乎</p>
      </div>

      <el-form
        ref="registerFormRef"
        :model="registerForm"
        :rules="registerRules"
        label-width="80px"
        class="auth-form"
      >
        <el-form-item label="用户名" prop="username">
          <el-input
            v-model="registerForm.username"
            placeholder="请输入用户名"
            @blur="checkUsername"
          >
            <template #prefix>
              <span class="input-icon">☷</span>
            </template>
          </el-input>
          <transition name="fade">
            <div v-if="usernameCheck.show" class="username-hint" :class="usernameCheck.type">
              {{ usernameCheck.message }}
            </div>
          </transition>
        </el-form-item>

        <el-form-item label="密码" prop="password">
          <el-input
            v-model="registerForm.password"
            type="password"
            placeholder="不少于6位"
            show-password
          >
            <template #prefix>
              <span class="input-icon">☲</span>
            </template>
          </el-input>
        </el-form-item>

        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input
            v-model="registerForm.confirmPassword"
            type="password"
            placeholder="请再次输入密码"
            show-password
          >
            <template #prefix>
              <span class="input-icon">☲</span>
            </template>
          </el-input>
        </el-form-item>

        <el-form-item label="验证码" prop="captcha">
          <div class="captcha-row">
            <el-input
              v-model="registerForm.captcha"
              placeholder="验证码"
              class="captcha-input"
            />
            <div
              class="captcha-img"
              @click="refreshCaptcha"
              v-html="captchaSvg"
              title="点击刷新"
            ></div>
          </div>
        </el-form-item>

        <el-form-item label-width="0">
          <button
            type="button"
            class="auth-btn"
            :class="{ loading: loading }"
            :disabled="loading"
            @click="handleRegister"
          >
            <span v-if="loading" class="btn-loading">
              <i>·</i><i>·</i><i>·</i>
            </span>
            <span v-else>入 席</span>
          </button>
        </el-form-item>
      </el-form>

      <div class="auth-footer">
        <span>已有席位？</span>
        <router-link to="/login">立即登录 →</router-link>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import axios from 'axios'

const router = useRouter()
const registerFormRef = ref(null)
const loading = ref(false)
const captchaSvg = ref('')

const usernameCheck = ref({ show: false, type: 'info', message: '' })

const registerForm = reactive({
  username: '',
  password: '',
  confirmPassword: '',
  captcha: ''
})

const registerRules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码不能少于6位', trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: '请确认密码', trigger: 'blur' },
    {
      validator: (rule, value, callback) => {
        if (value !== registerForm.password) {
          callback(new Error('两次输入的密码不一致'))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ],
  captcha: [
    { required: true, message: '请输入验证码', trigger: 'blur' },
    { len: 4, message: '验证码为4位字符', trigger: 'blur' }
  ]
}

const refreshCaptcha = async () => {
  try {
    const response = await axios.get('/api/captcha', { withCredentials: true })
    if (response.data.code === 200) {
      captchaSvg.value = response.data.data.svg
      registerForm.captcha = ''
    }
  } catch (error) {
    ElMessage.error('获取验证码失败')
  }
}

const checkUsername = async () => {
  if (!registerForm.username) {
    usernameCheck.value = { show: false, type: 'info', message: '' }
    return
  }

  try {
    const response = await axios.get('/api/check-username', {
      params: { username: registerForm.username }
    })

    if (response.data.code === 200) {
      const exists = response.data.data.exists
      usernameCheck.value = {
        show: true,
        type: exists ? 'error' : 'success',
        message: exists ? '✗ 用户名已存在' : '✓ 用户名可用'
      }
    }
  } catch (error) {
    console.error('检查用户名失败:', error)
  }
}

const handleRegister = async () => {
  await registerFormRef.value?.validate(async (valid) => {
    if (!valid) return
    loading.value = true

    try {
      const response = await axios.post('/api/register', {
        username: registerForm.username,
        password: registerForm.password,
        captcha: registerForm.captcha
      }, { withCredentials: true })

      if (response.data.code === 200) {
        ElMessage.success('注册成功！')
        setTimeout(() => router.push('/login'), 1500)
      }
    } catch (error) {
      ElMessage.error(error.response?.data?.message || '注册失败，请稍后重试')
      refreshCaptcha()
    } finally {
      loading.value = false
    }
  })
}

onMounted(() => refreshCaptcha())
</script>

<style scoped>
/* ═══════════════════════════════════════════
   注册页 — 与登录页统一风格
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
    radial-gradient(ellipse at 30% 15%, rgba(107,140,66,0.04) 0%, transparent 50%),
    radial-gradient(ellipse at 70% 85%, rgba(184,152,74,0.05) 0%, transparent 45%),
    linear-gradient(180deg, var(--xuan-paper-white), var(--xuan-paper-soft));
}

.auth-card {
  width: 440px;
  max-width: 94vw;
  padding: 0 0 32px;
  background: rgba(252,250,246,0.96);
  backdrop-filter: blur(20px);
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-light);
  box-shadow: var(--shadow-elevated);
  overflow: hidden;
}

.card-accent {
  height: 4px;
  background: linear-gradient(
    90deg,
    var(--bamboo-green),
    var(--antique-gold) 40%,
    var(--seal-red)
  );
}

.auth-header {
  text-align: center;
  padding: 32px 32px 8px;
}

.back-link {
  display: inline-block;
  font-size: 13px;
  color: var(--ink-faint);
  letter-spacing: 2px;
  margin-bottom: 12px;
  font-family: var(--font-body);
  transition: color var(--transition-fast);
}

.back-link:hover {
  color: var(--bamboo-green);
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
  padding: 24px 32px 0;
}

.input-icon {
  font-size: 16px;
  color: var(--ink-faint);
  opacity: 0.6;
}

/* ═══ 验证码 ═══ */
.captcha-row {
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
}

.captcha-input {
  flex: 1;
}

.captcha-img {
  width: 120px;
  height: 40px;
  cursor: pointer;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-sm);
  background: white;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all var(--transition-smooth);
  flex-shrink: 0;
}

.captcha-img:hover {
  border-color: var(--bamboo-green);
  box-shadow: 0 2px 8px var(--antique-gold-glow);
}

.captcha-img :deep(svg) {
  width: 100%;
  height: 100%;
}

/* ═══ 用户名提示 ═══ */
.username-hint {
  font-size: 12px;
  margin-top: 4px;
  letter-spacing: 1px;
}

.username-hint.success { color: var(--bamboo-green); }
.username-hint.error { color: var(--seal-red); }
.username-hint.info { color: var(--ink-faint); }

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

.auth-btn:active:not(:disabled) { transform: translateY(0); }
.auth-btn:disabled { opacity: 0.7; cursor: not-allowed; }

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

.auth-footer a:hover { color: var(--seal-red-light); }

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
  border-color: var(--bamboo-green) !important;
  box-shadow: 0 2px 12px rgba(107,140,66,0.15) !important;
}

/* ═══ 动画 ═══ */
.fade-enter-active { transition: all 0.25s ease; }
.fade-leave-active { transition: all 0.15s ease; }
.fade-enter-from,
.fade-leave-to { opacity: 0; transform: translateY(-4px); }

/* ═══ 响应式 ═══ */
@media (max-width: 768px) {
  .auth-header { padding: 24px 24px 4px; }
  .auth-form { padding: 18px 24px 0; }
  .auth-footer { padding: 0 24px; }
  .auth-header h2 { font-size: 24px; letter-spacing: 8px; }
}

@media (max-width: 480px) {
  .auth-card { padding-bottom: 24px; }
  .auth-header { padding: 20px 18px 0; }
  .auth-form { padding: 14px 18px 0; }
  .auth-footer { padding: 0 18px; }
  .auth-header h2 { font-size: 22px; letter-spacing: 6px; }
  .auth-btn { font-size: 15px; letter-spacing: 6px; padding: 12px; }
  .captcha-row { flex-direction: column; }
  .captcha-img { width: 100%; height: 44px; }
}
</style>
