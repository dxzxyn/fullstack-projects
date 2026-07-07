<template>
  <div class="knowledge-base-container">
    <div class="page-header">
      <h2 class="page-title">知识库管理</h2>
      <el-button type="primary" @click="showCreateDialog = true">
        <el-icon><Plus /></el-icon>
        新建知识库
      </el-button>
    </div>

    <el-card class="table-card">
      <el-table :data="knowledgeBases" v-loading="loading" style="width: 100%">
        <el-table-column prop="name" label="名称" min-width="200">
          <template #default="{ row }">
            <div class="kb-name">
              <el-icon><Collection /></el-icon>
              <span>{{ row.name }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="描述" min-width="300" show-overflow-tooltip />
        <el-table-column prop="document_count" label="文档数" width="100" align="center" />
        <el-table-column prop="created_at" label="创建时间" width="180">
          <template #default="{ row }">
            {{ formatDateTime(row.created_at) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="viewDetail(row)">
              查看
            </el-button>
            <el-button type="primary" link @click="editKb(row)">
              编辑
            </el-button>
            <el-button type="danger" link @click="deleteKb(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-container">
        <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :total="total"
          layout="total, sizes, prev, pager, next"
          :page-sizes="[10, 20, 50, 100]"
        />
      </div>
    </el-card>

    <!-- 创建知识库对话框 -->
    <el-dialog v-model="showCreateDialog" title="新建知识库" width="500px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="名称">
          <el-input v-model="form.name" placeholder="请输入知识库名称" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" rows="3" placeholder="请输入描述" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreateDialog = false">取消</el-button>
        <el-button type="primary" @click="createKb">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { formatDateTime } from '@/utils/format'
import { getKnowledgeBases, createKnowledgeBase, deleteKnowledgeBase } from '@/api/knowledgeBase'

const router = useRouter()

const loading = ref(false)
const knowledgeBases = ref([])
const currentPage = ref(1)
const pageSize = ref(10)
const total = ref(0)
const showCreateDialog = ref(false)
const form = ref({
  name: '',
  description: ''
})

const fetchData = async () => {
  loading.value = true
  try {
    // 后端使用skip/limit分页
    const skip = (currentPage.value - 1) * pageSize.value
    const res = await getKnowledgeBases({
      skip: skip,
      limit: pageSize.value
    })
    // 后端返回数组，需要包装成PaginatedResponse格式
    knowledgeBases.value = Array.isArray(res) ? res : (res.items || [])
    total.value = Array.isArray(res) ? res.length : (res.total || 0)
  } catch (error) {
    console.error('获取知识库列表失败:', error)
    ElMessage.error('获取知识库列表失败')
  } finally {
    loading.value = false
  }
}

const createKb = async () => {
  if (!form.value.name) {
    ElMessage.warning('请输入知识库名称')
    return
  }
  try {
    await createKnowledgeBase({
      name: form.value.name,
      description: form.value.description
    })
    ElMessage.success('创建成功')
    showCreateDialog.value = false
    form.value = { name: '', description: '' }
    fetchData()
  } catch (error) {
    console.error('创建知识库失败:', error)
    ElMessage.error('创建知识库失败')
  }
}

const viewDetail = (row: any) => {
  router.push(`/knowledge-bases/${row.id}`)
}

const editKb = (row: any) => {
  // TODO: 编辑功能
}

const deleteKb = async (row: any) => {
  try {
    await ElMessageBox.confirm('确定要删除这个知识库吗？', '提示', {
      type: 'warning'
    })
    await deleteKnowledgeBase(row.id)
    ElMessage.success('删除成功')
    fetchData()
  } catch (error: any) {
    if (error !== 'cancel') {
      console.error('删除知识库失败:', error)
      ElMessage.error('删除知识库失败')
    }
  }
}

onMounted(fetchData)
</script>

<style lang="scss" scoped>
.knowledge-base-container {
  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;

    .page-title {
      margin: 0;
      font-size: 20px;
      font-weight: 600;
    }
  }

  .table-card {
    .kb-name {
      display: flex;
      align-items: center;
      gap: 8px;

      .el-icon {
        color: #409eff;
      }
    }

    .pagination-container {
      display: flex;
      justify-content: flex-end;
      margin-top: 20px;
    }
  }
}
</style>
