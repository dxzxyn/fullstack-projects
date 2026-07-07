<template>
  <div class="history-container">
    <div class="page-header">
      <h2 class="page-title">历史记录</h2>
    </div>

    <el-card>
      <el-timeline>
        <el-timeline-item
          v-for="session in sessions"
          :key="session.id"
          :timestamp="formatDateTime(session.created_at)"
          placement="top"
        >
          <el-card class="session-card">
            <div class="session-header">
              <h4>{{ session.title || '未命名会话' }}</h4>
              <el-button type="primary" link @click="continueChat(session)">
                继续对话
              </el-button>
            </div>
            <p class="session-info">
              消息数: {{ session.message_count }} | 
              模型: {{ session.model_name }}
            </p>
          </el-card>
        </el-timeline-item>
      </el-timeline>

      <el-empty v-if="sessions.length === 0" description="暂无历史记录" />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { formatDateTime } from '@/utils/format'
import { useChatStore } from '@/stores/chat'

const router = useRouter()
const chatStore = useChatStore()

const sessions = ref([])

const fetchData = async () => {
  // TODO: 调用API获取历史记录
  sessions.value = []
}

const continueChat = (session: any) => {
  chatStore.setCurrentSession(session)
  router.push('/chat')
}

onMounted(fetchData)
</script>

<style lang="scss" scoped>
.history-container {
  .page-header {
    margin-bottom: 20px;

    .page-title {
      margin: 0;
      font-size: 20px;
      font-weight: 600;
    }
  }

  .session-card {
    .session-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;

      h4 {
        margin: 0;
      }
    }

    .session-info {
      margin: 0;
      color: #909399;
      font-size: 14px;
    }
  }
}
</style>
