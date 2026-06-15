// src/router/index.js — 懒加载路由
import { createRouter, createWebHistory } from 'vue-router'

const routes = [
    {
        path: '/',
        redirect: () => {
            const userStr = localStorage.getItem('user')
            const lastDate = localStorage.getItem('lastLoginDate')
            const today = new Date().toDateString()
            const isLoggedToday = userStr && lastDate === today
            return isLoggedToday ? '/dashboard' : '/poem-challenge'
        }
    },
    {
        path: '/poem-challenge',
        component: () => import('../views/PoemChallenge.vue')
    },
    {
        path: '/login',
        component: () => import('../views/Login.vue')
    },
    {
        path: '/register',
        component: () => import('../views/Register.vue')
    },
    {
        path: '/dashboard',
        component: () => import('../views/Dashboard.vue')
    },
    {
        path: '/edit',
        component: () => import('../views/Edit.vue'),
        meta: { keepAlive: false }
    },
    {
        path: '/my-uploads',
        component: () => import('../views/MyUploads.vue')
    },
    {
        path: '/admin',
        component: () => import('../views/AdminPanel.vue')
    }
]

const router = createRouter({
    history: createWebHistory(),
    routes
})

router.beforeEach((to, from, next) => {
    const hasPassed = sessionStorage.getItem('poemChallengePassed') === 'true'
    const userStr = localStorage.getItem('user')
    const lastDate = localStorage.getItem('lastLoginDate')
    const today = new Date().toDateString()
    const isLoggedToday = userStr && lastDate === today

    // 1. 用户今日已登录 → 放行所有页面
    if (isLoggedToday) {
        next()
        return
    }

    // 2. 目标是诗词挑战 → 放行
    if (to.path === '/poem-challenge') {
        next()
        return
    }

    // 3. 目标是登录/注册 → 需通过挑战
    if (to.path === '/login' || to.path === '/register') {
        if (!hasPassed) {
            next('/poem-challenge')
        } else {
            next()
        }
        return
    }

    // 4. 其他页面 → 需通过挑战 + 今日登录
    if (!hasPassed || !isLoggedToday) {
        next('/poem-challenge')
        return
    }

    next()
})

export default router
