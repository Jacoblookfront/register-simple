<template>
  <div class="challenge-page">
    <!-- 装饰性背景 -->
    <div class="bg-mountains"></div>

    <div class="challenge-card">
      <!-- 顶部装饰 -->
      <div class="card-top-ornament">
        <span class="ornament-dot"></span>
        <span class="ornament-line"></span>
        <span class="ornament-diamond">◆</span>
        <span class="ornament-line"></span>
        <span class="ornament-dot"></span>
      </div>

      <!-- 标题区 -->
      <div class="brand-area">
        <div class="seal-stamp">赏</div>
        <h1 class="brand-title">与君赏</h1>
        <p class="brand-subtitle">以诗会友 · 以文沁心</p>
      </div>

      <!-- 加载中 -->
      <div v-if="loading" class="loading-area">
        <div class="ink-loader">
          <span></span><span></span><span></span>
        </div>
        <p>研磨铺纸，待君题诗...</p>
      </div>

      <!-- 开始挑战 -->
      <div v-else-if="!challengeStarted" class="start-area">
        <p class="greeting">今日雅集，请君对诗</p>
        <p class="hint">对出下句，方可入席</p>
        <button class="start-btn" @click="startChallenge">
          <span>开始挑战</span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </button>
      </div>

      <!-- 答题中 -->
      <div v-else class="answer-area">
        <div class="poem-card">
          <p class="poem-label">请对出下句</p>
          <p class="poem-line">{{ firstLine }}</p>
          <div class="poem-brush-stroke"></div>
        </div>

        <div class="answer-input-group">
          <input
            ref="answerInput"
            v-model="answerForm.answer"
            class="answer-input"
            placeholder="请输入下句..."
            @keyup.enter="submitAnswer"
          />
          <button
            class="submit-btn"
            :class="{ loading: verifying }"
            :disabled="verifying"
            @click="submitAnswer"
          >
            <span v-if="!verifying">呈交</span>
            <span v-else class="btn-dots">
              <i>·</i><i>·</i><i>·</i>
            </span>
          </button>
        </div>

        <!-- 正确/错误反馈 -->
        <transition name="fade-slide">
          <div v-if="successMessage" class="feedback success">
            <span class="feedback-icon">✓</span>
            <span>{{ successMessage }}</span>
          </div>
        </transition>
        <transition name="fade-slide">
          <div v-if="errorMessage" class="feedback error">
            <span class="feedback-icon">✗</span>
            <span>{{ errorMessage }}</span>
          </div>
        </transition>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import axios from 'axios'

const router = useRouter()
const loading = ref(true)
const verifying = ref(false)
const challengeStarted = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const firstLine = ref('')
const secondLine = ref('')
const answerInput = ref(null)
const answerForm = reactive({ answer: '' })

const startChallenge = async () => {
  challengeStarted.value = true
  await nextTick()
  answerInput.value?.focus()
}

const getNewChallenge = async () => {
  loading.value = true
  errorMessage.value = ''
  successMessage.value = ''
  answerForm.answer = ''

  try {
    const response = await axios.post('/api/generate-poem-challenge')
    if (response.data.code === 200) {
      firstLine.value = response.data.data.firstLine
      secondLine.value = response.data.data.secondLine
    }
  } catch (error) {
    ElMessage.error(error.response?.data?.message || '获取题目失败')
  } finally {
    loading.value = false
    await nextTick()
    answerInput.value?.focus()
  }
}

const submitAnswer = async () => {
  if (!answerForm.answer.trim() || verifying.value) return

  verifying.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const response = await axios.post('/api/verify-poem-answer', {
      userAnswer: answerForm.answer,
      correctAnswer: secondLine.value
    })

    if (response.data.code === 200) {
      if (response.data.data.isCorrect) {
        successMessage.value = '妙哉！请君入席...'
        sessionStorage.setItem('poemChallengePassed', 'true')

        setTimeout(() => {
          const userInfo = localStorage.getItem('user')
          const lastLoginDate = localStorage.getItem('lastLoginDate')
          const today = new Date().toDateString()

          if (userInfo && lastLoginDate === today) {
            router.push('/dashboard')
          } else {
            router.push('/login')
          }
        }, 1800)
      } else {
        errorMessage.value = '诗意未合，请君再试'
      }
    }
  } catch (error) {
    ElMessage.error(error.response?.data?.message || '验证失败')
  } finally {
    verifying.value = false
  }
}

getNewChallenge()
</script>

<style scoped>
/* ═══════════════════════════════════════════
   Challenge Page — 诗词挑战 · 入口页
   ═══════════════════════════════════════════ */

.challenge-page {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 20px;
  overflow: hidden;
  z-index: 1;
}

/* ═══ 背景远山 ═══ */
.bg-mountains {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  background:
    radial-gradient(ellipse 120% 30% at 20% 80%, rgba(44,44,44,0.04) 0%, transparent 60%),
    radial-gradient(ellipse 80% 20% at 60% 85%, rgba(44,44,44,0.03) 0%, transparent 55%),
    radial-gradient(ellipse 100% 25% at 80% 90%, rgba(91,124,153,0.03) 0%, transparent 58%),
    linear-gradient(180deg,
      var(--xuan-paper-white) 0%,
      var(--xuan-paper-soft) 50%,
      var(--xuan-paper-warm) 100%
    );
}

/* ═══ 卡片主体 ═══ */
.challenge-card {
  position: relative;
  z-index: 1;
  width: 480px;
  max-width: 94vw;
  padding: 48px 36px 36px;
  background: rgba(252, 250, 246, 0.96);
  backdrop-filter: blur(20px);
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-light);
  box-shadow: var(--shadow-elevated);
}

/* ═══ 顶部装饰 ═══ */
.card-top-ornament {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-bottom: 32px;
}

.ornament-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--antique-gold);
  opacity: 0.6;
}

.ornament-line {
  width: 40px;
  height: 1px;
  background: linear-gradient(to right, transparent, var(--antique-gold), transparent);
}

.ornament-diamond {
  color: var(--seal-red);
  font-size: 10px;
  opacity: 0.7;
}

/* ═══ 品牌标识 ═══ */
.brand-area {
  text-align: center;
  margin-bottom: 36px;
}

.brand-area .seal-stamp {
  --size: 52px;
  margin: 0 auto 16px;
}

.brand-title {
  font-size: 32px;
  font-weight: 700;
  color: var(--ink-deepest);
  letter-spacing: 10px;
  margin-bottom: 8px;
  font-family: var(--font-display);
}

.brand-subtitle {
  font-size: 14px;
  color: var(--ink-light);
  letter-spacing: 4px;
  font-family: var(--font-display);
}

/* ═══ 加载动画 ═══ */
.loading-area {
  text-align: center;
  padding: 20px 0;
}

.ink-loader {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 16px;
}

.ink-loader span {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--antique-gold);
  animation: inkDot 1.4s ease-in-out infinite;
}

.ink-loader span:nth-child(2) { animation-delay: 0.2s; }
.ink-loader span:nth-child(3) { animation-delay: 0.4s; }

@keyframes inkDot {
  0%, 80%, 100% { transform: scale(0.6); opacity: 0.3; }
  40% { transform: scale(1); opacity: 1; }
}

.loading-area p {
  color: var(--ink-faint);
  font-size: 14px;
  letter-spacing: 3px;
}

/* ═══ 开始区 ═══ */
.start-area {
  text-align: center;
  padding: 10px 0;
}

.greeting {
  font-size: 18px;
  color: var(--ink-heavy);
  margin-bottom: 6px;
  font-family: var(--font-display);
  letter-spacing: 3px;
}

.hint {
  font-size: 14px;
  color: var(--ink-light);
  margin-bottom: 32px;
  letter-spacing: 2px;
}

.start-btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 14px 44px;
  font-size: 17px;
  font-family: var(--font-display);
  letter-spacing: 4px;
  color: var(--xuan-paper-white);
  background: linear-gradient(135deg, var(--seal-red) 0%, var(--seal-red-dark) 100%);
  border: none;
  border-radius: var(--radius-sm);
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(196, 60, 60, 0.3);
  transition: all var(--transition-smooth);
  position: relative;
  overflow: hidden;
}

.start-btn::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, transparent 0%, rgba(255,255,255,0.1) 50%, transparent 100%);
  transform: translateX(-100%);
  transition: transform 0.6s ease;
}

.start-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 24px rgba(196, 60, 60, 0.4);
}

.start-btn:hover::after {
  transform: translateX(100%);
}

.start-btn:active {
  transform: translateY(0);
}

/* ═══ 答题区 ═══ */
.answer-area {
  padding: 4px 0;
}

.poem-card {
  text-align: center;
  margin-bottom: 28px;
  position: relative;
}

.poem-label {
  font-size: 14px;
  color: var(--ink-light);
  letter-spacing: 3px;
  margin-bottom: 16px;
}

.poem-line {
  font-size: 28px;
  font-weight: 600;
  color: var(--ink-deepest);
  font-family: var(--font-display);
  letter-spacing: 6px;
  line-height: 1.6;
  padding: 20px 24px;
  background: linear-gradient(135deg,
    rgba(255,255,255,0.6) 0%,
    rgba(250,247,242,0.5) 100%
  );
  border-radius: var(--radius-sm);
  border-left: 3px solid var(--seal-red);
  position: relative;
}

.poem-brush-stroke {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  width: 60%;
  height: 2px;
  background: linear-gradient(
    to right,
    transparent,
    var(--antique-gold),
    transparent
  );
  opacity: 0.4;
}

/* ═══ 输入区 ═══ */
.answer-input-group {
  display: flex;
  gap: 10px;
  margin-bottom: 8px;
}

.answer-input {
  flex: 1;
  padding: 12px 16px;
  font-size: 17px;
  font-family: var(--font-display);
  letter-spacing: 3px;
  color: var(--ink-heavy);
  background: rgba(255,255,255,0.8);
  border: 1px solid var(--border-medium);
  border-radius: var(--radius-sm);
  outline: none;
  transition: all var(--transition-smooth);
}

.answer-input::placeholder {
  color: var(--ink-faint);
  letter-spacing: 2px;
}

.answer-input:focus {
  border-color: var(--seal-red);
  box-shadow: 0 2px 12px var(--seal-red-glow);
  background: white;
}

.submit-btn {
  padding: 12px 24px;
  font-size: 16px;
  font-family: var(--font-display);
  letter-spacing: 3px;
  color: var(--xuan-paper-white);
  background: linear-gradient(135deg, var(--seal-red) 0%, var(--seal-red-dark) 100%);
  border: none;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: all var(--transition-smooth);
  white-space: nowrap;
  min-width: 80px;
}

.submit-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 16px rgba(196, 60, 60, 0.3);
}

.submit-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.btn-dots i {
  animation: dotPulse 1.2s ease-in-out infinite;
  font-style: normal;
}

.btn-dots i:nth-child(2) { animation-delay: 0.2s; }
.btn-dots i:nth-child(3) { animation-delay: 0.4s; }

@keyframes dotPulse {
  0%, 100% { opacity: 0.2; }
  50% { opacity: 1; }
}

/* ═══ 反馈信息 ═══ */
.feedback {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-radius: var(--radius-sm);
  font-size: 14px;
  font-family: var(--font-display);
  letter-spacing: 2px;
  margin-top: 16px;
}

.feedback.success {
  background: var(--bamboo-green-pale);
  color: var(--bamboo-green);
  border-left: 3px solid var(--bamboo-green);
}

.feedback.error {
  background: var(--seal-red-pale);
  color: var(--seal-red-dark);
  border-left: 3px solid var(--seal-red);
}

.feedback-icon {
  font-size: 16px;
  font-weight: 700;
}

/* ═══ 过渡动画 ═══ */
.fade-slide-enter-active {
  transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}

.fade-slide-leave-active {
  transition: all 0.2s ease-in;
}

.fade-slide-enter-from {
  opacity: 0;
  transform: translateY(-8px);
}

.fade-slide-leave-to {
  opacity: 0;
}

/* ═══ 响应式 ═══ */
@media (max-width: 768px) {
  .challenge-card {
    padding: 36px 24px 28px;
  }

  .brand-title {
    font-size: 26px;
    letter-spacing: 8px;
  }

  .poem-line {
    font-size: 24px;
    letter-spacing: 4px;
    padding: 16px 18px;
  }

  .answer-input-group {
    flex-direction: column;
  }

  .submit-btn {
    padding: 14px;
    width: 100%;
  }
}

@media (max-width: 480px) {
  .challenge-card {
    padding: 28px 18px 22px;
  }

  .brand-title {
    font-size: 22px;
    letter-spacing: 6px;
  }

  .poem-line {
    font-size: 20px;
    letter-spacing: 3px;
  }

  .start-btn {
    padding: 12px 32px;
    font-size: 15px;
  }
}
</style>
