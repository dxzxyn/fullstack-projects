// 模拟 API 数据 - 用于演示
export const mockTasks = [
  {
    id: '1',
    title: '开发AI任务分解功能',
    description: '集成OpenAI API，实现智能任务分解',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    aiGenerated: false,
    dueDate: '2024-06-15',
    creator: { id: '1', username: '张三', avatar: null },
    assignee: { id: '2', username: '李四', avatar: null },
    project: { id: '1', name: 'AI任务平台' },
    subTasks: [
      { id: '1-1', title: '设计Prompt工程', status: 'DONE', priority: 'HIGH' },
      { id: '1-2', title: '实现API调用', status: 'IN_PROGRESS', priority: 'HIGH' },
      { id: '1-3', title: '结果解析与验证', status: 'TODO', priority: 'MEDIUM' },
    ],
    comments: [],
    tags: [{ tag: { id: '1', name: 'AI', color: '#8B5CF6' } }],
    createdAt: '2024-06-01T10:00:00Z',
    updatedAt: '2024-06-05T15:30:00Z',
  },
  {
    id: '2',
    title: '设计数据库模型',
    description: '使用Prisma设计完整的数据库Schema',
    status: 'DONE',
    priority: 'URGENT',
    aiGenerated: false,
    dueDate: '2024-06-10',
    creator: { id: '1', username: '张三', avatar: null },
    assignee: { id: '1', username: '张三', avatar: null },
    project: { id: '1', name: 'AI任务平台' },
    subTasks: [],
    comments: [],
    tags: [{ tag: { id: '2', name: '数据库', color: '#3B82F6' } }],
    createdAt: '2024-05-28T09:00:00Z',
    updatedAt: '2024-06-02T16:00:00Z',
  },
  {
    id: '3',
    title: '实现用户认证系统',
    description: 'JWT认证、权限控制、用户管理',
    status: 'TODO',
    priority: 'MEDIUM',
    aiGenerated: false,
    dueDate: '2024-06-20',
    creator: { id: '1', username: '张三', avatar: null },
    assignee: null,
    project: { id: '1', name: 'AI任务平台' },
    subTasks: [],
    comments: [],
    tags: [{ tag: { id: '3', name: '后端', color: '#10B981' } }],
    createdAt: '2024-06-05T11:00:00Z',
    updatedAt: '2024-06-05T11:00:00Z',
  },
];

export const mockProjects = [
  {
    id: '1',
    name: 'AI任务平台',
    description: '基于AI的智能任务管理与协作平台',
    status: 'ACTIVE',
    members: [
      { user: { id: '1', username: '张三', avatar: null }, role: 'OWNER' },
      { user: { id: '2', username: '李四', avatar: null }, role: 'ADMIN' },
    ],
    tasks: mockTasks,
    createdAt: '2024-05-01T00:00:00Z',
  },
];

export const mockStats = {
  totalTasks: 24,
  completedTasks: 18,
  inProgressTasks: 4,
  todoTasks: 2,
  overdueTasks: 1,
  completionRate: 75,
  taskTrends: [
    { date: '2024-05-01', created: 5, completed: 2 },
    { date: '2024-05-08', created: 8, completed: 5 },
    { date: '2024-05-15', created: 6, completed: 7 },
    { date: '2024-05-22', created: 4, completed: 6 },
    { date: '2024-05-29', created: 7, completed: 4 },
    { date: '2024-06-05', created: 3, completed: 5 },
  ],
  priorityDistribution: [
    { name: '紧急', value: 3, color: '#EF4444' },
    { name: '高', value: 8, color: '#F97316' },
    { name: '中', value: 10, color: '#EAB308' },
    { name: '低', value: 3, color: '#22C55E' },
  ],
};

// 模拟 API 响应
export const mockApi = {
  getTasks: () => Promise.resolve({ data: { data: { tasks: mockTasks, pagination: { total: mockTasks.length } } } }),
  getTask: (id: string) => Promise.resolve({ data: { data: mockTasks.find(t => t.id === id) } }),
  getProjects: () => Promise.resolve({ data: { data: mockProjects } }),
  getStats: () => Promise.resolve({ data: { data: mockStats } }),
  createTask: (data: any) => Promise.resolve({ data: { data: { ...data, id: String(Date.now()) } } }),
  updateTask: (id: string, data: any) => Promise.resolve({ data: { data: { ...mockTasks.find(t => t.id === id), ...data } } }),
  deleteTask: () => Promise.resolve({ data: { message: '删除成功' } }),
  aiBreakdown: () => Promise.resolve({
    data: {
      data: {
        subtasks: [
          { id: 'new-1', title: '需求分析', description: '分析功能需求', priority: 'HIGH', estimatedHours: 4 },
          { id: 'new-2', title: '技术调研', description: '调研技术方案', priority: 'HIGH', estimatedHours: 6 },
          { id: 'new-3', title: '接口设计', description: '设计API接口', priority: 'MEDIUM', estimatedHours: 3 },
          { id: 'new-4', title: '编码实现', description: '编写代码', priority: 'HIGH', estimatedHours: 16 },
          { id: 'new-5', title: '测试验证', description: '单元测试和集成测试', priority: 'MEDIUM', estimatedHours: 8 },
        ]
      }
    }
  }),
};
