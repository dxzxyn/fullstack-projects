<template>
  <div class="kb-detail-container">
    <div class="page-header">
      <el-page-header @back="goBack" title="知识库详情" />
    </div>

    <el-card v-if="knowledgeBase">
      <template #header>
        <div class="kb-header">
          <h2>{{ knowledgeBase.name }}</h2>
          <el-button type="primary" @click="showUploadDialog = true">
            <el-icon><Upload /></el-icon>
            上传文档
          </el-button>
        </div>
      </template>

      <el-descriptions :column="3" border>
        <el-descriptions-item label="描述">{{ knowledgeBase.description || '暂无描述' }}</el-descriptions-item>
        <el-descriptions-item label="文档数">{{ knowledgeBase.document_count }}</el-descriptions-item>
        <el-descriptions-item label="创建时间">{{ formatDateTime(knowledgeBase.created_at) }}</el-descriptions-item>
      </el-descriptions>

      <h3 style="margin-top: 20px">文档列表</h3>
      <el-table :data="documents" style="margin-top: 10px">
        <el-table-column prop="filename" label="文件名" />
        <el-table-column prop="status" label="状态" width="120">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">{{ getStatusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="上传时间" width="180">
          <template #default="{ row }">
            {{ formatDateTime(row.created_at) }}
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-empty v-else description="知识库不存在" />

    <!-- 上传对话框 -->
    <el-dialog v-model="showUploadDialog" title="上传文档" width="500px">
      <el-upload drag action="#" :auto-upload="false">
        <el-icon class="el-icon--upload"><upload-filled /></el-icon>
        <div class="el-upload__text">将文件拖到此处，或<em>点击上传</em></div>
      </el-upload>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { formatDateTime } from '@/utils/format'

const route = useRoute()
const router = useRouter()

const knowledgeBase = ref<any>(null)
const documents = ref([])
const showUploadDialog = ref(false)

const fetchData = async () => {
  const id = route.params.id as string
  // TODO: 调用API获取知识库详情
  knowledgeBase.value = {
    id,
    name: '示例知识库',
    description: '这是一个示例知识库',
    document_count: 0,
    created_at: new Date().toISOString()
  }
}

const getStatusType = (status: string) => {
  const map: Record<string, string> = {
    pending: 'info',
    processing: 'warning',
    completed: 'success',
    failed: 'danger'
  }
  return map[status] || 'info'
}

const getStatusText = (status: string) => {
  const map: Record<string, string> = {
    pending: '待处理',
    processing: '处理中',
    completed: '已完成',
    failed: '失败'
  }
  return map[status] || status
}

const goBack = () => {
  router.push('/knowledge-bases')
}

onMounted(fetchData)
</script>

<style lang="scss" scoped>
.kb-detail-container {
  .page-header {
    margin-bottom: 20px;
  }

  .kb-header {
    display: flex;
    justify-content: space-between;
    align-items: center;

    h2 {
      margin: 0;
    }
  }
}
</style>
