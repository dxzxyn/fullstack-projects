
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3002;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>部署成功</title>
  <style>
    body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #f0f2f5; }
    .container { max-width: 800px; margin: 0 auto; background: white; padding: 40px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
    h1 { color: #10b981; }
    .info { margin: 20px 0; color: #666; }
    .url { background: #f3f4f6; padding: 10px; border-radius: 5px; font-family: monospace; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <h1>✅ 部署成功！</h1>
    <p class="info">项目已通过工作流成功部署</p>
    <div class="url">http://localhost:${PORT}</div>
    <p class="info">部署时间: ${new Date().toLocaleString()}</p>
  </div>
</body>
</html>
  `);
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}/`);
});
