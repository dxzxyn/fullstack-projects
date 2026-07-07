import fs from 'fs/promises';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

// 项目根目录
const PROJECTS_ROOT = path.join(process.cwd(), '..', 'generated-projects');

export interface ProjectStructure {
  name: string;
  type: 'react' | 'vue' | 'node' | 'next' | 'static';
  files: {
    path: string;
    content: string;
  }[];
}

export class ProjectFileService {
  // 确保项目目录存在
  static async ensureProjectDir(projectId: string): Promise<string> {
    const projectPath = path.join(PROJECTS_ROOT, projectId);
    await fs.mkdir(projectPath, { recursive: true });
    return projectPath;
  }

  // 写入文件
  static async writeFile(projectId: string, filePath: string, content: string): Promise<void> {
    const projectPath = await this.ensureProjectDir(projectId);
    const fullPath = path.join(projectPath, filePath);
    
    // 确保目录存在
    const dir = path.dirname(fullPath);
    await fs.mkdir(dir, { recursive: true });
    
    // 写入文件
    await fs.writeFile(fullPath, content, 'utf-8');
    console.log(`[ProjectFileService] 写入文件: ${fullPath}`);
  }

  // 批量写入文件
  static async writeFiles(projectId: string, files: { path: string; content: string }[]): Promise<void> {
    for (const file of files) {
      await this.writeFile(projectId, file.path, file.content);
    }
  }

  // 读取文件
  static async readFile(projectId: string, filePath: string): Promise<string> {
    const projectPath = path.join(PROJECTS_ROOT, projectId);
    const fullPath = path.join(projectPath, filePath);
    return fs.readFile(fullPath, 'utf-8');
  }

  // 获取项目文件列表
  static async getProjectFiles(projectId: string): Promise<string[]> {
    const projectPath = path.join(PROJECTS_ROOT, projectId);
    
    try {
      const files: string[] = [];
      await this.walkDir(projectPath, '', files);
      return files;
    } catch (error) {
      return [];
    }
  }

  // 递归遍历目录
  private static async walkDir(dir: string, basePath: string, files: string[]): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relativePath = path.join(basePath, entry.name);
      
      if (entry.isDirectory()) {
        // 跳过 node_modules 和 .git
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist' || entry.name === 'build') {
          continue;
        }
        await this.walkDir(fullPath, relativePath, files);
      } else {
        files.push(relativePath);
      }
    }
  }

  // 初始化 React 项目
  static async initReactProject(projectId: string, projectName: string): Promise<void> {
    const projectPath = await this.ensureProjectDir(projectId);
    
    // 创建 package.json
    const packageJson = {
      name: projectName,
      private: true,
      version: '0.0.0',
      type: 'module',
      scripts: {
        dev: 'vite',
        build: 'vite build',
        preview: 'vite preview'
      },
      dependencies: {
        react: '^18.2.0',
        'react-dom': '^18.2.0',
        'react-router-dom': '^6.20.0'
      },
      devDependencies: {
        '@types/react': '^18.2.43',
        '@types/react-dom': '^18.2.17',
        '@vitejs/plugin-react': '^4.2.1',
        vite: '^5.0.8'
      }
    };
    
    await this.writeFile(projectId, 'package.json', JSON.stringify(packageJson, null, 2));
    
    // 创建 vite.config.js
    const viteConfig = `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 0, // 自动分配端口
    host: true
  }
})`;
    
    await this.writeFile(projectId, 'vite.config.js', viteConfig);
    
    // 创建 index.html
    const indexHtml = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/vite.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${projectName}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>`;
    
    await this.writeFile(projectId, 'index.html', indexHtml);
    
    // 创建 src/main.jsx
    const mainJsx = `import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)`;
    
    await this.writeFile(projectId, 'src/main.jsx', mainJsx);
    
    // 创建 src/index.css
    const indexCss = `* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}`;
    
    await this.writeFile(projectId, 'src/index.css', indexCss);
    
    console.log(`[ProjectFileService] React项目初始化完成: ${projectPath}`);
  }

  // 安装依赖
  static async installDependencies(projectId: string): Promise<{ success: boolean; output: string }> {
    const projectPath = path.join(PROJECTS_ROOT, projectId);
    
    try {
      console.log(`[ProjectFileService] 开始安装依赖: ${projectPath}`);
      const { stdout, stderr } = await execAsync('npm install', { 
        cwd: projectPath,
        timeout: 120000 // 2分钟超时
      });
      
      const output = stdout + (stderr ? '\n' + stderr : '');
      console.log(`[ProjectFileService] 依赖安装完成`);
      
      return { success: true, output };
    } catch (error: any) {
      console.error(`[ProjectFileService] 依赖安装失败:`, error);
      return { 
        success: false, 
        output: error.stdout + '\n' + error.stderr + '\n' + error.message 
      };
    }
  }

  // 构建项目
  static async buildProject(projectId: string): Promise<{ success: boolean; output: string }> {
    const projectPath = path.join(PROJECTS_ROOT, projectId);
    
    try {
      console.log(`[ProjectFileService] 开始构建项目: ${projectPath}`);
      const { stdout, stderr } = await execAsync('npm run build', { 
        cwd: projectPath,
        timeout: 120000
      });
      
      const output = stdout + (stderr ? '\n' + stderr : '');
      console.log(`[ProjectFileService] 项目构建完成`);
      
      return { success: true, output };
    } catch (error: any) {
      console.error(`[ProjectFileService] 项目构建失败:`, error);
      return { 
        success: false, 
        output: error.stdout + '\n' + error.stderr + '\n' + error.message 
      };
    }
  }
}
