'use client';

import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { X, Maximize2, Minimize2, Monitor, Smartphone, Tablet, RotateCcw } from 'lucide-react';

interface PreviewFile {
  filename: string;
  code: string;
}

interface CodePreviewProps {
  code: string;
  filename?: string;
  files?: PreviewFile[];
  onClose?: () => void;
}

type DeviceType = 'desktop' | 'tablet' | 'mobile';

const deviceWidths: Record<DeviceType, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '375px',
};

function buildPreviewHtml(mainCode: string, allFiles: PreviewFile[] | undefined): string {
  const isHtml =
    mainCode.trim().toLowerCase().startsWith('<!doctype') ||
    mainCode.trim().toLowerCase().startsWith('<html');

  if (!isHtml) {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Preview</title>
<style>body{margin:0;padding:16px;font-family:system-ui,sans-serif;}</style>
</head>
<body>
<pre style="white-space:pre-wrap;word-break:break-all;">${mainCode.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
</body>
</html>`;
  }

  let html = mainCode;

  // 收集所有 CSS 和 JS 文件
  const cssFiles = (allFiles || []).filter((f) => f.filename.toLowerCase().endsWith('.css'));
  const jsFiles = (allFiles || []).filter((f) => f.filename.toLowerCase().endsWith('.js'));

  // 移除外部样式引用
  html = html.replace(/<link[^>]*rel=["']stylesheet["'][^>]*href=["'][^"']*["'][^>]*>/gi, '');
  // 移除外部脚本引用
  html = html.replace(/<script[^>]*src=["'][^"']*["'][^>]*>[\s\S]*?<\/script>/gi, '');
  // 移除空 style/script 标签
  html = html.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');

  // 内联 CSS 到 <head>
  if (cssFiles.length > 0) {
    const cssInline = cssFiles
      .map((f) => `/* ===== ${f.filename} ===== */\n${f.code}`)
      .join('\n\n');
    const styleTag = `<style>\n${cssInline}\n</style>`;

    if (html.includes('</head>')) {
      html = html.replace('</head>', `${styleTag}\n</head>`);
    } else if (html.includes('<head>')) {
      html = html.replace('<head>', `<head>\n${styleTag}`);
    } else {
      html = html.replace('<html>', `<html><head>${styleTag}</head>`);
    }
  }

  // 内联 JS 到 </body> 前
  if (jsFiles.length > 0) {
    const jsInline = jsFiles
      .map((f) => `/* ===== ${f.filename} ===== */\n${f.code}`)
      .join('\n\n');
    const scriptTag = `<script>\n${jsInline}\n</script>`;

    if (html.includes('</body>')) {
      html = html.replace('</body>', `${scriptTag}\n</body>`);
    } else {
      html = html + '\n' + scriptTag;
    }
  }

  return html;
}

export function CodePreview({ code, filename, files, onClose }: CodePreviewProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [device, setDevice] = useState<DeviceType>('desktop');
  const [iframeKey, setIframeKey] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const isHtml =
    filename?.toLowerCase().endsWith('.html') ||
    code.trim().toLowerCase().startsWith('<!doctype') ||
    code.trim().toLowerCase().startsWith('<html');

  const htmlContent = useMemo(() => buildPreviewHtml(code, files), [code, files, iframeKey]);

  const refresh = () => setIframeKey((k) => k + 1);

  useEffect(() => {
    if (iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        doc.write(htmlContent);
        doc.close();
      }
    }
  }, [htmlContent]);

  const containerClasses = isFullscreen
    ? 'fixed inset-0 z-[100] bg-slate-900 flex flex-col'
    : 'bg-slate-900/90 backdrop-blur-lg rounded-xl border border-white/10 overflow-hidden flex flex-col';

  return (
    <div className={containerClasses}>
      {/* 工具栏 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-slate-800/50">
        <div className="flex items-center gap-2">
          <span className="text-white text-sm font-medium">{filename || '代码预览'}</span>
          {files && files.length > 1 && (
            <span className="px-2 py-0.5 bg-blue-500/20 text-blue-300 text-xs rounded-full">
              已内联 {files.length} 个文件
            </span>
          )}
          {!isHtml && (
            <span className="px-2 py-0.5 bg-yellow-500/20 text-yellow-300 text-xs rounded-full">
              非 HTML 文件
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* 设备切换 */}
          <div className="flex items-center bg-white/5 rounded-lg p-1 mr-2">
            <button
              onClick={() => setDevice('desktop')}
              className={`p-1.5 rounded transition-colors ${device === 'desktop' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-white'}`}
              title="桌面端"
            >
              <Monitor className="w-4 h-4" />
            </button>
            <button
              onClick={() => setDevice('tablet')}
              className={`p-1.5 rounded transition-colors ${device === 'tablet' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-white'}`}
              title="平板"
            >
              <Tablet className="w-4 h-4" />
            </button>
            <button
              onClick={() => setDevice('mobile')}
              className={`p-1.5 rounded transition-colors ${device === 'mobile' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-white'}`}
              title="手机"
            >
              <Smartphone className="w-4 h-4" />
            </button>
          </div>

          {/* 刷新 */}
          <button
            onClick={refresh}
            className="p-2 text-gray-400 hover:text-white transition-colors"
            title="刷新预览"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* 全屏切换 */}
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-2 text-gray-400 hover:text-white transition-colors"
            title={isFullscreen ? '退出全屏' : '全屏预览'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* 关闭 */}
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-red-400 transition-colors"
              title="关闭预览"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 预览区域 */}
      <div className="flex-1 overflow-auto bg-slate-950 flex justify-center">
        <div
          className="h-full transition-all duration-300"
          style={{ width: deviceWidths[device], maxWidth: '100%' }}
        >
          <iframe
            ref={iframeRef}
            className="w-full h-full border-0 bg-white"
            sandbox="allow-scripts allow-same-origin allow-popups allow-modals"
            title="code-preview"
          />
        </div>
      </div>

      {/* 状态栏 */}
      <div className="px-4 py-2 border-t border-white/10 bg-slate-800/50 flex items-center justify-between text-xs text-gray-500">
        <span>
          {device === 'desktop' ? '桌面端预览' : device === 'tablet' ? '平板预览 (768px)' : '手机预览 (375px)'}
        </span>
        <span>iframe 安全沙箱模式</span>
      </div>
    </div>
  );
}
