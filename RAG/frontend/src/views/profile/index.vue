<template>
  <div class="profile-container">
    <div class="page-header">
      <h2 class="page-title">个人中心</h2>
    </div>

    <el-row :gutter="20">
      <el-col :span="8">
        <el-card>
          <div class="profile-avatar">
            <el-avatar :size="100" :src="userStore.userInfo?.avatar_url">
              {{ userStore.username?.charAt(0).toUpperCase() }}
            </el-avatar>
            <h3>{{ userStore.username }}</h3>
            <p>{{ userStore.userInfo?.email }}</p>
          </div>
        </el-card>
      </el-col>

      <el-col :span="16">
        <el-card>
          <template #header>
            <span>基本信息</span>
          </template>
          <el-form label-width="100px">
            <el-form-item label="用户名">
              <el-input v-model="form.username" disabled />
            </el-form-item>
            <el-form-item label="邮箱">
              <el-input v-model="form.email" />
            </el-form-item>
            <el-form-item label="姓名">
              <el-input v-model="form.full_name" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="saveProfile">保存</el-button>
            </el-form-item>
          </el-form>
        </el-card>

        <el-card style="margin-top: 20px">
          <template #header>
            <span>修改密码</span>
          </template>
          <el-form label-width="100px">
            <el-form-item label="原密码">
              <el-input v-model="passwordForm.old_password" type="password" show-password />
            </el-form-item>
            <el-form-item label="新密码">
              <el-input v-model="passwordForm.new_password" type="password" show-password />
            </el-form-item>
            <el-form-item label="确认密码">
              <el-input v-model="passwordForm.confirm_password" type="password" show-password />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="changePassword">修改密码</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()

const form = ref({
  username: '',
  email: '',
  full_name: ''
})

const passwordForm = ref({
  old_password: '',
  new_password: '',
  confirm_password: ''
})

onMounted(() => {
  if (userStore.userInfo) {
    form.value.username = userStore.userInfo.username
    form.value.email = userStore.userInfo.email || ''
    form.value.full_name = userStore.userInfo.full_name || ''
  }
})

const saveProfile = () => {
  // TODO: 调用API保存
  ElMessage.success('保存成功')
}

const changePassword = () => {
  if (passwordForm.value.new_password !== passwordForm.value.confirm_password) {
    ElMessage.error('两次输入的密码不一致')
    return
  }
  // TODO: 调用API修改密码
  ElMessage.success('密码修改成功')
  passwordForm.value = { old_password: '', new_password: '', confirm_password: '' }
}
</script>

<style lang="scss" scoped>
.profile-container {
  .page-header {
    margin-bottom: 20px;

    .page-title {
      margin: 0;
      font-size: 20px;
      font-weight: 600;
    }
  }

  .profile-avatar {
    text-align: center;
    padding: 20px;

    h3 {
      margin: 16px 0 8px;
    }

    p {
      color: #909399;
      margin: 0;
    }
  }
}
</style>
