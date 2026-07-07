const http = require('http');

function request(path) {
  return new Promise((resolve, reject) => {
    http.get(`http://localhost:3001${path}`, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          resolve(data);
        }
      });
    }).on('error', reject);
  });
}

async function main() {
  console.log('=== 测试搜索 ===');
  const search = await request('/api/restaurants?page=1&pageSize=10&keyword=沙野');
  console.log('搜索结果数:', search?.list?.length ?? 0);

  console.log('\n=== 测试区域筛选 ===');
  const district = await request('/api/restaurants?page=1&pageSize=10&district=惠城区');
  console.log('惠城区结果数:', district?.list?.length ?? 0);

  console.log('\n=== 测试详情 ===');
  const detail = await request('/api/restaurants/hz-001');
  console.log('详情:', detail?.id, detail?.name);
}

main().catch(console.error);
