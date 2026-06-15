<template>
  <el-dialog
    v-model="dialogVisible"
    title="个人设置"
    width="400px"
    :close-on-click-modal="false"
    class="settings-dialog"
  >
    <el-form :model="form" :rules="rules" ref="formRef" label-width="80px">
      <el-form-item label="用户名" prop="username">
        <el-input
          v-model="form.username"
          placeholder="请输入新用户名"
          maxlength="10"
        />
      </el-form-item>
      <el-form-item label="新密码" prop="password">
        <el-input
          v-model="form.password"
          type="password"
          placeholder="留空则不修改"
          show-password
        />
      </el-form-item>
      <el-form-item label="确认密码" prop="confirmPassword">
        <el-input
          v-model="form.confirmPassword"
          type="password"
          placeholder="请再次输入新密码"
          show-password
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <div class="dialog-footer">
        <button class="cancel-btn" @click="dialogVisible = false">取消</button>
        <button class="save-btn" :class="{ loading: submitLoading }" :disabled="submitLoading" @click="handleSubmit">
          <span v-if="submitLoading">保存中...</span>
          <span v-else>保存</span>
        </button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import axios from 'axios'

const props = defineProps({ visible: Boolean, user: Object })
const emit = defineEmits(['update:visible', 'updateSuccess'])

const formRef = ref(null)
const submitLoading = ref(false)
const form = ref({ username: '', password: '', confirmPassword: '' })

const validateUsername = async (rule, value, callback) => {
  if (!value?.trim()) { callback(); return }
  if (value.length > 10) { callback(new Error('用户名最长10个字符')); return }
  if (value === props.user.username) { callback(); return }
  try {
    const res = await axios.get('/api/check-username', { params: { username: value } })
    if (res.data.data.exists) callback(new Error('该用户名已被使用'))
    else callback()
  } catch (e) { callback(new Error('检查失败')) }
}

const validatePassword = (rule, value, callback) => {
  if (value && value.length < 6) callback(new Error('密码不少于6位'))
  else callback()
}

const validateConfirm = (rule, value, callback) => {
  if (form.value.password && value !== form.value.password) callback(new Error('两次密码不一致'))
  else callback()
}

const rules = {
  username: [{ validator: validateUsername, trigger: 'blur' }],
  password: [{ validator: validatePassword, trigger: 'blur' }],
  confirmPassword: [{ validator: validateConfirm, trigger: 'blur' }]
}

const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

watch(() => props.visible, (val) => {
  if (val) {
    form.value = { username: props.user?.username || '', password: '', confirmPassword: '' }
  }
})

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return

    const nameChanged = form.value.username && form.value.username !== props.user.username
    const passChanged = form.value.password?.trim()

    if (!nameChanged && !passChanged) {
      ElMessage.warning('至少修改一项')
      return
    }

    submitLoading.value = true
    try {
      const data = { userId: props.user.id }
      if (nameChanged) data.username = form.value.username
      if (passChanged) data.password = form.value.password

      const res = await axios.put('/api/user/profile', data)
      if (res.data.code === 200) {
        ElMessage.success('修改成功')
        dialogVisible.value = false
        emit('updateSuccess', {
          username: nameChanged ? form.value.username : props.user.username
        })
      }
    } catch (e) { ElMessage.error(e.response?.data?.message || '修改失败') }
    finally { submitLoading.value = false }
  })
}
</script>

<style scoped>
.dialog-footer {
  display: flex; justify-content: flex-end; gap: 10px;
}

.cancel-btn {
  padding: 8px 20px; font-size: 14px; font-family: var(--font-body);
  color: var(--ink-medium); background: transparent;
  border: 1px solid var(--border-medium); border-radius: var(--radius-sm);
  cursor: pointer; transition: all var(--transition-fast);
}
.cancel-btn:hover { border-color: var(--ink-faint); color: var(--ink-heavy); }

.save-btn {
  padding: 8px 24px; font-size: 14px; font-family: var(--font-body);
  color: white; background: linear-gradient(135deg, var(--seal-red), var(--seal-red-dark));
  border: none; border-radius: var(--radius-sm); cursor: pointer;
  transition: all var(--transition-smooth); letter-spacing: 2px;
}
.save-btn:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(196,60,60,0.3); }
.save-btn:disabled { opacity: 0.6; cursor: not-allowed; }
</style>
