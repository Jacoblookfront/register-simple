// src/main.js
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'

// 按需引入图标（只引入实际使用的，显著减少打包体积）
import {
    Search, Plus, Star, ArrowDown, Loading, Check
} from '@element-plus/icons-vue'

import './assets/base.css'
import App from './App.vue'
import router from './router'

const app = createApp(App)

// 只注册实际使用的图标组件
const icons = { Search, Plus, Star, ArrowDown, Loading, Check }
for (const [key, component] of Object.entries(icons)) {
    app.component(key, component)
}

app.use(router)
app.use(ElementPlus)

app.config.errorHandler = (err, vm, info) => {
    console.error('全局错误:', err, info)
}

app.mount('#app')
