import { prisma } from '../config/database';
import { logger } from '../utils/logger';
import { AppError } from '../middleware/errorHandler';
import { chatCompletion, isAIEnabled } from '../config/ai';

// AI任务分解结果接口
interface TaskBreakdownResult {
  id: string;
  title: string;
  description: string;
  estimatedHours: number;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  dependencies: string[];
}

// AI任务建议接口
interface TaskSuggestion {
  type: 'priority' | 'deadline' | 'assignment' | 'breakdown';
  message: string;
  confidence: number;
  data?: unknown;
}

// 模拟AI任务分解数据库
const mockTaskBreakdowns: Record<string, TaskBreakdownResult[]> = {
  'default': [
    {
      id: 'mock-1',
      title: '需求分析与规划',
      description: '分析任务需求，明确目标和范围，制定执行计划',
      estimatedHours: 4,
      priority: 'HIGH',
      dependencies: []
    },
    {
      id: 'mock-2',
      title: '技术方案设计',
      description: '设计技术架构，选择合适的技术栈和工具',
      estimatedHours: 6,
      priority: 'HIGH',
      dependencies: ['需求分析与规划']
    },
    {
      id: 'mock-3',
      title: '核心功能开发',
      description: '实现核心业务逻辑和功能模块',
      estimatedHours: 16,
      priority: 'HIGH',
      dependencies: ['技术方案设计']
    },
    {
      id: 'mock-4',
      title: '单元测试编写',
      description: '编写单元测试用例，确保代码质量',
      estimatedHours: 8,
      priority: 'MEDIUM',
      dependencies: ['核心功能开发']
    },
    {
      id: 'mock-5',
      title: '集成测试与优化',
      description: '进行系统集成测试，性能优化和问题修复',
      estimatedHours: 8,
      priority: 'MEDIUM',
      dependencies: ['单元测试编写']
    },
    {
      title: '文档编写',
      description: '编写技术文档、用户手册和部署文档',
      estimatedHours: 4,
      priority: 'LOW',
      dependencies: ['集成测试与优化']
    }
  ],
  '前端开发': [
    {
      title: 'UI/UX设计稿确认',
      description: '确认设计稿，梳理交互逻辑和视觉规范',
      estimatedHours: 4,
      priority: 'HIGH',
      dependencies: []
    },
    {
      title: '项目初始化与配置',
      description: '初始化React项目，配置TypeScript、Vite、TailwindCSS',
      estimatedHours: 2,
      priority: 'HIGH',
      dependencies: []
    },
    {
      title: '基础组件开发',
      description: '开发Button、Input、Modal等基础UI组件',
      estimatedHours: 8,
      priority: 'HIGH',
      dependencies: ['项目初始化与配置']
    },
    {
      title: '页面布局开发',
      description: '开发Layout、Sidebar、Header等布局组件',
      estimatedHours: 6,
      priority: 'HIGH',
      dependencies: ['基础组件开发']
    },
    {
      title: '业务页面开发',
      description: '开发登录页、Dashboard、任务管理等业务页面',
      estimatedHours: 16,
      priority: 'HIGH',
      dependencies: ['页面布局开发']
    },
    {
      title: 'API集成与状态管理',
      description: '集成后端API，配置React Query和Zustand状态管理',
      estimatedHours: 8,
      priority: 'HIGH',
      dependencies: ['业务页面开发']
    },
    {
      title: '响应式适配',
      description: '适配移动端和不同屏幕尺寸',
      estimatedHours: 6,
      priority: 'MEDIUM',
      dependencies: ['业务页面开发']
    }
  ],
  '后端开发': [
    {
      title: '数据库设计',
      description: '设计数据模型，编写Prisma Schema',
      estimatedHours: 6,
      priority: 'HIGH',
      dependencies: []
    },
    {
      title: '项目架构搭建',
      description: '搭建Express项目，配置TypeScript、中间件',
      estimatedHours: 4,
      priority: 'HIGH',
      dependencies: []
    },
    {
      title: '认证模块开发',
      description: '实现JWT认证、注册、登录、权限控制',
      estimatedHours: 8,
      priority: 'HIGH',
      dependencies: ['项目架构搭建', '数据库设计']
    },
    {
      title: '业务API开发',
      description: '开发任务、项目、用户等业务接口',
      estimatedHours: 16,
      priority: 'HIGH',
      dependencies: ['认证模块开发']
    },
    {
      title: 'AI服务集成',
      description: '集成OpenAI API，实现智能任务分解',
      estimatedHours: 8,
      priority: 'HIGH',
      dependencies: ['业务API开发']
    },
    {
      title: 'WebSocket实时通信',
      description: '实现Socket.io实时协作功能',
      estimatedHours: 6,
      priority: 'MEDIUM',
      dependencies: ['业务API开发']
    }
  ],
  '数据库': [
    {
      title: '需求分析',
      description: '分析业务需求，确定数据实体和关系',
      estimatedHours: 4,
      priority: 'HIGH',
      dependencies: []
    },
    {
      title: '概念模型设计',
      description: '设计E-R图，确定实体、属性和关系',
      estimatedHours: 6,
      priority: 'HIGH',
      dependencies: ['需求分析']
    },
    {
      title: '逻辑模型设计',
      description: '设计表结构，定义字段类型和约束',
      estimatedHours: 8,
      priority: 'HIGH',
      dependencies: ['概念模型设计']
    },
    {
      title: '物理模型实现',
      description: '编写DDL脚本，创建数据库和表',
      estimatedHours: 4,
      priority: 'HIGH',
      dependencies: ['逻辑模型设计']
    },
    {
      title: '索引优化',
      description: '分析查询需求，创建合适的索引',
      estimatedHours: 4,
      priority: 'MEDIUM',
      dependencies: ['物理模型实现']
    },
    {
      title: '数据迁移脚本',
      description: '编写数据迁移和初始化脚本',
      estimatedHours: 4,
      priority: 'MEDIUM',
      dependencies: ['物理模型实现']
    }
  ],
  '测试': [
    {
      title: '测试计划制定',
      description: '制定测试策略，确定测试范围和用例',
      estimatedHours: 4,
      priority: 'HIGH',
      dependencies: []
    },
    {
      title: '单元测试',
      description: '编写单元测试，覆盖核心功能',
      estimatedHours: 12,
      priority: 'HIGH',
      dependencies: ['测试计划制定']
    },
    {
      title: '集成测试',
      description: '测试模块间集成和API接口',
      estimatedHours: 8,
      priority: 'HIGH',
      dependencies: ['单元测试']
    },
    {
      title: '端到端测试',
      description: '使用Playwright/Cypress进行E2E测试',
      estimatedHours: 8,
      priority: 'MEDIUM',
      dependencies: ['集成测试']
    },
    {
      title: '性能测试',
      description: '进行压力测试和性能优化',
      estimatedHours: 6,
      priority: 'MEDIUM',
      dependencies: ['集成测试']
    }
  ],
  '部署': [
    {
      title: 'Docker配置',
      description: '编写Dockerfile和docker-compose配置',
      estimatedHours: 4,
      priority: 'HIGH',
      dependencies: []
    },
    {
      title: 'CI/CD配置',
      description: '配置GitHub Actions自动化部署',
      estimatedHours: 6,
      priority: 'HIGH',
      dependencies: ['Docker配置']
    },
    {
      title: '服务器环境准备',
      description: '准备云服务器，安装Docker和Nginx',
      estimatedHours: 4,
      priority: 'HIGH',
      dependencies: []
    },
    {
      title: '应用部署',
      description: '部署应用到生产环境',
      estimatedHours: 4,
      priority: 'HIGH',
      dependencies: ['CI/CD配置', '服务器环境准备']
    },
    {
      title: '监控配置',
      description: '配置日志监控和性能监控',
      estimatedHours: 4,
      priority: 'MEDIUM',
      dependencies: ['应用部署']
    }
  ]
};

// 智能匹配任务类型
function matchTaskType(title: string, description: string): string {
  const text = (title + ' ' + description).toLowerCase();
  
  if (text.includes('前端') || text.includes('react') || text.includes('vue') || text.includes('ui') || text.includes('界面')) {
    return '前端开发';
  }
  if (text.includes('后端') || text.includes('api') || text.includes('接口') || text.includes('服务')) {
    return '后端开发';
  }
  if (text.includes('数据库') || text.includes('db') || text.includes('表') || text.includes('sql')) {
    return '数据库';
  }
  if (text.includes('测试') || text.includes('test') || text.includes('jest') || text.includes('cypress')) {
    return '测试';
  }
  if (text.includes('部署') || text.includes('docker') || text.includes('ci/cd') || text.includes('发布')) {
    return '部署';
  }
  
  return 'default';
}

export class AIService {
  /**
   * 智能任务分解
   * 使用AI将复杂任务分解为可执行的子任务
   */
  static async breakdownTask(
    taskTitle: string,
    taskDescription: string,
    context?: string
  ): Promise<TaskBreakdownResult[]> {
    try {
      logger.info(`AI任务分解: ${taskTitle}`);

      // 优先使用真实AI大模型
      if (isAIEnabled()) {
        const systemPrompt = `你是一位资深项目管理专家。请将用户给出的任务分解为可执行的子任务列表。
要求：
1. 每个子任务包含 title、description、estimatedHours（数字，小时）、priority（LOW/MEDIUM/HIGH/URGENT）、dependencies（依赖的子任务标题数组）
2. 预估时间要合理，简单任务0.5-2小时，中等任务2-8小时，复杂任务8-16小时
3. 只返回纯JSON数组，不要有任何额外解释文字`;

        const userPrompt = `任务标题：${taskTitle}\n任务描述：${taskDescription || '无'}\n${context ? '补充上下文：' + context : ''}\n\n请分解为子任务JSON数组：`;

        const aiResponse = await chatCompletion(systemPrompt, userPrompt);

        // 提取JSON内容（模型可能在JSON外包裹了 markdown 代码块）
        const jsonMatch = aiResponse.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const result = JSON.parse(jsonMatch[0]) as Array<Partial<TaskBreakdownResult>>;
          logger.info(`AI任务分解完成，生成 ${result.length} 个子任务`);
          // 确保每个子任务都有唯一 id
          return result.map((task, index) => ({
            id: task.id || `subtask-${Date.now()}-${index}`,
            title: task.title || '未命名任务',
            description: task.description || '',
            estimatedHours: typeof task.estimatedHours === 'number' ? task.estimatedHours : 1,
            priority: (task.priority as any) || 'MEDIUM',
            dependencies: Array.isArray(task.dependencies) ? task.dependencies : [],
          })) as TaskBreakdownResult[];
        }
      }

      // 降级：使用模拟模板
      logger.warn('AI不可用，使用模拟模板进行任务分解');
      await new Promise(resolve => setTimeout(resolve, 500));
      const taskType = matchTaskType(taskTitle, taskDescription);
      const breakdowns = mockTaskBreakdowns[taskType] || mockTaskBreakdowns['default'];
      return breakdowns.map((task, index) => ({
        ...task,
        id: task.id || `mock-${Date.now()}-${index}`,
        title: index === 0 && taskType !== 'default'
          ? `${taskTitle} - ${task.title}`
          : task.title,
        description: task.description.includes('该任务')
          ? task.description.replace(/该任务/g, taskTitle)
          : task.description
      }));
    } catch (error) {
      logger.error('AI任务分解失败:', error);
      throw new AppError('任务分解失败，请稍后重试', 500);
    }
  }

  /**
   * 智能优先级推荐
   * 基于多维度分析给出优先级建议
   */
  static async suggestPriority(
    taskTitle: string,
    taskDescription: string,
    deadline?: Date,
    currentWorkload?: number
  ): Promise<TaskSuggestion> {
    try {
      logger.info(`AI优先级推荐: ${taskTitle}`);

      if (isAIEnabled()) {
        const systemPrompt = `你是一位资深项目管理专家。请分析任务的优先级，以JSON格式返回。
返回格式：{"priority": "LOW|MEDIUM|HIGH|URGENT", "reason": "分析原因", "confidence": 0.0-1.0}
只返回JSON，不要有任何额外文字。`;

        const userPrompt = `任务标题：${taskTitle}\n任务描述：${taskDescription || '无'}\n${deadline ? '截止日期：' + deadline.toISOString() : ''}\n${currentWorkload !== undefined ? '当前工作负载：' + currentWorkload + '%' : ''}\n\n请分析优先级：`;

        const aiResponse = await chatCompletion(systemPrompt, userPrompt);
        const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const result = JSON.parse(jsonMatch[0]);
          logger.info(`AI优先级推荐完成: ${result.priority}`);
          return {
            type: 'priority',
            message: `建议优先级: ${result.priority}。${result.reason}`,
            confidence: Math.min(result.confidence || 0.8, 0.99),
            data: { priority: result.priority, reason: result.reason }
          };
        }
      }

      logger.warn('AI不可用，使用规则匹配进行优先级推荐');
      const text = (taskTitle + ' ' + taskDescription).toLowerCase();
      let priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' = 'MEDIUM';
      let confidence = 0.75;
      let reason = '基于任务描述分析';

      if (text.includes('紧急') || text.includes('bug') || text.includes('修复') || text.includes('崩溃')) {
        priority = 'URGENT';
        confidence = 0.95;
        reason = '任务涉及系统稳定性或关键功能修复';
      } else if (text.includes('核心') || text.includes('基础') || text.includes('架构') || text.includes('设计')) {
        priority = 'HIGH';
        confidence = 0.88;
        reason = '任务属于核心基础功能，影响后续开发';
      } else if (text.includes('文档') || text.includes('优化') || text.includes('改进')) {
        priority = 'LOW';
        confidence = 0.70;
        reason = '任务属于文档或优化类，可延后处理';
      }

      if (deadline) {
        const daysUntilDeadline = Math.ceil((deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        if (daysUntilDeadline <= 3 && priority !== 'URGENT') {
          priority = 'HIGH';
          confidence += 0.1;
          reason += '；截止日期临近';
        }
      }

      if (currentWorkload && currentWorkload > 80) {
        reason += '；当前工作负载较高，建议合理安排时间';
      }

      return {
        type: 'priority',
        message: `建议优先级: ${priority}。${reason}`,
        confidence: Math.min(confidence, 0.99),
        data: { priority, reason }
      };
    } catch (error) {
      logger.error('AI优先级推荐失败:', error);
      throw new AppError('优先级推荐失败', 500);
    }
  }

  /**
   * 智能任务分配建议
   * 基于团队成员技能和负载给出分配建议
   */
  static async suggestAssignment(
    taskTitle: string,
    taskDescription: string,
    teamMembers: Array<{ id: string; name: string; skills: string[]; currentLoad: number }>
  ): Promise<TaskSuggestion> {
    try {
      logger.info(`AI任务分配建议: ${taskTitle}`);
      
      // 模拟AI处理延迟
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const text = (taskTitle + ' ' + taskDescription).toLowerCase();
      
      // 分析任务所需技能
      const requiredSkills: string[] = [];
      if (text.includes('前端') || text.includes('react') || text.includes('ui')) {
        requiredSkills.push('前端开发', 'React');
      }
      if (text.includes('后端') || text.includes('api') || text.includes('数据库')) {
        requiredSkills.push('后端开发', 'Node.js');
      }
      if (text.includes('设计') || text.includes('ui') || text.includes('ux')) {
        requiredSkills.push('UI设计');
      }
      if (text.includes('测试') || text.includes('qa')) {
        requiredSkills.push('测试');
      }
      
      // 匹配最佳人选
      let bestMatch = teamMembers[0];
      let bestScore = 0;
      
      for (const member of teamMembers) {
        let score = 0;
        
        // 技能匹配
        for (const skill of requiredSkills) {
          if (member.skills.some(s => s.toLowerCase().includes(skill.toLowerCase()))) {
            score += 30;
          }
        }
        
        // 负载均衡（负载越低分数越高）
        score += (100 - member.currentLoad) * 0.5;
        
        if (score > bestScore) {
          bestScore = score;
          bestMatch = member;
        }
      }
      
      const confidence = Math.min(0.6 + (bestScore / 100), 0.95);
      
      return {
        type: 'assignment',
        message: `建议分配给: ${bestMatch.name}。原因: 技能匹配度高，当前负载适中。`,
        confidence,
        data: { 
          suggestedAssignee: bestMatch,
          skillMatch: requiredSkills.filter(skill => 
            bestMatch.skills.some(s => s.toLowerCase().includes(skill.toLowerCase()))
          )
        }
      };
    } catch (error) {
      logger.error('AI任务分配建议失败:', error);
      throw new AppError('任务分配建议失败', 500);
    }
  }

  /**
   * 任务风险分析
   * 分析任务潜在风险并给出建议
   */
  static async analyzeRisk(
    taskTitle: string,
    taskDescription: string,
    estimatedHours: number,
    deadline?: Date
  ): Promise<TaskSuggestion[]> {
    try {
      logger.info(`AI风险分析: ${taskTitle}`);

      if (isAIEnabled()) {
        const systemPrompt = `你是一位资深项目管理专家。请分析任务的风险，以JSON数组格式返回。
每个风险对象包含：type（deadline/priority）、message（风险描述）、confidence（0.0-1.0）
只返回JSON数组，不要有任何额外文字。`;

        const userPrompt = `任务标题：${taskTitle}\n任务描述：${taskDescription || '无'}\n预估工时：${estimatedHours}小时\n${deadline ? '截止日期：' + deadline.toISOString() : ''}\n\n请分析风险：`;

        const aiResponse = await chatCompletion(systemPrompt, userPrompt);
        const jsonMatch = aiResponse.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const result = JSON.parse(jsonMatch[0]) as TaskSuggestion[];
          logger.info(`AI风险分析完成，发现 ${result.length} 个风险`);
          return result.map(r => ({ ...r, data: r.data || { risk: '未知' } }));
        }
      }

      logger.warn('AI不可用，使用规则匹配进行风险分析');
      const risks: TaskSuggestion[] = [];
      const text = (taskTitle + ' ' + taskDescription).toLowerCase();

      if (estimatedHours > 40) {
        risks.push({
          type: 'deadline',
          message: '任务工期较长，建议拆分为多个子任务并行开发',
          confidence: 0.85,
          data: { risk: '工期过长', suggestion: '任务分解' }
        });
      }

      const highRiskKeywords = ['新技术', '未经验证', '复杂算法', '性能优化', '架构重构'];
      for (const keyword of highRiskKeywords) {
        if (text.includes(keyword)) {
          risks.push({
            type: 'priority',
            message: `任务涉及"${keyword}"，存在技术风险，建议预留缓冲时间`,
            confidence: 0.80,
            data: { risk: '技术不确定性', keyword }
          });
          break;
        }
      }

      if (deadline) {
        const daysUntilDeadline = Math.ceil((deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        const dailyHoursNeeded = estimatedHours / Math.max(daysUntilDeadline, 1);
        if (dailyHoursNeeded > 8) {
          risks.push({
            type: 'deadline',
            message: `截止日期紧张，需要每天投入${dailyHoursNeeded.toFixed(1)}小时，建议调整计划`,
            confidence: 0.90,
            data: { risk: '时间不足', dailyHoursNeeded }
          });
        }
      }

      if (text.includes('依赖') || text.includes('前置')) {
        risks.push({
          type: 'priority',
          message: '任务存在外部依赖，建议提前确认依赖方进度',
          confidence: 0.75,
          data: { risk: '外部依赖' }
        });
      }

      if (risks.length === 0) {
        risks.push({
          type: 'priority',
          message: '风险较低，按计划执行即可',
          confidence: 0.85,
          data: { risk: '低风险' }
        });
      }

      return risks;
    } catch (error) {
      logger.error('AI风险分析失败:', error);
      throw new AppError('风险分析失败', 500);
    }
  }
}
