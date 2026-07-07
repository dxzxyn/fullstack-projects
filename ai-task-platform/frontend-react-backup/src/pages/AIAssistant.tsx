import React, { useState } from 'react'
import { Sparkles, Send, Loader2, CheckCircle, AlertCircle, Plus, Check, Clock, Code, Play, FileCode, Terminal } from 'lucide-react'
import { api } from '../lib/api'
import toast from 'react-hot-toast'

interface SubTask {
  id: string
  title: string
  description: string
  priority: string
  estimatedHours: number
  created?: boolean
}

interface GeneratedCode {
  id: string
  filename: string
  language: string
  code: string
  description: string
  testCode?: string
}

interface CodeExecutionResult {
  success: boolean
  output: string
  error?: string
  executionTime: number
  testResults?: {
    name: string
    passed: boolean
    output?: string
    error?: string
  }[]
}

const AIAssistant = () => {
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDescription, setTaskDescription] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isGeneratingCode, setIsGeneratingCode] = useState(false)
  const [subtasks, setSubtasks] = useState<SubTask[]>([])
  const [generatedCode, setGeneratedCode] = useState<GeneratedCode[]>([])
  const [executionResults, setExecutionResults] = useState<Record<string, CodeExecutionResult>>({})
  const [error, setError] = useState<string | null>(null)
  const [isOfflineMode, setIsOfflineMode] = useState(false)
  const [creatingTasks, setCreatingTasks] = useState<Set<string>>(new Set())
  const [activeTab, setActiveTab] = useState<'tasks' | 'code'>('tasks')
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [genProgress, setGenProgress] = useState<string>('')
  const pollIntervalRef = React.useRef<ReturnType<typeof setInterval> | null>(null)

  const handleBreakdown = async () => {
    if (!taskTitle.trim()) return
    
    setIsLoading(true)
    setError(null)
    setIsOfflineMode(false)
    
    try {
      const response = await api.post('/ai/breakdown', {
        title: taskTitle,
        description: taskDescription,
      }, { timeout: 120000 })
      const subtasksData = response.data.data || response.data
      setSubtasks(Array.isArray(subtasksData) ? subtasksData : [])
      
      // 自动生成代码
      await handleGenerateCode()
    } catch (err: any) {
      console.error('AI分解失败:', err)

      if (err.response?.status === 401) {
        setError('请先登录后再使用AI助手功能')
      } else {
        setError('AI服务暂时不可用，已切换到离线模式')
        setIsOfflineMode(true)
      }

      // 使用模拟数据 - 预估时间改为分钟级别（0.5-2小时）
      const mockData = [
        { id: '1', title: '需求分析', description: '分析功能需求和用户场景', priority: 'HIGH', estimatedHours: 0.5 },
        { id: '2', title: '技术调研', description: '调研技术方案和框架选型', priority: 'HIGH', estimatedHours: 1 },
        { id: '3', title: '架构设计', description: '设计系统架构和数据库模型', priority: 'MEDIUM', estimatedHours: 1.5 },
        { id: '4', title: '接口设计', description: '设计API接口和数据结构', priority: 'MEDIUM', estimatedHours: 0.5 },
        { id: '5', title: '编码实现', description: '编写核心业务代码', priority: 'HIGH', estimatedHours: 2 },
        { id: '6', title: '测试验证', description: '单元测试和集成测试', priority: 'MEDIUM', estimatedHours: 1 },
      ]

      if (taskTitle.toLowerCase().includes('前端') || taskTitle.toLowerCase().includes('页面')) {
        mockData[0].title = `${taskTitle} - UI设计`
        mockData[0].description = '设计页面布局和交互流程'
        mockData[1].title = `${taskTitle} - 组件开发`
        mockData[1].description = '开发React组件和样式'
      } else if (taskTitle.toLowerCase().includes('后端') || taskTitle.toLowerCase().includes('api')) {
        mockData[0].title = `${taskTitle} - 接口设计`
        mockData[0].description = '设计API接口和数据结构'
        mockData[1].title = `${taskTitle} - 业务逻辑开发`
        mockData[1].description = '实现核心业务逻辑'
      }

      setSubtasks(mockData)

      // 离线模式下也生成代码（使用 mock）
      await handleGenerateCode(true)
    } finally {
      setIsLoading(false)
    }
  }

  // 清理轮询
  React.useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current)
        pollIntervalRef.current = null
      }
    }
  }, [])

  // 生成代码 - 异步队列 + 前端轮询
  const handleGenerateCode = async (useMock = false) => {
    if (!taskTitle.trim()) return

    // 清理之前的轮询
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
      pollIntervalRef.current = null
    }

    setIsGeneratingCode(true)
    setGeneratedCode([])
    setGenProgress('')

    // 离线模式：直接返回 mock 代码
    if (useMock || isOfflineMode) {
      const mockCode = generateMockCode(taskTitle)
      setGeneratedCode(mockCode)
      if (mockCode.length > 0) {
        setSelectedFile(mockCode[0].id)
      }
      setIsGeneratingCode(false)
      return
    }

    try {
      // 1. 提交任务到队列
      const submitRes = await api.post('/code/generate', {
        taskTitle,
        taskDescription,
      })

      const { jobId } = submitRes.data.data
      setGenProgress('AI 代码生成任务已提交，等待执行...')

      // 2. 轮询任务状态（每 3 秒）
      let pollCount = 0
      const maxPolls = 200 // 最多 200 次 * 3秒 = 10 分钟

      pollIntervalRef.current = setInterval(async () => {
        pollCount++

        if (pollCount > maxPolls) {
          clearInterval(pollIntervalRef.current!)
          pollIntervalRef.current = null
          setIsGeneratingCode(false)
          setGenProgress('')
          setError('代码生成超时，请稍后刷新页面查看结果')
          return
        }

        try {
          const statusRes = await api.get(`/code/generate/status/${jobId}`)
          const { state, progress, result, failedReason } = statusRes.data.data

          setGenProgress(progress?.message || `任务状态: ${state}...`)

          if (state === 'completed') {
            clearInterval(pollIntervalRef.current!)
            pollIntervalRef.current = null
            setIsGeneratingCode(false)
            setGenProgress('')

            const files = result.files.map((f: any) => ({
              id: `${f.filename}-${Date.now()}`,
              filename: f.filename,
              language: f.language,
              code: f.code,
              description: f.description,
              testCode: f.testCode,
            }))

            setGeneratedCode(files)
            if (files.length > 0) {
              setSelectedFile(files[0].id)
            }
            toast.success(`✅ AI 代码生成完成！共 ${files.length} 个文件`)
          } else if (state === 'failed') {
            clearInterval(pollIntervalRef.current!)
            pollIntervalRef.current = null
            setIsGeneratingCode(false)
            setGenProgress('')
            throw new Error(failedReason || '代码生成失败')
          }
          // queued / active / waiting 继续轮询
        } catch (err: any) {
          clearInterval(pollIntervalRef.current!)
          pollIntervalRef.current = null
          setIsGeneratingCode(false)
          setGenProgress('')
          console.error('轮询失败:', err)
          setError('代码生成失败: ' + (err.message || '未知错误'))
        }
      }, 3000)
    } catch (err: any) {
      setIsGeneratingCode(false)
      setGenProgress('')
      console.error('代码生成提交失败:', err)
      setError('代码生成提交失败: ' + (err.message || '未知错误'))
    }
  }

  // 生成模拟代码
  const generateMockCode = (title: string): GeneratedCode[] => {
    const taskType = title.toLowerCase()
    
    if (taskType.includes('登录') || taskType.includes('认证') || taskType.includes('auth')) {
      return [
        {
          id: 'mock-1',
          filename: 'AuthService.ts',
          language: 'typescript',
          description: '用户认证服务',
          code: `export class AuthService {
  private users = new Map();

  async login(username: string, password: string) {
    const user = this.users.get(username);
    if (user?.password === password) {
      return { token: 'mock-jwt-token', user: { username } };
    }
    throw new Error('用户名或密码错误');
  }

  async register(username: string, password: string) {
    if (this.users.has(username)) {
      throw new Error('用户已存在');
    }
    this.users.set(username, { password });
    return { success: true };
  }
}`,
          testCode: `describe('AuthService', () => {
  test('should login successfully', async () => {
    const service = new AuthService();
    await service.register('test', 'pass');
    const result = await service.login('test', 'pass');
    expect(result.token).toBeDefined();
  });
});`
        }
      ]
    }
    
    if (taskType.includes('组件') || taskType.includes('页面') || taskType.includes('前端')) {
      return [
        {
          id: 'mock-1',
          filename: 'LoginForm.tsx',
          language: 'tsx',
          description: '登录表单组件',
          code: `import React, { useState } from 'react';

export const LoginForm: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log('登录:', { username, password });
  };

  return (
    React.createElement('form', { onSubmit: handleSubmit },
      React.createElement('input', {
        type: 'text',
        value: username,
        onChange: (e) => setUsername(e.target.value),
        placeholder: '用户名'
      }),
      React.createElement('input', {
        type: 'password',
        value: password,
        onChange: (e) => setPassword(e.target.value),
        placeholder: '密码'
      }),
      React.createElement('button', { type: 'submit' }, '登录')
    )
  );
};`,
          testCode: `import { render, fireEvent } from '@testing-library/react';

test('submits form', () => {
  const { getByText } = render(React.createElement(LoginForm));
  fireEvent.click(getByText('登录'));
});`
        }
      ]
    }
    
    // 默认代码
    return [
      {
        id: 'mock-1',
        filename: 'utils.ts',
        language: 'typescript',
        description: '工具函数',
        code: `export function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function debounce(fn: Function, delay: number) {
  let timeoutId: NodeJS.Timeout;
  return (...args: any[]) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}`,
        testCode: `test('formatDate works', () => {
  const date = new Date('2024-01-15');
  expect(formatDate(date)).toBe('2024-01-15');
});`
      }
    ]
  }

  // 执行代码
  const handleExecuteCode = async (codeFile: GeneratedCode) => {
    try {
      const response = await api.post('/code/execute', {
        code: codeFile.code,
        language: codeFile.language,
        testCode: codeFile.testCode,
      })
      
      setExecutionResults(prev => ({
        ...prev,
        [codeFile.id]: response.data.data
      }))
      
      if (response.data.data.success) {
        toast.success(`✅ ${codeFile.filename} 执行成功！`)
      } else {
        toast.error(`❌ ${codeFile.filename} 执行失败`)
      }
    } catch (err: any) {
      console.error('代码执行失败:', err)
      toast.error('代码执行失败')
    }
  }

  // 格式化时间显示 - 使用分钟为单位
  const formatTime = (hours: number) => {
    const minutes = Math.round(hours * 60)
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60)
      const mins = minutes % 60
      return mins > 0 ? `${hours}小时${mins}分钟` : `${hours}小时`
    }
    return `${minutes}分钟`
  }

  // 创建单个任务
  const handleCreateTask = async (subtask: SubTask) => {
    if (creatingTasks.has(subtask.id) || subtask.created) return
    
    setCreatingTasks(prev => new Set(prev).add(subtask.id))
    
    try {
      await api.post('/tasks', {
        title: subtask.title,
        description: subtask.description,
        priority: subtask.priority,
        status: 'TODO',
        estimatedHours: subtask.estimatedHours,
      })
      
      setSubtasks(prev => prev.map(t => 
        t.id === subtask.id ? { ...t, created: true } : t
      ))
      
      toast.success(`✅ 任务"${subtask.title}"创建成功！`)
    } catch (err: any) {
      console.error('创建任务失败:', err)
      
      if (err.response?.status === 401) {
        toast.error('请先登录后再创建任务')
      } else {
        toast.error('创建任务失败，请稍后重试')
      }
    } finally {
      setCreatingTasks(prev => {
        const newSet = new Set(prev)
        newSet.delete(subtask.id)
        return newSet
      })
    }
  }

  // 一键创建所有任务
  const handleCreateAllTasks = async () => {
    const uncreatedTasks = subtasks.filter(t => !t.created)
    
    for (const subtask of uncreatedTasks) {
      await handleCreateTask(subtask)
    }
    
    toast.success(`🎉 已创建 ${uncreatedTasks.length} 个任务！`)
  }

  const selectedCodeFile = generatedCode.find(f => f.id === selectedFile)

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2 flex items-center gap-2">
          <Sparkles className="w-8 h-8 text-purple-600" />
          AI智能助手
        </h1>
        <p className="text-gray-600">输入任务描述，AI将自动为您分解为可执行的子任务并生成代码</p>
      </div>

      {error && (
        <div className={`mb-6 p-4 rounded-lg flex items-center gap-3 ${
          error.includes('登录') 
            ? 'bg-yellow-50 text-yellow-800 border border-yellow-200' 
            : 'bg-blue-50 text-blue-800 border border-blue-200'
        }`}>
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 输入区域 */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              任务标题
            </label>
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="例如：开发前端登录页面"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              任务描述（可选）
            </label>
            <textarea
              value={taskDescription}
              onChange={(e) => setTaskDescription(e.target.value)}
              placeholder="详细描述任务需求和目标..."
              rows={4}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
            />
          </div>

          <button
            onClick={handleBreakdown}
            disabled={isLoading || !taskTitle.trim()}
            className="w-full bg-gradient-to-r from-purple-600 to-blue-600 text-white py-3 px-6 rounded-lg font-medium hover:from-purple-700 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                AI正在分析...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                智能分解任务并生成代码
              </>
            )}
          </button>
        </div>
      </div>

      {/* 结果展示 */}
      {subtasks.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {/* 标签切换 */}
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setActiveTab('tasks')}
              className={`flex-1 py-4 px-6 text-center font-medium transition-colors flex items-center justify-center gap-2 ${
                activeTab === 'tasks'
                  ? 'text-purple-600 border-b-2 border-purple-600 bg-purple-50'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <CheckCircle className="w-5 h-5" />
              任务分解 ({subtasks.length})
            </button>
            <button
              onClick={() => setActiveTab('code')}
              className={`flex-1 py-4 px-6 text-center font-medium transition-colors flex items-center justify-center gap-2 ${
                activeTab === 'code'
                  ? 'text-purple-600 border-b-2 border-purple-600 bg-purple-50'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <Code className="w-5 h-5" />
              代码生成 ({generatedCode.length})
              {isGeneratingCode && <Loader2 className="w-4 h-4 animate-spin" />}
              {isGeneratingCode && genProgress && (
                <span className="text-xs text-purple-600 ml-1 max-w-[200px] truncate">{genProgress}</span>
              )}
            </button>
          </div>

          <div className="p-6">
            {activeTab === 'tasks' ? (
              <>
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                    <CheckCircle className="w-6 h-6 text-green-600" />
                    AI分解结果
                  </h2>
                  <button
                    onClick={handleCreateAllTasks}
                    disabled={subtasks.every(t => t.created)}
                    className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    一键创建全部
                  </button>
                </div>

                <div className="space-y-4">
                  {subtasks.map((subtask, index) => (
                    <div
                      key={subtask.id}
                      className={`border rounded-lg p-4 transition-all ${
                        subtask.created 
                          ? 'border-green-200 bg-green-50' 
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-8 h-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center font-semibold text-sm">
                            {index + 1}
                          </span>
                          <div>
                            <h3 className={`font-medium ${
                              subtask.created ? 'text-green-900' : 'text-gray-900'
                            }`}>
                              {subtask.title}
                            </h3>
                            <p className={`text-sm mt-1 ${
                              subtask.created ? 'text-green-700' : 'text-gray-600'
                            }`}>
                              {subtask.description}
                            </p>
                            <div className="flex items-center gap-3 mt-2">
                              <span className={`text-xs px-2 py-1 rounded ${
                                subtask.priority === 'HIGH' 
                                  ? 'bg-red-100 text-red-700' 
                                  : subtask.priority === 'MEDIUM'
                                  ? 'bg-yellow-100 text-yellow-700'
                                  : 'bg-blue-100 text-blue-700'
                              }`}>
                                {subtask.priority === 'HIGH' ? '高优先级' : 
                                 subtask.priority === 'MEDIUM' ? '中优先级' : '低优先级'}
                              </span>
                              <span className="text-xs text-gray-500 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                预估: {formatTime(subtask.estimatedHours)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleCreateTask(subtask)}
                          disabled={creatingTasks.has(subtask.id) || subtask.created}
                          className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1 ${
                            subtask.created
                              ? 'bg-green-100 text-green-700 cursor-default'
                              : creatingTasks.has(subtask.id)
                              ? 'bg-gray-100 text-gray-500 cursor-wait'
                              : 'bg-purple-100 text-purple-700 hover:bg-purple-200'
                          }`}
                        >
                          {subtask.created ? (
                            <>
                              <Check className="w-4 h-4" />
                              已创建
                            </>
                          ) : creatingTasks.has(subtask.id) ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              创建中...
                            </>
                          ) : (
                            <>
                              <Plus className="w-4 h-4" />
                              创建任务
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 pt-6 border-t border-gray-200">
                  <p className="text-sm text-gray-600">
                    已创建: {subtasks.filter(t => t.created).length} / {subtasks.length}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                    <FileCode className="w-6 h-6 text-blue-600" />
                    生成的代码
                  </h2>
                  {isOfflineMode && (
                    <span className="text-xs bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full">
                      离线模式：展示示例代码
                    </span>
                  )}
                </div>

                {generatedCode.length > 0 ? (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* 文件列表 */}
                    <div className="lg:col-span-1 space-y-2">
                      {generatedCode.map((file) => (
                        <button
                          key={file.id}
                          onClick={() => setSelectedFile(file.id)}
                          className={`w-full text-left p-3 rounded-lg border transition-all ${
                            selectedFile === file.id
                              ? 'border-purple-500 bg-purple-50'
                              : 'border-gray-200 hover:border-purple-300'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <FileCode className="w-4 h-4 text-gray-500" />
                            <span className="font-medium text-sm">{file.filename}</span>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">{file.description}</p>
                        </button>
                      ))}
                    </div>

                    {/* 代码展示 */}
                    <div className="lg:col-span-2">
                      {selectedCodeFile && (
                        <div className="border border-gray-200 rounded-lg overflow-hidden">
                          <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Terminal className="w-4 h-4 text-gray-500" />
                              <span className="font-medium text-sm">{selectedCodeFile.filename}</span>
                              <span className="text-xs text-gray-500">({selectedCodeFile.language})</span>
                            </div>
                            <button
                              onClick={() => handleExecuteCode(selectedCodeFile)}
                              className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white text-sm rounded hover:bg-green-700 transition-colors"
                            >
                              <Play className="w-3 h-3" />
                              运行代码
                            </button>
                          </div>
                          <div className="p-4 bg-gray-900 overflow-x-auto">
                            <pre className="text-sm text-gray-100 font-mono whitespace-pre-wrap">
                              {selectedCodeFile.code}
                            </pre>
                          </div>
                          
                          {/* 执行结果 */}
                          {executionResults[selectedCodeFile.id] && (
                            <div className={`p-4 border-t ${
                              executionResults[selectedCodeFile.id].success 
                                ? 'bg-green-50 border-green-200' 
                                : 'bg-red-50 border-red-200'
                            }`}>
                              <div className="flex items-center gap-2 mb-2">
                                {executionResults[selectedCodeFile.id].success ? (
                                  <CheckCircle className="w-5 h-5 text-green-600" />
                                ) : (
                                  <AlertCircle className="w-5 h-5 text-red-600" />
                                )}
                                <span className={`font-medium ${
                                  executionResults[selectedCodeFile.id].success 
                                    ? 'text-green-800' 
                                    : 'text-red-800'
                                }`}>
                                  {executionResults[selectedCodeFile.id].success ? '执行成功' : '执行失败'}
                                </span>
                                <span className="text-xs text-gray-500">
                                  ({executionResults[selectedCodeFile.id].executionTime}ms)
                                </span>
                              </div>
                              
                              {executionResults[selectedCodeFile.id].output && (
                                <pre className="text-xs bg-gray-800 text-gray-100 p-3 rounded mt-2 overflow-x-auto">
                                  {executionResults[selectedCodeFile.id].output}
                                </pre>
                              )}
                              
                              {executionResults[selectedCodeFile.id].error && (
                                <pre className="text-xs bg-red-100 text-red-800 p-3 rounded mt-2 overflow-x-auto">
                                  {executionResults[selectedCodeFile.id].error}
                                </pre>
                              )}
                              
                              {/* 测试结果 */}
                              {executionResults[selectedCodeFile.id].testResults && 
                               executionResults[selectedCodeFile.id].testResults!.length > 0 && (
                                <div className="mt-3">
                                  <p className="text-sm font-medium mb-2">测试结果:</p>
                                  <div className="space-y-1">
                                    {executionResults[selectedCodeFile.id].testResults!.map((test, idx) => (
                                      <div key={idx} className={`flex items-center gap-2 text-xs ${
                                        test.passed ? 'text-green-700' : 'text-red-700'
                                      }`}>
                                        {test.passed ? (
                                          <Check className="w-3 h-3" />
                                        ) : (
                                          <AlertCircle className="w-3 h-3" />
                                        )}
                                        {test.name}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    {isGeneratingCode ? (
                      <div className="flex flex-col items-center gap-3">
                        <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
                        <p>正在生成代码...</p>
                        {genProgress && (
                          <p className="text-sm text-purple-600 max-w-md text-center">{genProgress}</p>
                        )}
                      </div>
                    ) : (
                      <p>暂无生成的代码</p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default AIAssistant
