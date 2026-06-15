<template>
  <div class="ink-background"></div>
  <!-- 水墨粒子 -->
  <div
    v-for="particle in particles"
    :key="particle.id"
    class="ink-particle"
    :style="particle.style"
  ></div>
  <router-view v-slot="{ Component }">
    <transition name="page" mode="out-in">
      <component :is="Component" />
    </transition>
  </router-view>
</template>

<script setup>
import { ref } from 'vue'

// 生成水墨粒子 — 模拟宣纸上墨韵流动
const particles = ref([])

const colors = [
  'rgba(44,44,44,0.06)',
  'rgba(184,152,74,0.04)',
  'rgba(91,124,153,0.04)',
  'rgba(107,140,66,0.03)',
]

for (let i = 0; i < 8; i++) {
  const size = 80 + Math.random() * 200
  particles.value.push({
    id: i,
    style: {
      width: size + 'px',
      height: size + 'px',
      background: `radial-gradient(circle, ${colors[i % colors.length]} 0%, transparent 70%)`,
      top: Math.random() * 100 + '%',
      left: Math.random() * 100 + '%',
      '--start-x': (Math.random() - 0.5) * 40 + 'px',
      '--start-y': (Math.random() - 0.5) * 40 + 'px',
      '--end-x': (Math.random() - 0.5) * 200 + 'px',
      '--end-y': (Math.random() - 0.5) * 200 + 'px',
      '--duration': (18 + Math.random() * 24) + 's',
      '--delay': -(Math.random() * 20) + 's',
      '--peak-opacity': (0.02 + Math.random() * 0.04)
    }
  })
}
</script>

<style>
/* 全局样式 — 不使用 scoped，确保影响所有子组件 */
@import './assets/main.css';

/* ═══ 页面过渡动画 ═══ */
.page-enter-active,
.page-leave-active {
  transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}

.page-enter-from {
  opacity: 0;
  transform: translateY(16px);
  filter: blur(2px);
}

.page-leave-to {
  opacity: 0;
  transform: translateY(-12px);
  filter: blur(1px);
}

/* ═══ Element Plus 全局覆盖 ═══ */
.el-card {
  border-radius: var(--radius-md) !important;
  border: 1px solid var(--border-light) !important;
}

.el-message {
  border-radius: var(--radius-sm) !important;
  font-family: var(--font-body) !important;
}

.el-button {
  font-family: var(--font-body) !important;
  letter-spacing: 0.03em !important;
  border-radius: var(--radius-sm) !important;
  transition: all var(--transition-smooth) !important;
}

.el-button:hover {
  transform: translateY(-1px);
}

.el-button:active {
  transform: translateY(0);
}

.el-dialog {
  border-radius: var(--radius-lg) !important;
}

.el-pagination .el-pager li.is-active {
  background-color: var(--seal-red) !important;
}

.el-empty__description {
  font-family: var(--font-body) !important;
  color: var(--ink-light) !important;
}

.el-dropdown-menu {
  border-radius: var(--radius-sm) !important;
  border: 1px solid var(--border-light) !important;
  box-shadow: var(--shadow-elevated) !important;
}

.el-dropdown-menu__item:hover {
  background-color: var(--seal-red-pale) !important;
}
</style>
