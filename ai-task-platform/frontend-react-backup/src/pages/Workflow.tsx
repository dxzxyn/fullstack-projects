import React, { useEffect, useState } from 'react'
import { 
  Play, Pause, RotateCcw, CheckCircle, XCircle, Clock, 
  GitBranch, Layers, Settings, Eye, ChevronRight, Loader2,
  Code, Shield, Package, TestTube, Rocket, Bell, Users
} from 'lucide-react'
import { api } from '../lib/api'
import toast from 'react-hot-toast'

// 工作流节点类型
interface WorkflowNode {
  id: string
  name: string
  type: string
  config: Record<string, any>
  dependencies: string[]
}

// 工作流定义
interface WorkflowDefinition {
  id: string
  name: string
  description: string
  nodes: WorkflowNode[]
  globalConfig: {
    timeout: number
    maxRetries: number
    notifyOnFailure: boolean
    notifyOnSuccess: boolean
  }
  createdAt: string
  _count?: { instances: number }
}

// 工作流实例
interface WorkflowInstance {
  id: string
  workflowId: string
  projectId: string
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
  context: Record<string, any>
  nodeStates: Record<string, NodeState>
  logs: WorkflowLog[]
  startTime?: string
  endTime?: string
  createdAt: string
  workflow?: { name: string }
}

interface NodeState {
  nodeId: string
  status: string
  startTime?: string
  endTime?: string
  attempts: number
  output?: any
  error?: string
  logs: string[]
}

interface WorkflowLog {
  timestamp: string
  level: 'info' | 'warn' | 'error' | 'debug'
  message: string
  nodeId?: string
}

// 节点类型配置
const nodeTypeConfig: Record<string, { icon: any; color: string; label: string }> = {
  code_generation: { icon: Code, color: 'blue', label: '代码生成' },
  code_review: { icon: Shield, color: 'purple', label: '代码审查' },
  build: { icon: Package, color: 'orange', label: '构建' },
  test: { icon: TestTube, color: 'green', label: '测试' },
  deploy: { icon: Rocket, color: 'red', label: '部署' },
  approval: { icon: Users, color: 'yellow', label: '审批' },
  notification: { icon: Bell, color: 'gray', label: '通知' }
}

const Workflow = () => {
  const [definitions, setDefinitions] = useState<WorkflowDefinition[]>([])
  const [instances, setInstances] = useState<WorkflowInstance[]>([])
  const [templates, setTemplates] = useState<any[]>([])
  const [selectedWorkflow, setSelectedWorkflow] = useState<WorkflowDefinition | null>(null)
  const [selectedInstance, setSelectedInstance] = useState<WorkflowInstance | null>(null)
  const [activeTab, setActiveTab] = useState<'definitions' | 'instances' | 'templates'>('definitions')
  const [isLoading, setIsLoading] = useState(true)
  const [isExecuting, setIsExecuting] = useState(false)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setIsLoading(true)
      
      // 获取工作流定义
      const defsRes = await api.get('/workflows/definitions')
      setDefinitions(defsRes.data.data || [])
      
      // 获取工作流实例
      const instRes = await api.get('/workflows/instances')
      setInstances(instRes.data.data || [])
      
      // 获取模板
      const tmplRes = await api.get('/workflows/templates')
      setTemplates(tmplRes.data.data || [])
    } catch (error) {
      console.error('获取数据失败:', error)
      toast.error('获取数据失败')
    } finally {
      setIsLoading(false)
    }
  }

  // 从模板创建工作流
  const createFromTemplate = async (template: any) => {
    try {
      const response = await api.post('/workflows/definitions', {
        name: template.name,
        description: template.description,
        nodes: template.nodes,
        globalConfig: {
          timeout: 3600,
          maxRetries: 3,
          notifyOnFailure: true,
          notifyOnSuccess: true
        }
      })
      
      toast.success('工作流创建成功')
      fetchData()
      setActiveTab('definitions')
    } catch (error) {
      console.error('创建工作流失败:', error)
      toast.error('创建工作流失败')
    }
  }

  // 执行工作流
  const executeWorkflow = async (workflowId: string) => {
    setIsExecuting(true)
    const toastId = toast.loading('🚀 正在启动工作流...')
    
    try {
      const response = await api.post('/workflows/execute', {
        workflowId,
        projectId: 'default-project',
        context: {
          triggeredBy: 'user',
          timestamp: new Date().toISOString()
        }
      })
      
      const { instanceId } = response.data.data
      
      toast.success('工作流已启动', { id: toastId })
      
      // 刷新实例列表
      fetchData()
      
      // 自动切换到实例详情
      setActiveTab('instances')
      
      // 轮询实例状态
      pollInstanceStatus(instanceId)
    } catch (error) {
      console.error('执行工作流失败:', error)
      toast.error('执行工作流失败', { id: toastId })
    } finally {
      setIsExecuting(false)
    }
  }

  // 轮询实例状态
  const pollInstanceStatus = async (instanceId: string) => {
    const poll = async () => {
      try {
        const response = await api.get(`/workflows/instances/${instanceId}`)
        const instance = response.data.data
        
        setSelectedInstance(instance)
        
        // 如果还在运行，继续轮询
        if (instance.status === 'RUNNING' || instance.status === 'PENDING') {
          setTimeout(poll, 2000)
        }
      } catch (error) {
        console.error('获取实例状态失败:', error)
      }
    }
    
    poll()
  }

  // 获取状态图标
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <CheckCircle className="w-5 h-5 text-green-500" />
      case 'FAILED':
        return <XCircle className="w-5 h-5 text-red-500" />
      case 'RUNNING':
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
      case 'CANCELLED':
        return <Pause className="w-5 h-5 text-gray-500" />
      default:
        return <Clock className="w-5 h-5 text-yellow-500" />
    }
  }

  // 获取状态文本
  const getStatusText = (status: string) => {
    const map: Record<string, string> = {
      'PENDING': '等待中',
      'RUNNING': '运行中',
      'COMPLETED': '已完成',
      'FAILED': '失败',
      'CANCELLED': '已取消'
    }
    return map[status] || status
  }

  // 渲染DAG图
  const renderDAG = (nodes: WorkflowNode[], nodeStates: Record<string, NodeState> = {}) => {
    return (
      <div className="space-y-4">
        {nodes.map((node, index) => {
          const state = nodeStates[node.id]
          const config = nodeTypeConfig[node.type] || { icon: Settings, color: 'gray', label: node.type }
          const Icon = config.icon
          
          return (
            <div key={node.id} className="flex items-center gap-4">
              {/* 连接线 */}
              {index > 0 && (
                <div className="absolute left-6 -top-4 w-0.5 h-4 bg-gray-300" />
              )}
              
              {/* 节点卡片 */}
              <div className={`
                flex-1 flex items-center gap-4 p-4 rounded-lg border-2
                ${state?.status === 'COMPLETED' ? 'border-green-500 bg-green-50' : ''}
                ${state?.status === 'FAILED' ? 'border-red-500 bg-red-50' : ''}
                ${state?.status === 'RUNNING' ? 'border-blue-500 bg-blue-50' : ''}
                ${!state ? 'border-gray-200 bg-white' : ''}
              `}>
                {/* 图标 */}
                <div className={`
                  p-3 rounded-lg
                  ${config.color === 'blue' ? 'bg-blue-100 text-blue-600' : ''}
                  ${config.color === 'purple' ? 'bg-purple-100 text-purple-600' : ''}
                  ${config.color === 'orange' ? 'bg-orange-100 text-orange-600' : ''}
                  ${config.color === 'green' ? 'bg-green-100 text-green-600' : ''}
                  ${config.color === 'red' ? 'bg-red-100 text-red-600' : ''}
                  ${config.color === 'yellow' ? 'bg-yellow-100 text-yellow-600' : ''}
                  ${config.color === 'gray' ? 'bg-gray-100 text-gray-600' : ''}
                `}>
                  <Icon className="w-5 h-5" />
                </div>
                
                {/* 信息 */}
                <div className="flex-1">
                  <h4 className="font-medium text-gray-900">{node.name}</h4>
                  <p className="text-sm text-gray-500">{config.label}</p>
                  {state?.attempts > 1 && (
                    <p className="text-xs text-orange-600">重试 {state.attempts} 次</p>
                  )}
                </div>
                
                {/* 状态 */}
                <div className="flex items-center gap-2">
                  {getStatusIcon(state?.status || 'PENDING')}
                  <span className="text-sm text-gray-600">
                    {getStatusText(state?.status || 'PENDING')}
                  </span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">工作流引擎</h1>
          <p className="text-gray-600 mt-1">企业级 CI/CD 自动化工作流编排</p>
        </div>
        <button
          onClick={() => setActiveTab('templates')}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Layers className="w-4 h-4" />
          从模板创建
        </button>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <GitBranch className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{definitions.length}</p>
              <p className="text-sm text-gray-500">工作流定义</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {instances.filter(i => i.status === 'COMPLETED').length}
              </p>
              <p className="text-sm text-gray-500">成功执行</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-lg">
              <XCircle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {instances.filter(i => i.status === 'FAILED').length}
              </p>
              <p className="text-sm text-gray-500">失败</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {instances.filter(i => i.status === 'RUNNING').length}
              </p>
              <p className="text-sm text-gray-500">运行中</p>
            </div>
          </div>
        </div>
      </div>

      {/* 标签切换 */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setActiveTab('definitions')}
            className={`flex-1 py-4 px-6 text-center font-medium transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'definitions'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <GitBranch className="w-5 h-5" />
            工作流定义
          </button>
          <button
            onClick={() => setActiveTab('instances')}
            className={`flex-1 py-4 px-6 text-center font-medium transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'instances'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <Layers className="w-5 h-5" />
            执行实例
          </button>
          <button
            onClick={() => setActiveTab('templates')}
            className={`flex-1 py-4 px-6 text-center font-medium transition-colors flex items-center justify-center gap-2 ${
              activeTab === 'templates'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <Settings className="w-5 h-5" />
            模板库
          </button>
        </div>

        <div className="p-6">
          {/* 工作流定义列表 */}
          {activeTab === 'definitions' && (
            <div className="space-y-4">
              {definitions.length === 0 ? (
                <div className="text-center py-12">
                  <GitBranch className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500 mb-4">暂无工作流定义</p>
                  <button
                    onClick={() => setActiveTab('templates')}
                    className="text-blue-600 hover:underline"
                  >
                    从模板创建工作流
                  </button>
                </div>
              ) : (
                definitions.map((workflow) => (
                  <div
                    key={workflow.id}
                    className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200 hover:border-blue-300 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-blue-100 rounded-lg">
                        <GitBranch className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">{workflow.name}</h3>
                        <p className="text-sm text-gray-500">{workflow.description}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          {workflow.nodes.length} 个节点 · {workflow._count?.instances || 0} 次执行
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setSelectedWorkflow(workflow)}
                        className="flex items-center gap-1 px-3 py-1.5 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors"
                      >
                        <Eye className="w-4 h-4" />
                        查看
                      </button>
                      <button
                        onClick={() => executeWorkflow(workflow.id)}
                        disabled={isExecuting}
                        className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                      >
                        <Play className="w-4 h-4" />
                        执行
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 执行实例列表 */}
          {activeTab === 'instances' && (
            <div className="space-y-4">
              {instances.length === 0 ? (
                <div className="text-center py-12">
                  <Layers className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">暂无执行实例</p>
                </div>
              ) : (
                instances.map((instance) => (
                  <div
                    key={instance.id}
                    onClick={() => setSelectedInstance(instance)}
                    className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200 hover:border-blue-300 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      {getStatusIcon(instance.status)}
                      <div>
                        <h3 className="font-semibold text-gray-900">
                          {instance.workflow?.name || '未知工作流'}
                        </h3>
                        <p className="text-sm text-gray-500">
                          实例 ID: {instance.id.slice(0, 8)}...
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          {new Date(instance.createdAt).toLocaleString('zh-CN')}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-gray-400" />
                  </div>
                ))
              )}
            </div>
          )}

          {/* 模板库 */}
          {activeTab === 'templates' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {templates.map((template) => (
                <div
                  key={template.id}
                  className="bg-gray-50 rounded-lg p-6 border border-gray-200 hover:border-blue-300 transition-colors"
                >
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-3 bg-blue-100 rounded-lg">
                      <Layers className="w-5 h-5 text-blue-600" />
                    </div>
                    <h3 className="font-semibold text-gray-900">{template.name}</h3>
                  </div>
                  <p className="text-sm text-gray-600 mb-4">{template.description}</p>
                  <div className="space-y-2 mb-4">
                    {template.nodes.slice(0, 4).map((node: any, idx: number) => (
                      <div key={idx} className="flex items-center gap-2 text-sm text-gray-500">
                        <div className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
                        {node.name}
                      </div>
                    ))}
                    {template.nodes.length > 4 && (
                      <p className="text-sm text-gray-400">
                        还有 {template.nodes.length - 4} 个节点...
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => createFromTemplate(template)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    <Play className="w-4 h-4" />
                    使用此模板
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 工作流详情弹窗 */}
      {selectedWorkflow && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[80vh] overflow-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">{selectedWorkflow.name}</h2>
                <button
                  onClick={() => setSelectedWorkflow(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>
              <p className="text-gray-600 mt-2">{selectedWorkflow.description}</p>
            </div>
            <div className="p-6">
              <h3 className="font-semibold text-gray-900 mb-4">工作流节点</h3>
              {renderDAG(selectedWorkflow.nodes)}
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => setSelectedWorkflow(null)}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                关闭
              </button>
              <button
                onClick={() => {
                  executeWorkflow(selectedWorkflow.id)
                  setSelectedWorkflow(null)
                }}
                disabled={isExecuting}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                <Play className="w-4 h-4" />
                执行工作流
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 实例详情弹窗 */}
      {selectedInstance && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[80vh] overflow-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {getStatusIcon(selectedInstance.status)}
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      {selectedInstance.workflow?.name || '工作流实例'}
                    </h2>
                    <p className="text-sm text-gray-500">
                      状态: {getStatusText(selectedInstance.status)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedInstance(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>
            </div>
            <div className="p-6 space-y-6">
              {/* DAG 图 */}
              <div>
                <h3 className="font-semibold text-gray-900 mb-4">执行进度</h3>
                {renderDAG(
                  definitions.find(d => d.id === selectedInstance.workflowId)?.nodes || [],
                  selectedInstance.nodeStates
                )}
              </div>
              
              {/* 日志 */}
              <div>
                <h3 className="font-semibold text-gray-900 mb-4">执行日志</h3>
                <div className="bg-gray-900 rounded-lg p-4 font-mono text-sm text-gray-300 max-h-64 overflow-auto">
                  {selectedInstance.logs?.length > 0 ? (
                    selectedInstance.logs.map((log, idx) => (
                      <div key={idx} className="mb-1">
                        <span className="text-gray-500">[{new Date(log.timestamp).toLocaleTimeString('zh-CN')}]</span>
                        {' '}
                        <span className={`
                          ${log.level === 'error' ? 'text-red-400' : ''}
                          ${log.level === 'warn' ? 'text-yellow-400' : ''}
                          ${log.level === 'info' ? 'text-green-400' : ''}
                        `}>
                          {log.message}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500">暂无日志</p>
                  )}
                </div>
              </div>

              {/* 部署链接 */}
              {selectedInstance.status === 'COMPLETED' && selectedInstance.context?.deployUrl && (
                <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                  <h3 className="font-semibold text-green-900 mb-2">🎉 部署成功！</h3>
                  <p className="text-sm text-green-700 mb-2">您的项目已成功部署，可以通过以下链接访问：</p>
                  <a 
                    href={selectedInstance.context.deployUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <Rocket className="w-4 h-4" />
                    访问部署的网站
                  </a>
                  <p className="mt-2 text-xs text-green-600">{selectedInstance.context.deployUrl}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Workflow
