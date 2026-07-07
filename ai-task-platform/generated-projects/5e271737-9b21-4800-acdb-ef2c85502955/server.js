const http = require('http');

const logs = [];
const originalLog = console.log;
console.log = function(...args) {
  logs.push(args.join(' '));
  originalLog.apply(console, args);
};

const originalError = console.error;
console.error = function(...args) {
  logs.push('[ERROR] ' + args.join(' '));
  originalError.apply(console, args);
};

// 运行所有代码文件
try { require('./utils.js'); } catch (err) { logs.push('[执行错误] ' + err.message); }

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  const output = logs.length === 0
    ? '<p style="color:#999;font-style:italic;">暂无输出</p>'
    : '<pre style="background:#1e1e1e;color:#d4d4d4;padding:16px;border-radius:6px;overflow-x:auto;line-height:1.5;">' + logs.join('\n').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</pre>';
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>执行结果</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,monospace;padding:20px;background:#f5f5f5;}.container{max-width:900px;margin:0 auto;background:white;border-radius:8px;padding:24px;box-shadow:0 2px 8px rgba(0,0,0,0.1);}h1{margin-top:0;color:#333;}</style></head><body><div class="container"><h1>代码执行结果</h1>' + output + '</div></body></html>';
  res.end(html);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('Server running on port ' + PORT);
});
