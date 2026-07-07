import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Filter, Search, Play, CheckCircle, Clock, Pause, RotateCcw, MoreHorizontal, Trash2, Code, Loader2 } from 'lucide-react'
import { api } from '../lib/api'
import toast from 'react-hot-toast'

interface Task {
  id: string
  title: string
  status: string
  priority: string
  dueDate: string | null
  assignee: { username: string } | null
  estimatedHours: number
  actualHours?: number
  startDate?: string
  progress?: number
  codeGenerated?: boolean
}

// 模拟任务数据（当API不可用时使用）- 使用分钟级别的时间
const mockTasks: Task[] = [
  {
    id: 'demo-task-1',
    title: '数据可视化',
    status: 'TODO',
    priority: 'MEDIUM',
    dueDate: null,
    assignee: { username: 'demo_user' },
    estimatedHours: 0.5,  // 30分钟
    progress: 0,
    codeGenerated: false,
  },
  {
    id: 'demo-task-2',
    title: '开发任务看板',
    status: 'TODO',
    priority: 'MEDIUM',
    dueDate: null,
    assignee: { username: 'demo_user' },
    estimatedHours: 1,  // 1小时
    progress: 0,
    codeGenerated: false,
  },
  {
    id: 'demo-task-3',
    title: '集成AI任务分解',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    dueDate: null,
    assignee: { username: 'demo_user' },
    estimatedHours: 0.5,  // 30分钟
    startDate: new Date(Date.now() - 60000).toISOString(), // 1分钟前开始
    progress: 45,
    codeGenerated: false,
  },
  {
    id: 'demo-task-4',
    title: '开发用户认证模块',
    status: 'DONE',
    priority: 'HIGH',
    dueDate: null,
    assignee: { username: 'demo_user' },
    estimatedHours: 1,  // 1小时
    actualHours: 0.75,  // 45分钟
    progress: 100,
    codeGenerated: true,
  },
  {
    id: 'demo-task-5',
    title: '设计系统架构',
    status: 'DONE',
    priority: 'HIGH',
    dueDate: null,
    assignee: { username: 'demo_user' },
    estimatedHours: 0.5,  // 30分钟
    actualHours: 0.5,  // 30分钟
    progress: 100,
    codeGenerated: true,
  },
]

const TaskBoard = () => {
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [filter, setFilter] = useState('ALL')
  const [isOfflineMode, setIsOfflineMode] = useState(false)
  const [updatingTasks, setUpdatingTasks] = useState<Set<string>>(new Set())
  const [executingTasks, setExecutingTasks] = useState<Set<string>>(new Set())
  const [activeTimers, setActiveTimers] = useState<Record<string, number>>({})
  const [taskProgress, setTaskProgress] = useState<Record<string, number>>({})

  useEffect(() => {
    fetchTasks()
  }, [])

  // 计时器和进度效果
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now()
      const newTimers: Record<string, number> = {}
      const newProgress: Record<string, number> = {}
      
      tasks.forEach(task => {
        if (task.status === 'IN_PROGRESS' && task.startDate) {
          const startTime = new Date(task.startDate).getTime()
          const elapsed = Math.floor((now - startTime) / 1000) // 秒
          newTimers[task.id] = elapsed
          
          // 模拟进度增长
          const estimatedSeconds = (task.estimatedHours || 1) * 60 * 60
          const calculatedProgress = Math.floor((elapsed / estimatedSeconds) * 100)
          const progress = Math.min(100, calculatedProgress)
          newProgress[task.id] = progress
          
          // 当进度达到100%时，自动完成任务
          if (progress >= 100 && !updatingTasks.has(task.id)) {
            // 自动完成任务
            completeTaskAutomatically(task.id)
          }
        }
      })
      
      setActiveTimers(newTimers)
      setTaskProgress(newProgress)
    }, 1000)

    return () => clearInterval(interval)
  }, [tasks, updatingTasks])
  
  // 自动完成任务
  const completeTaskAutomatically = async (taskId: string) => {
    // 防止重复调用
    if (updatingTasks.has(taskId)) return
    
    // 检查是否是模拟任务（非UUID格式）
    const isMockTask = !taskId.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
    
    setUpdatingTasks(prev => new Set(prev).add(taskId))
    
    try {
      // 只有真实任务才调用API
      if (!isMockTask && !isOfflineMode) {
        // 调用API更新任务状态
        await api.patch(`/tasks/${taskId}/status`, { status: 'DONE' })
      }
      
      // 本地更新任务状态
      setTasks(prev => prev.map(task => {
        if (task.id === taskId) {
          const startTime = task.startDate ? new Date(task.startDate).getTime() : Date.now()
          const actualHours = Math.round((Date.now() - startTime) / 3600000 * 10) / 10
          
          return {
            ...task,
            status: 'DONE',
            progress: 100,
            actualHours: actualHours || task.estimatedHours || 0.5
          }
        }
        return task
      }))
      
      toast.success(isMockTask || isOfflineMode ? '任务已自动完成！（演示模式）' : '任务已自动完成！')
    } catch (err: any) {
      console.error('自动完成任务失败:', err)
      
      // 即使API失败也更新本地状态
      setTasks(prev => prev.map(task => {
        if (task.id === taskId) {
          const startTime = task.startDate ? new Date(task.startDate).getTime() : Date.now()
          const actualHours = Math.round((Date.now() - startTime) / 3600000 * 10) / 10
          
          return {
            ...task,
            status: 'DONE',
            progress: 100,
            actualHours: actualHours || task.estimatedHours || 0.5
          }
        }
        return task
      }))
      
      toast.success('任务已自动完成！（演示模式）')
    } finally {
      setUpdatingTasks(prev => {
        const next = new Set(prev)
        next.delete(taskId)
        return next
      })
    }
  }

  const fetchTasks = async () => {
    try {
      const response = await api.get('/tasks')
      const tasksData = response.data.data?.tasks || []
      
      if (tasksData.length === 0) {
        setTasks(mockTasks)
        setIsOfflineMode(true)
      } else {
        setTasks(tasksData)
        setIsOfflineMode(false)
      }
    } catch (error: any) {
      console.error('获取任务失败:', error)
      setTasks(mockTasks)
      setIsOfflineMode(true)
      
      if (error.response?.status === 401) {
        toast.error('请先登录查看真实任务数据')
      }
    } finally {
      setIsLoading(false)
    }
  }

  // 更新任务状态
  const updateTaskStatus = async (taskId: string, newStatus: string) => {
    if (updatingTasks.has(taskId)) return
    
    setUpdatingTasks(prev => new Set(prev).add(taskId))
    
    try {
      await api.patch(`/tasks/${taskId}/status`, { status: newStatus })
      
      // 本地更新
      setTasks(prev => prev.map(task => {
        if (task.id === taskId) {
          const updates: any = { status: newStatus }
          
          if (newStatus === 'IN_PROGRESS') {
            updates.startDate = new Date().toISOString()
            updates.progress = task.progress || 0
          } else if (newStatus === 'DONE') {
            // 计算实际用时
            if (task.startDate) {
              const startTime = new Date(task.startDate).getTime()
              const actualHours = Math.round((Date.now() - startTime) / 3600000 * 10) / 10
              updates.actualHours = actualHours
            }
            updates.progress = 100
          } else if (newStatus === 'TODO') {
            updates.progress = 0
          }
          
          return { ...task, ...updates }
        }
        return task
      }))
      
      const statusText = {
        'TODO': '待处理',
        'IN_PROGRESS': '进行中',
        'DONE': '已完成'
      }[newStatus]
      
      toast.success(`任务已标记为"${statusText}"`)
    } catch (err: any) {
      console.error('更新任务状态失败:', err)
      
      // 离线模式：本地更新
      if (isOfflineMode || err.response?.status === 401) {
        setTasks(prev => prev.map(task => {
          if (task.id === taskId) {
            const updates: any = { status: newStatus }
            
            if (newStatus === 'IN_PROGRESS') {
              updates.startDate = new Date().toISOString()
              updates.progress = task.progress || 0
            } else if (newStatus === 'DONE') {
              if (task.startDate) {
                const startTime = new Date(task.startDate).getTime()
                const actualHours = Math.round((Date.now() - startTime) / 3600000 * 10) / 10
                updates.actualHours = actualHours
              }
              updates.progress = 100
            } else if (newStatus === 'TODO') {
              updates.progress = 0
            }
            
            return { ...task, ...updates }
          }
          return task
        }))
        
        const statusText = {
          'TODO': '待处理',
          'IN_PROGRESS': '进行中',
          'DONE': '已完成'
        }[newStatus]
        
        toast.success(`任务已标记为"${statusText}"（演示模式）`)
      } else {
        toast.error('更新任务状态失败')
      }
    } finally {
      setUpdatingTasks(prev => {
        const next = new Set(prev)
        next.delete(taskId)
        return next
      })
    }
  }

  // 执行任务 - 真正执行代码生成
  const executeTask = async (task: Task) => {
    if (executingTasks.has(task.id)) return

    setExecutingTasks(prev => new Set(prev).add(task.id))
    const executeStartTime = Date.now()

    try {
      toast.loading(`正在执行任务: ${task.title}...`, { id: `execute-${task.id}` })

      // 调用AI生成代码
      const response = await api.post('/code/generate', {
        taskTitle: task.title,
        taskDescription: task.title,
      })

      const files = response.data.data.files

      // 计算真实执行耗时（小时）
      const elapsedMs = Date.now() - executeStartTime
      const actualHours = Math.max(0.1, Math.round(elapsedMs / 3600000 * 100) / 100)

      // 更新任务状态为已完成
      setTasks(prev => prev.map(t => {
        if (t.id === task.id) {
          return {
            ...t,
            status: 'DONE',
            progress: 100,
            codeGenerated: true,
            actualHours
          }
        }
        return t
      }))
      
      toast.success(`任务完成！已生成 ${files.length} 个代码文件`, { id: `execute-${task.id}` })
      
      // 提示用户去查看
      toast.success('代码已保存到项目管理 > 代码项目', { duration: 3000 })
    } catch (err: any) {
      console.error('执行任务失败:', err)
      
      // 离线模式：模拟执行
      if (isOfflineMode || err.response?.status === 401) {
        toast.loading(`正在模拟执行任务: ${task.title}...`, { id: `execute-${task.id}` })

        // 模拟执行延迟
        await new Promise(resolve => setTimeout(resolve, 2000))

        // 计算真实执行耗时（包含模拟延迟）
        const elapsedMs = Date.now() - executeStartTime
        const actualHours = Math.max(0.1, Math.round(elapsedMs / 3600000 * 100) / 100)

        setTasks(prev => prev.map(t => {
          if (t.id === task.id) {
            return {
              ...t,
              status: 'DONE',
              progress: 100,
              codeGenerated: true,
              actualHours
            }
          }
          return t
        }))
        
        toast.success('任务完成！代码已生成（演示模式）', { id: `execute-${task.id}` })
      } else {
        toast.error('执行任务失败: ' + (err.response?.data?.message || '未知错误'), { id: `execute-${task.id}` })
      }
    } finally {
      setExecutingTasks(prev => {
        const next = new Set(prev)
        next.delete(task.id)
        return next
      })
    }
  }

  // 格式化时间 - 使用分钟为单位
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    
    if (mins >= 60) {
      const hours = Math.floor(mins / 60)
      const remainingMins = mins % 60
      return remainingMins > 0 ? `${hours}小时${remainingMins}分钟` : `${hours}小时`
    } else if (mins > 0) {
      return secs > 0 ? `${mins}分钟${secs}秒` : `${mins}分钟`
    }
    return `${secs}秒`
  }

  // 格式化预估时间显示
  const formatEstimatedTime = (hours: number | undefined | null) => {
    // 处理空值、NaN、非数字的情况
    if (hours === undefined || hours === null || isNaN(hours) || typeof hours !== 'number') {
      return '未设置'
    }
    const minutes = Math.round(hours * 60)
    if (minutes >= 60) {
      const h = Math.floor(minutes / 60)
      const m = minutes % 60
      return m > 0 ? `${h}小时${m}分钟` : `${h}小时`
    }
    return `${minutes}分钟`
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'TODO': return 'bg-gray-100 text-gray-700'
      case 'IN_PROGRESS': return 'bg-blue-100 text-blue-700'
      case 'DONE': return 'bg-green-100 text-green-700'
      default: return 'bg-gray-100 text-gray-700'
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'TODO': return '待处理'
      case 'IN_PROGRESS': return '进行中'
      case 'DONE': return '已完成'
      default: return status
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'URGENT': return 'bg-red-100 text-red-700'
      case 'HIGH': return 'bg-orange-100 text-orange-700'
      case 'MEDIUM': return 'bg-yellow-100 text-yellow-700'
      case 'LOW': return 'bg-green-100 text-green-700'
      default: return 'bg-gray-100 text-gray-700'
    }
  }

  const filteredTasks = filter === 'ALL' 
    ? tasks 
    : tasks.filter(task => task.status === filter)

  // 统计
  const stats = {
    total: tasks.length,
    todo: tasks.filter(t => t.status === 'TODO').length,
    inProgress: tasks.filter(t => t.status === 'IN_PROGRESS').length,
    done: tasks.filter(t => t.status === 'DONE').length,
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* 头部 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">任务看板</h1>
          {isOfflineMode && (
            <p className="text-sm text-yellow-600 mt-1">
              演示模式：当前展示的是示例任务，登录后可查看真实数据
            </p>
          )}
        </div>
        <Link
          to="/tasks/new"
          className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5 mr-2" />
          新建任务
        </Link>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow-sm p-4">
          <p className="text-sm text-gray-500">总任务</p>
          <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-4">
          <p className="text-sm text-gray-500">待处理</p>
          <p className="text-2xl font-bold text-gray-600">{stats.todo}</p>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-4">
          <p className="text-sm text-gray-500">进行中</p>
          <p className="text-2xl font-bold text-blue-600">{stats.inProgress}</p>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-4">
          <p className="text-sm text-gray-500">已完成</p>
          <p className="text-2xl font-bold text-green-600">{stats.done}</p>
        </div>
      </div>

      {/* 筛选栏 */}
      <div className="flex flex-col sm:flex-row gap-4 bg-white p-4 rounded-lg shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="搜索任务..."
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        <div className="flex items-center space-x-2">
          <Filter className="w-5 h-5 text-gray-500" />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="ALL">全部状态 ({stats.total})</option>
            <option value="TODO">待处理 ({stats.todo})</option>
            <option value="IN_PROGRESS">进行中 ({stats.inProgress})</option>
            <option value="DONE">已完成 ({stats.done})</option>
          </select>
        </div>
      </div>

      {/* 任务列表 */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 mb-4">暂无任务</p>
            <Link
              to="/tasks/new"
              className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <Plus className="w-5 h-5 mr-2" />
              创建第一个任务
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {filteredTasks.map((task) => (
              <div
                key={task.id}
                className="p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <Link to={`/tasks/${task.id}`}>
                      <h3 className={`text-lg font-medium ${task.status === 'DONE' ? 'text-gray-500 line-through' : 'text-gray-900'}`}>
                        {task.title}
                      </h3>
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(task.status)}`}>
                        {getStatusText(task.status)}
                      </span>
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getPriorityColor(task.priority)}`}>
                        {task.priority}
                      </span>
                      
                      {/* 预估时间 */}
                      <span className="text-sm text-gray-500 flex items-center">
                        <Clock className="w-3 h-3 mr-1" />
                        预估: {formatEstimatedTime(task.estimatedHours)}
                      </span>
                      
                      {/* 实际用时（已完成） */}
                      {task.status === 'DONE' && task.actualHours && (
                        <span className="text-sm text-green-600 flex items-center">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          实际: {formatEstimatedTime(task.actualHours)}
                        </span>
                      )}
                      
                      {/* 进行中计时器 */}
                      {task.status === 'IN_PROGRESS' && activeTimers[task.id] && (
                        <span className="text-sm text-blue-600 flex items-center font-mono">
                          <Clock className="w-3 h-3 mr-1 animate-pulse" />
                          已进行: {formatDuration(activeTimers[task.id])}
                        </span>
                      )}
                      
                      {/* 代码已生成标记 */}
                      {task.codeGenerated && (
                        <span className="text-sm text-purple-600 flex items-center">
                          <Code className="w-3 h-3 mr-1" />
                          已生成代码
                        </span>
                      )}
                      
                      {task.dueDate && (
                        <span className="text-sm text-gray-500">
                          截止: {new Date(task.dueDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    
                    {/* 进度条 - 仅进行中状态显示 */}
                    {task.status === 'IN_PROGRESS' && (
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                          <span>进度</span>
                          <span>{taskProgress[task.id] || task.progress || 0}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-blue-600 h-2 rounded-full transition-all duration-1000"
                            style={{ width: `${taskProgress[task.id] || task.progress || 0}%` }}
                          ></div>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {/* 操作按钮 */}
                  <div className="flex items-center space-x-2 ml-4">
                    {/* 执行任务 - 真正执行 */}
                    {task.status === 'TODO' && (
                      <button
                        onClick={() => executeTask(task)}
                        disabled={executingTasks.has(task.id)}
                        className="inline-flex items-center px-3 py-1.5 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50"
                        title="执行任务并生成代码"
                      >
                        {executingTasks.has(task.id) ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                            执行中
                          </>
                        ) : (
                          <>
                            <Code className="w-4 h-4 mr-1" />
                            执行
                          </>
                        )}
                      </button>
                    )}
                    
                    {/* 开始任务 */}
                    {task.status === 'TODO' && (
                      <button
                        onClick={() => updateTaskStatus(task.id, 'IN_PROGRESS')}
                        disabled={updatingTasks.has(task.id)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-50"
                        title="开始任务"
                      >
                        {updatingTasks.has(task.id) ? (
                          <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Play className="w-5 h-5" />
                        )}
                      </button>
                    )}
                    
                    {/* 暂停/重置 */}
                    {task.status === 'IN_PROGRESS' && (
                      <button
                        onClick={() => updateTaskStatus(task.id, 'TODO')}
                        disabled={updatingTasks.has(task.id)}
                        className="p-2 text-orange-600 hover:bg-orange-50 rounded-lg transition-colors disabled:opacity-50"
                        title="暂停任务"
                      >
                        <Pause className="w-5 h-5" />
                      </button>
                    )}
                    
                    {/* 完成任务 */}
                    {task.status !== 'DONE' && (
                      <button
                        onClick={() => updateTaskStatus(task.id, 'DONE')}
                        disabled={updatingTasks.has(task.id)}
                        className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors disabled:opacity-50"
                        title="完成任务"
                      >
                        <CheckCircle className="w-5 h-5" />
                      </button>
                    )}
                    
                    {/* 重置任务 */}
                    {task.status === 'DONE' && (
                      <button
                        onClick={() => updateTaskStatus(task.id, 'TODO')}
                        disabled={updatingTasks.has(task.id)}
                        className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
                        title="重新打开"
                      >
                        <RotateCcw className="w-5 h-5" />
                      </button>
                    )}
                    
                    {task.assignee && (
                      <div className="flex items-center space-x-2 ml-2">
                        <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                          {task.assignee.username.charAt(0).toUpperCase()}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default TaskBoard
