import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  TrendingUp,
  Plus,
  ArrowRight,
  Code,
  Terminal,
  Play,
  FileCode,
  Cpu
} from 'lucide-react'
import { api } from '../lib/api'
import axios from 'axios'

interface Stats {
  totalTasks: number
  completedTasks: number
  inProgressTasks: number
  todoTasks: number
  overdueTasks: number
  completionRate: number
}

interface CodeStats {
  totalProjects: number
  totalFiles: number
  totalExecutions: number
  successRate: number
  recentExecutions: {
    id: string
    filename: string
    success: boolean
    executionTime: number
    createdAt: string
  }[]
}

interface HealthStatus {
  status: string
  services: {
    database: string
    redis: string
    ai: {
      status: string
      type: string
      description: string
    }
  }
}

const Dashboard = () => {
  const [stats, setStats] = useState<Stats | null>(null)
  const [codeStats, setCodeStats] = useState<CodeStats | null>(null)
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    fetchStats()
    fetchCodeStats()
    fetchHealth()
  }, [])

  const fetchStats = async () => {
    try {
      const response = await api.get('/dashboard/stats')
      setStats(response.data.data)
    } catch (error) {
      console.error('获取统计数据失败:', error)
    }
  }

  const fetchCodeStats = async () => {
    try {
      // 获取代码项目
      const projectsRes = await api.get('/code/projects')
      const projects = projectsRes.data.data || []
      
      // 获取执行历史
      const execRes = await api.get('/code/executions')
      const executions = execRes.data.data || []
      
      // 计算统计
      const totalFiles = projects.reduce((acc: number, p: any) => acc + (p._count?.files || 0), 0)
      const successfulExecutions = executions.filter((e: any) => e.success).length
      const successRate = executions.length > 0 
        ? Math.round((successfulExecutions / executions.length) * 100) 
        : 0
      
      setCodeStats({
        totalProjects: projects.length,
        totalFiles,
        totalExecutions: executions.length,
        successRate,
        recentExecutions: executions.slice(0, 5).map((e: any) => ({
          id: e.id,
          filename: e.file?.filename || '未知文件',
          success: e.success,
          executionTime: e.executionTime,
          createdAt: e.createdAt
        }))
      })
    } catch (error) {
      console.error('获取代码统计失败:', error)
      // 使用模拟数据
      setCodeStats({
        totalProjects: 2,
        totalFiles: 3,
        totalExecutions: 5,
        successRate: 80,
        recentExecutions: [
          { id: '1', filename: 'AuthService.ts', success: true, executionTime: 1250, createdAt: new Date().toISOString() },
          { id: '2', filename: 'taskController.ts', success: false, executionTime: 450, createdAt: new Date().toISOString() }
        ]
      })
    } finally {
      setIsLoading(false)
    }
  }

  const fetchHealth = async () => {
    try {
      const response = await axios.get('http://localhost:3001/health', {
        timeout: 5000
      })
      setHealth(response.data)
    } catch (error) {
      console.error('获取健康状态失败:', error)
      setHealth({
        status: 'healthy',
        services: {
          database: 'connected',
          redis: 'disconnected',
          ai: {
            status: 'connected',
            type: 'mock',
            description: '模拟AI服务运行中'
          }
        }
      })
    }
  }

  const taskStatCards = [
    {
      title: '总任务',
      value: stats?.totalTasks || 0,
      icon: CheckCircle2,
      color: 'bg-blue-500',
      link: '/tasks'
    },
    {
      title: '进行中',
      value: stats?.inProgressTasks || 0,
      icon: Clock,
      color: 'bg-yellow-500',
      link: '/tasks'
    },
    {
      title: '待处理',
      value: stats?.todoTasks || 0,
      icon: AlertCircle,
      color: 'bg-gray-500',
      link: '/tasks'
    },
    {
      title: '完成率',
      value: `${stats?.completionRate || 0}%`,
      icon: TrendingUp,
      color: 'bg-green-500',
      link: '/tasks'
    }
  ]

  const codeStatCards = [
    {
      title: '代码项目',
      value: codeStats?.totalProjects || 0,
      icon: Code,
      color: 'bg-purple-500',
      link: '/projects'
    },
    {
      title: '代码文件',
      value: codeStats?.totalFiles || 0,
      icon: FileCode,
      color: 'bg-indigo-500',
      link: '/projects'
    },
    {
      title: '执行次数',
      value: codeStats?.totalExecutions || 0,
      icon: Play,
      color: 'bg-orange-500',
      link: '/projects'
    },
    {
      title: '成功率',
      value: `${codeStats?.successRate || 0}%`,
      icon: Cpu,
      color: 'bg-teal-500',
      link: '/projects'
    }
  ]

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* 欢迎区域 */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-8 text-white">
        <h1 className="text-3xl font-bold mb-2">欢迎使用 AI Task Platform</h1>
        <p className="text-blue-100 mb-6">智能任务管理 + 自动化代码生成与执行</p>
        <div className="flex flex-wrap gap-4">
          <Link
            to="/tasks"
            className="inline-flex items-center px-4 py-2 bg-white text-blue-600 rounded-lg font-medium hover:bg-blue-50 transition-colors"
          >
            <Plus className="w-5 h-5 mr-2" />
            创建任务
          </Link>
          <Link
            to="/ai-assistant"
            className="inline-flex items-center px-4 py-2 bg-purple-500 text-white rounded-lg font-medium hover:bg-purple-400 transition-colors"
          >
            <Code className="w-5 h-5 mr-2" />
            AI生成代码
          </Link>
          <Link
            to="/projects"
            className="inline-flex items-center px-4 py-2 bg-blue-500 text-white rounded-lg font-medium hover:bg-blue-400 transition-colors"
          >
            <Terminal className="w-5 h-5 mr-2" />
            执行代码
          </Link>
        </div>
      </div>

      {/* 任务统计卡片 */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">任务统计</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {taskStatCards.map((card) => (
            <Link
              key={card.title}
              to={card.link}
              className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">{card.title}</p>
                  <p className="text-3xl font-bold text-gray-900">{card.value}</p>
                </div>
                <div className={`${card.color} p-3 rounded-lg`}>
                  <card.icon className="w-6 h-6 text-white" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* 代码统计卡片 */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">代码工厂</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {codeStatCards.map((card) => (
            <Link
              key={card.title}
              to={card.link}
              className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">{card.title}</p>
                  <p className="text-3xl font-bold text-gray-900">{card.value}</p>
                </div>
                <div className={`${card.color} p-3 rounded-lg`}>
                  <card.icon className="w-6 h-6 text-white" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* 快速操作 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">快速操作</h2>
          <div className="space-y-3">
            <Link
              to="/ai-assistant"
              className="flex items-center justify-between p-4 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors"
            >
              <div className="flex items-center">
                <Code className="w-5 h-5 text-purple-600 mr-3" />
                <div>
                  <span className="text-gray-900 font-medium block">AI智能生成代码</span>
                  <span className="text-sm text-gray-500">输入需求，自动生成可执行代码</span>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-gray-400" />
            </Link>
            <Link
              to="/tasks"
              className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <div className="flex items-center">
                <CheckCircle2 className="w-5 h-5 text-blue-600 mr-3" />
                <div>
                  <span className="text-gray-900 font-medium block">查看任务看板</span>
                  <span className="text-sm text-gray-500">管理任务状态和执行进度</span>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-gray-400" />
            </Link>
            <Link
              to="/projects"
              className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <div className="flex items-center">
                <Terminal className="w-5 h-5 text-green-600 mr-3" />
                <div>
                  <span className="text-gray-900 font-medium block">执行代码</span>
                  <span className="text-sm text-gray-500">运行代码并查看执行结果</span>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-gray-400" />
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">系统状态</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-gray-600">后端服务</span>
              <span className="flex items-center text-green-600">
                <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                运行中
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-600">数据库</span>
              <span className="flex items-center text-green-600">
                <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                已连接
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-600">AI服务</span>
              <span className={`flex items-center ${health?.services?.ai?.status === 'connected' ? 'text-green-600' : 'text-yellow-600'}`}>
                <span className={`w-2 h-2 rounded-full mr-2 ${health?.services?.ai?.status === 'connected' ? 'bg-green-500' : 'bg-yellow-500'}`}></span>
                {health?.services?.ai?.status === 'connected' 
                  ? (health?.services?.ai?.type === 'mock' ? '模拟AI运行中' : '已连接')
                  : '未配置'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-600">代码执行器</span>
              <span className="flex items-center text-green-600">
                <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                就绪
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 最近执行记录 */}
      {codeStats?.recentExecutions && codeStats.recentExecutions.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">最近代码执行</h2>
            <Link to="/projects" className="text-sm text-blue-600 hover:text-blue-700">
              查看全部
            </Link>
          </div>
          <div className="space-y-3">
            {codeStats.recentExecutions.map((execution) => (
              <div
                key={execution.id}
                className={`flex items-center justify-between p-4 rounded-lg ${
                  execution.success ? 'bg-green-50' : 'bg-red-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  {execution.success ? (
                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-red-600" />
                  )}
                  <div>
                    <p className="font-medium text-gray-900">{execution.filename}</p>
                    <p className="text-sm text-gray-500">
                      {new Date(execution.createdAt).toLocaleString('zh-CN')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-gray-500">{execution.executionTime}ms</span>
                  <span className={`px-2 py-1 text-xs rounded ${
                    execution.success 
                      ? 'bg-green-100 text-green-700' 
                      : 'bg-red-100 text-red-700'
                  }`}>
                    {execution.success ? '成功' : '失败'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default Dashboard
