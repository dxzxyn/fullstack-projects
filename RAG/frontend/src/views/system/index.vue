<template>
  <div class="system-container">
    <div class="page-header">
      <h2 class="page-title">系统设置</h2>
    </div>

    <el-row :gutter="20">
      <el-col :span="12">
        <el-card>
          <template #header>
            <span>基本信息</span>
          </template>
          <el-form label-width="120px">
            <el-form-item label="站点名称">
              <el-input v-model="settings.site_name" />
            </el-form-item>
            <el-form-item label="系统版本">
              <el-input v-model="settings.version" disabled />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="saveSettings">保存</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>

      <el-col :span="12">
        <el-card>
          <template #header>
            <span>LLM配置</span>
          </template>
          <el-form label-width="120px">
            <el-form-item label="默认模型">
              <el-select v-model="settings.default_model" style="width: 100%">
                <el-option label="GPT-4" value="gpt-4-turbo-preview" />
                <el-option label="GPT-3.5" value="gpt-3.5-turbo" />
              </el-select>
            </el-form-item>
            <el-form-item label="Temperature">
              <el-slider v-model="settings.temperature" :min="0" :max="2" :step="0.1" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="saveSettings">保存</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" style="margin-top: 20px">
      <el-col :span="24">
        <el-card>
          <template #header>
            <span>系统状态</span>
          </template>
          <el-descriptions :column="3" border>
            <el-descriptions-item label="运行状态">
              <el-tag type="success">正常</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="后端版本">1.0.0</el-descriptions-item>
            <el-descriptions-item label="前端版本">1.0.0</el-descriptions-item>
            <el-descriptions-item label="数据库">MySQL 8.0</el-descriptions-item>
            <el-descriptions-item label="向量库">ChromaDB</el-descriptions-item>
            <el-descriptions-item label="缓存">Redis</el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'

const settings = ref({
  site_name: '企业级RAG系统',
  version: '1.0.0',
  default_model: 'gpt-4-turbo-preview',
  temperature: 0.7
})

const saveSettings = () => {
  // TODO: 调用API保存设置
  ElMessage.success('保存成功')
}
</script>

<style lang="scss" scoped>
.system-container {
  .page-header {
    margin-bottom: 20px;

    .page-title {
      margin: 0;
      font-size: 20px;
      font-weight: 600;
    }
  }
}
</style>
