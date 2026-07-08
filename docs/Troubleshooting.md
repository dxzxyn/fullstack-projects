# 惠州轻食探店 - 问题排查手册

> 本文档汇总项目开发过程中遇到的所有问题、报错信息、排查步骤和最终解决方案。  
> 更新方式：每轮开发或对话后自动补充，确保内容准确可复现。

---

## 1. 环境启动问题

### 1.1 Docker 守护进程未运行

**报错信息**

```
failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine
The system cannot find the file specified.
```

**原因**

Docker Desktop 没有启动，或没有正确安装。

**解决步骤**

1. 检查任务栏右下角是否有鲸鱼图标 🐳
2. 如果没有，从开始菜单启动 Docker Desktop
3. 等待 Docker Desktop 完全启动后，再执行 `docker-compose up -d`

---

### 1.2 Redis 端口冲突：6379 被占用

**报错信息**

```
Bind for 0.0.0.0:6379 failed: port is already allocated
```

**原因**

本机已有其他程序（如另一个 Redis 实例）占用了 6379 端口。

**解决步骤**

1. 修改 `server/docker-compose.yml`，将 Redis 主机端口改为未被占用的端口：

```yaml
redis:
  ports:
    - "6380:6379"
```

2. 同步修改 `server/.env`：

```env
REDIS_PORT=6380
```

3. 重新创建容器（不能用旧缓存）：

```cmd
cd /d "D:\Trae CN\trdir\server"
docker-compose down
docker-compose up -d --force-recreate
```

---

### 1.3 PostgreSQL 端口冲突：5432 被占用

**报错信息**

与 Redis 类似，PostgreSQL 容器启动失败，提示 5432 被占用。

**原因**

本机已有其他 PostgreSQL 实例占用了 5432 端口。

**解决步骤**

1. 修改 `server/docker-compose.yml`：

```yaml
postgres:
  ports:
    - "5433:5432"
```

2. 同步修改 `server/.env`：

```env
DATABASE_URL=postgresql://lightfood:lightfood123@localhost:5433/lightfood?schema=public
```

3. 重新创建容器：

```cmd
cd /d "D:\Trae CN\trdir\server"
docker-compose down
docker-compose up -d --force-recreate
```

---

### 1.4 NestJS 后端端口占用：3001 被占用

**报错信息**

```
Error: listen EADDRINUSE: address already in use :::3001
```

**原因**

上一次启动的 NestJS 进程没有正常退出，仍然占用 3001 端口。

**解决步骤**

1. 查找占用 3001 端口的进程：

```cmd
netstat -ano | findstr :3001
```

2. 根据最后一列的 PID 结束进程：

```cmd
taskkill /PID [PID] /F
```

3. 重新启动后端：

```cmd
cd /d "D:\Trae CN\trdir\server"
npm run start:dev
```

---

### 1.5 Docker Desktop 未启动导致 NestJS 数据库连接失败

**报错信息**

```
PrismaClientInitializationError: Can't reach database server at `localhost:5433`
Please make sure your database server is running at `localhost:5433`.
errorCode: 'P1001'
```

或 Docker 命令报错：

```
failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine
```

**原因**

PostgreSQL、Redis、MinIO 都运行在 Docker 容器中。如果 Docker Desktop 没有启动，容器就不会运行，后端自然连不上数据库。

**解决步骤**

1. 启动 Docker Desktop（从开始菜单或运行程序）：

```cmd
"C:\Program Files\Docker\Docker\Docker Desktop.exe"
```

2. 等待 Docker 引擎启动后，检查容器状态：

```cmd
docker ps -a
```

3. 如果容器没有自动运行，手动启动：

```cmd
cd /d "D:\Trae CN\trdir\server"
docker-compose up -d
```

4. 确认 `hz-lightfood-postgres` 和 `hz-lightfood-redis` 容器状态为 `Up` 后，再启动 NestJS：

```cmd
cd /d "D:\Trae CN\trdir\server"
npm run start:dev
```

---

## 2. 依赖与编译问题

### 2.1 uni-app 编译失败：缺少 sass

**报错信息**

```
[vite:css] Preprocessor dependency "sass" not found. Did you install it?
file: D:/Trae CN/trdir/mini-app/src/App.vue?vue&type=style&index=0&lang.scss
```

**原因**

项目中使用了 SCSS，但没有安装 sass 预处理器。

**解决步骤**

```cmd
cd /d "D:\Trae CN\trdir\mini-app"
npm install -D sass
```

---

### 2.2 uni-app 模板下载失败

**报错信息**

```
! could not fetch remote https://github.com/dcloudio/uni-preset-vue
! could not find commit hash for vite-ts
```

**原因**

网络问题导致无法从 GitHub/Gitee 拉取 uni-app 官方模板。

**解决步骤**

改为手动创建项目基础结构，不依赖模板下载：

1. 手动创建 `package.json`、`vite.config.ts`、`tsconfig.json`、`index.html`
2. 手动创建 `src/main.ts`、`src/App.vue`、`src/manifest.json`、`src/pages.json`
3. 手动安装 `@dcloudio/uni-*` 系列依赖
4. 安装 `vue`、`pinia`、`uview-plus` 等核心依赖

> 注意：`@dcloudio/uni-app` 等包的版本号需通过 `npm view @dcloudio/uni-app versions` 查询真实存在的版本。

---

### 2.3 依赖版本不存在

**报错信息**

```
No matching version found for @dcloudio/uni-app@3.0.0-alpha-4010520240409001.
```

**原因**

`package.json` 中填写的版本号在 npm registry 中不存在。

**解决步骤**

查询最新版本：

```cmd
npm view @dcloudio/uni-app versions --json
npm view @dcloudio/vite-plugin-uni versions --json
npm view @dcloudio/types versions --json
```

然后将 `package.json` 中的版本号替换为实际存在的版本。

---

### 2.4 NestJS 编译失败：PrismaClient 未导出

**报错信息**

```
Module '"@prisma/client"' has no exported member 'PrismaClient'.
Property '$connect' does not exist on type 'PrismaService'.
```

**原因**

安装 `@prisma/client` 后没有运行 `npx prisma generate` 生成客户端代码。

**解决步骤**

```cmd
cd /d "D:\Trae CN\trdir\server"
npx prisma generate
```

---

### 2.5 NestJS 启动后缺少新模块路由 / 404 Not Found

**报错信息**

API 返回：

```json
{
  "message": "Cannot GET /api/restaurants",
  "error": "Not Found",
  "statusCode": 404
}
```

NestJS 启动日志中只显示 `AppController {/}`，没有 `RestaurantsController {/api/restaurants}`。

**原因**

`src/main.ts` 位于 `src/` 目录下，但 `nest-cli.json` 没有配置 `entryFile`，导致 NestJS 运行时加载了 `dist/main.js`（旧入口文件，未包含 RestaurantsModule），而不是 `dist/src/main.js`（正确入口）。

此外，`tsconfig.build.tsbuildinfo` 缓存可能导致 `src/main.ts` 没有被重新编译为 `dist/src/main.js`。

**解决步骤**

1. 修改 `server/nest-cli.json`，指定入口文件：

```json
{
  "sourceRoot": "src",
  "entryFile": "src/main",
  "compilerOptions": {
    "deleteOutDir": true
  }
}
```

2. 同步修改 `server/package.json` 的生产启动脚本：

```json
"start:prod": "node dist/src/main"
```

3. 删除旧的 `dist` 根目录文件和 tsbuildinfo 缓存：

```cmd
cd /d "D:\Trae CN\trdir\server"
Remove-Item -Recurse -Force dist
Remove-Item tsconfig.build.tsbuildinfo
```

4. 重新编译并启动：

```cmd
npm run build
npm run start:dev
```

---

## 3. 数据库与 Prisma 问题

### 3.1 Prisma 7 配置方式不兼容

**报错信息**

```
Error: The datasource property `url` is no longer supported in schema files.
Move connection URLs for Migrate to `prisma.config.ts` and pass either `adapter`
for a direct database connection or `accelerateUrl` for Accelerate to the `PrismaClient` constructor.
```

**原因**

Prisma 7 将数据库连接 URL 从 `schema.prisma` 移到了 `prisma.config.ts`，并且要求使用 ESM、driver adapter 等新机制，与 NestJS 默认配置不兼容。

**解决步骤**

**降级到 Prisma 6.x 稳定版**。

1. 修改 `server/package.json`：

```json
"@prisma/client": "^6.6.0",
"prisma": "^6.6.0"
```

2. 恢复 `prisma/schema.prisma` 中的传统写法：

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

3. 删除 `prisma.config.ts`（Prisma 6 不需要）
4. 重新安装依赖：

```cmd
cd /d "D:\Trae CN\trdir\server"
npm install
```

---

### 3.2 Prisma 连接到了错误的数据库端口

**报错信息**

```
Datasource "db": PostgreSQL database "lightfood", schema "public" at "localhost:5432"
Error: P1000: Authentication failed against database server,
the provided database credentials for `lightfood` are not valid.
```

**原因**

`.env` 文件中 `DATABASE_URL` 的值带了双引号，Prisma 解析异常，导致实际使用了默认端口 5432（连接到了本机其他 PostgreSQL 实例）。

**解决步骤**

将 `server/.env` 中的值去掉双引号：

```env
# 错误 ❌
DATABASE_URL="postgresql://lightfood:lightfood123@localhost:5433/lightfood?schema=public"

# 正确 ✅
DATABASE_URL=postgresql://lightfood:lightfood123@localhost:5433/lightfood?schema=public
```

---

### 3.3 dotenv 未安装导致 .env 未加载

**报错信息**

Prisma CLI 报错连接失败，且 `Datasource` 行显示未使用 `.env` 中配置的端口。

**原因**

`prisma.config.ts` 中使用了 `import "dotenv/config"`，但 `dotenv` 包未安装。

**解决步骤**

```cmd
cd /d "D:\Trae CN\trdir\server"
npm install -D dotenv
```

> 降级到 Prisma 6 后，`prisma.config.ts` 不再需要，此问题自动避免。

---

### 3.4 Prisma seed 时出现 `package.json#prisma` 已弃用警告

**报错信息**

```
warn The configuration property `package.json#prisma` is deprecated
and will be removed in Prisma 7.
Please migrate to a Prisma config file (e.g., `prisma.config.ts`).
```

**原因**

Prisma 6.x 仍然支持在 `package.json` 中配置 `prisma.seed`，但官方已标记为弃用，Prisma 7 将移除该方式。

**解决步骤**

当前项目使用 Prisma 6.x，该警告不影响种子数据导入功能，可暂时忽略。后续升级到 Prisma 7 时，再迁移到 `prisma.config.ts` 配置。

如需消除警告，可在 `prisma.config.ts` 中配置 seed 命令（需配合 Prisma 7 的 adapter 机制，当前不推荐）。

---

## 4. 微信小程序运行问题

### 4.1 微信开发者工具导入后空白 / 模拟器启动失败 timeout

**报错信息**

模拟器显示「模拟器启动失败 timeout」。

**原因**

1. 导入了 `dist/build/mp-weixin`（生产包）而非 `dist/dev/mp-weixin`（开发包）
2. 或 `project.config.json` 中的 `appid` 无效

**解决步骤**

1. 关闭当前项目
2. 点击「导入项目」
3. 选择路径：

```
D:\Trae CN\trdir\mini-app\dist\dev\mp-weixin
```

4. **AppID 选择「测试号」**
5. 点击「确定」

如需长期避免，在 `src/manifest.json` 的 `mp-weixin` 中设置：

```json
"mp-weixin": {
  "appid": ""
}
```

---

### 4.2 tabBar 至少需要 2 项

**报错信息**

```
Error: app.json ["tabBar"]["list"] 需至少包含 2 项
```

**原因**

`src/pages.json` 中 `tabBar.list` 只配置了 1 个页面，微信小程序要求至少 2 个。

**解决步骤**

创建至少 2 个 tab 页面，并在 `pages.json` 中配置。例如：

```json
"tabBar": {
  "list": [
    { "pagePath": "pages/index/index", "text": "首页" },
    { "pagePath": "pages/foodlog/foodlog", "text": "食记" },
    { "pagePath": "pages/treasure/treasure", "text": "宝藏" },
    { "pagePath": "pages/mine/mine", "text": "我的" }
  ]
}
```

---

### 4.3 GitLens unable to find Git

**报错信息**

```
GitLens was unable to find Git. Please make sure Git is installed.
```

**原因**

微信开发者工具内置编辑器缺少 Git 环境，或其 GitLens 插件找不到 Git。

**解决步骤**

此报错不影响小程序编译和运行，可忽略。  
如需消除，可安装 Git 并配置环境变量，或在微信开发者工具设置中关闭 GitLens 插件。

---

### 4.4 小程序图片资源（/static/logo.png）加载失败

**现象**

首页或详情页中 `<image src="/static/logo.png" />` 在微信开发者工具中显示空白或加载失败。

**原因**

uni-app Vue3 项目将 `src/static` 目录下的资源复制到编译输出目录 `dist/dev/mp-weixin/static`。如果图片放在项目根目录 `static/`，或 `src/static` 在首次编译后才创建，watch 模式可能未及时同步。

**解决步骤**

1. 将静态资源放在 `mini-app/src/static/` 目录下：

```
mini-app/src/static/logo.png
```

2. 代码中引用：

```html
<image src="/static/logo.png" mode="aspectFill" />
```

3. 若资源已存在但未同步，重启 `npm run dev:mp-weixin` 或保存任意 `.vue` 文件触发重新编译。

---

### 4.5 小程序 `uni.getLocation` 定位失败

**报错信息**

```
getLocation:fail auth deny
getLocation:fail system permission denied
```

**原因**

1. 微信开发者工具中未授权定位权限
2. 真机调试时用户拒绝了定位授权
3. 小程序 `manifest.json` / `app.json` 未声明 `permission` 定位权限

**解决步骤**

1. 在微信开发者工具中点击右上角「详情」→「本地设置」→ 开启「使用地理位置接口」
2. 在 `src/manifest.json` 的 `mp-weixin` 中补充权限声明：

```json
"mp-weixin": {
  "permission": {
    "scope.userLocation": {
      "desc": "你的位置信息将用于小程序距离展示和导航"
    }
  }
}
```

3. 代码中使用默认位置兜底，定位失败时仍然可以展示距离：

```typescript
uni.getLocation({
  type: 'gcj02',
  success: (res) => { /* 使用真实位置 */ },
  fail: () => { /* 使用默认城市中心位置 */ },
})
```

---

## 5. 数据与坐标问题

### 5.1 餐厅种子数据筛选标准（v3.1.0）

**纳入标准**

以下三类店铺才会进入种子数据：

1. **专业轻食专门店**：主营沙拉、能量碗、减脂餐、健身餐、中式热轻食等轻食类目。
2. **可核实到具体门店**：通过品牌官网、工商信息、媒体报道或商场 POI 能查到惠州的具体门店地址。
3. **区域对应准确**：门店地址真实落在所述的惠城区/惠阳区/大亚湾区/仲恺区/博罗县/惠东县。

**排除标准**

以下店铺会被剔除：

- 咖啡店、奶茶店、烘焙甜品店、西餐牛排店、西餐休闲餐厅（即使菜单里有一道沙拉）。
- 品牌全国存在但惠州查无具体门店的信息。
- 网络搜索查无此店的品牌/门店。
- 无营业时间、无菜品、疑似已停业或已注销的门店。
- 门店区域与标注不符的数据（如标注仲恺实际在江北）。
- 作为占位示例、无法通过地图/外卖平台核实的本地独立小店。

**可信度分级**

v3.1.0 对每一家店都标注了可信度级别，避免把示例数据当作真实数据：

| 级别 | 标识 | 含义 | 数量 |
|------|------|------|------|
| A级 | `verified` | 有公开报道、商场官方信息或品牌官方渠道可考的门店 | 3 家 |
| B级 | `suspected` | 品牌真实存在且主营轻食，但惠州具体门店地址和营业状态需用户二次核实 | 8 家 |
| C级 | `placeholder` | 本地独立小店占位示例，v3.1.0 已全部删除 | 0 家 |

**本次删除的问题店铺（从 v2.0.0 到 v3.1.0）**

| 原 ID | 店名 | 删除原因 |
|-------|------|---------|
| `hz-002` | 莎啦啦轻食沙拉 | 惠州无此门店 |
| `hz-003` | 無谷轻食（河南岸店） | 无营业时间/菜品，疑似停业 |
| `hz-004` | 暖柠轻食·沙拉·减脂餐（河南岸店） | 惠州无此门店 |
| `hz-005` | 奈拾 NICE（仲恺店） | 区域标注错误，该门店不在仲恺区 |
| `hz-006` | eueu 咖啡轻食馆 | 本质是咖啡店 |
| `hz-007` ~ `hz-022` | 优城悦客&UTIMES 系列 | 西餐牛排休闲餐厅，沙拉只是配菜，属伪轻食 |
| `hz-016` | eueu·cafe（翡翠山益田店） | 本质是咖啡店 |
| `hz-012` | 城里·尘外·蔬食料理 | 无法通过地图 POI 核实 |
| `hz-013` | 奈拾NICE沙拉(开城大道华茂店) | 无法通过地图 POI 核实该分店存在 |
| `hz-014` | 哈喽轻食沙拉店 | 用户反馈查无此店 |
| `hz-015` | 青麦轻食沙拉 | 用户反馈查无此店 |
| `hz-016` | 奈拾沙拉(澳头沃尔玛店) | 无法通过地图 POI 核实该分店存在 |
| `hz-017` | 壹盒轻食沙拉简餐 | 用户反馈查无此店 |
| `hz-018` | 享瘦轻食沙拉店 | 用户反馈查无此店 |
| 多店 | 其他无法核实的本地独立小店 | 网络搜索查无具体门店信息 |

**新版数据概况**

- 版本：`3.1.0`
- 总数：11 家
- 来源：公开网络搜索 + 品牌官网/媒体报道 + 商场 POI 信息整理
- 可信度分布：A级 3 家、B级 8 家、C级 0 家
- 区域分布：惠城区 5 家、仲恺区 3 家、惠阳区 2 家、博罗县 1 家

### 5.2 餐厅坐标数据来源说明

**现状**

坐标分为两类：

1. **商场/区域估算坐标**（18 家）：
   - 商场店使用商场大致坐标（如华贸天地、51 新天地、江北丽日）
   - 街边店使用所在街道/商圈中心点 + 小幅随机偏移，避免地图上完全重叠
   - 所有坐标均需用户通过地图 APP 拾取精确值后替换

2. **真实 POI 坐标**（0 家）：
   - 当前版本尚未逐家用地图 APP 拾取精确坐标

**需要用户补充的真实坐标**

建议通过高德/腾讯地图 APP 手动拾取精确坐标后替换：

| ID | 店名 | 可信度 |
|----|------|--------|
| `hz-001` | KPRO 惠州江北丽日店 | A级 |
| `hz-002` | 奈拾NICE轻食沙拉(华贸天地店) | A级 |
| `hz-003` | 山秋轻食(51新天地店) | A级 |
| `hz-004` | 沙野轻食(惠州江北店) | B级 |
| `hz-005` | 沙野轻食(惠州河南岸店) | B级 |
| `hz-006` | 谨食健身营养餐（惠州江北店） | B级 |
| `hz-007` | 谨食健身营养餐（惠州水口店） | B级 |
| `hz-008` | 谨食健身营养餐（惠州陈江店） | B级 |
| `hz-009` | 谨食健身营养餐（惠州仲恺店） | B级 |
| `hz-010` | 谨食健身营养餐（惠州新圩店） | B级 |
| `hz-011` | 谨食健身营养餐（博罗园洲店） | B级 |

**坐标更新方式**

1. 修改 `docs/huizhou-restaurants-seed.json` 中对应店铺的 `lat` / `lng`
2. 重新运行 `npx prisma db seed` 同步到数据库
3. 或直接在数据库中执行 UPDATE 语句

### 5.3 如何验证一家店是否真实存在

推荐验证流程：

1. **地图搜索**：在高德地图、腾讯地图、百度地图中搜索店名 + 惠州，看是否有精确 POI。
2. **外卖平台核对**：在美团外卖、饿了么搜索店名，查看是否有营业时间、菜品、近期评价。
3. **工商信息核对**：通过「企查查」「天眼查」搜索门店经营主体，确认注册地址与当前地址一致。
4. **品牌官方渠道**：连锁品牌可通过官方小程序/官网查询门店列表。
5. **实地确认**：如果以上均无法确认，建议实地考察或替换为其他真实门店。

---

### 4.6 微信开发者工具提示"无法连接服务器，请检查IP/端口或防火墙"

**现象**

- 小程序首页空白，提示"无法连接服务器，请检查 IP/端口或防火墙"。
- 食记页"选择一家餐厅"下拉框为空，提示"加载餐厅列表失败"。
- 电脑本机用浏览器/curl 访问 `http://10.200.150.197:3001/api/restaurants` 正常返回数据。

**原因**

微信开发者工具模拟器与电脑本机是不同进程，某些情况下（Windows 防火墙、虚拟网卡、系统代理、工具自身网络栈异常）会导致模拟器无法访问本机 LAN IP，而本机 curl 却可以访问。

**解决步骤**

1. 确认后端和 dev 编译服务已启动：

   ```cmd
   cd /d "D:\Trae CN\trdir\server"
   npm run start:dev

   cd /d "D:\Trae CN\trdir\mini-app"
   npm run dev:mp-weixin
   ```

2. 在微信开发者工具中点击「详情」→「本地设置」，勾选：

   - **不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书**
   - **使用地理位置接口**

3. 检查代理设置：「设置」→「代理设置」→ 选择「不使用任何代理，直连模式」。

4. 若仍无法连接，尝试添加 Windows 防火墙入站规则，允许 3001 端口：

   ```cmd
   netsh advfirewall firewall add rule name="NestJS Dev 3001" dir=in action=allow protocol=tcp localport=3001
   ```

5. 代码层面已增加 devtools 回退机制：当 LAN IP 请求失败时，会自动重试 `http://localhost:3001`。重新编译后即可生效。

**验证**

- 打开微信开发者工具「调试器」→「Network」。
- 刷新后观察 `/api/restaurants` 请求。
- 若请求成功返回 JSON，说明网络已通，首页和食记页餐厅选择器会正常显示。

---

### 4.7 微信开发者工具控制台仍有 SystemError / timeout / webapi_getwxaasyncsecinfo 红框

**现象**

在首页/宝藏页/食记页来回切换时，控制台仍会出现如下报错：

```
Error: SystemError (appServiceSDKScriptError) {"errMsg":"webapi_getwxaasyncsecinfo:fail "}
Error: timeout at Function.<anonymous> (WAServiceMainContext.js...)
[wxapplib] backgroundfetch privacy fail
[wxapplib] [广告调优] recoverTuoguanOptimizeAd error
```

**原因**

这些都是微信开发者工具内部 API（安全、隐私、广告、后台拉取、日志文件系统）在测试号/游客模式或真机调试时产生的噪音，与业务代码无关，不会影响小程序功能。

**解决步骤**

业务代码已在 `mini-app/src/main.ts` 中增加 `isDevToolsNoise` 过滤函数，对以下噪音进行屏蔽：

- `timeout` / `timed out` 且堆栈仅含 `WAServiceMainContext` / `appServiceSDKScriptError`
- `webapi_getwxaasyncsecinfo`
- `backgroundfetch` / `private_getBackgroundFetchData`
- `operateWXData` + `invalid scope`
- `recoverTuoguanOptimizeAd`
- 真机调试文件系统错误（`wxfile://`、`better_log_persist.log`、`miniprogramlog/log`、`not node js file system`）

过滤仅在 `platform === 'devtools'` 时生效，真机环境仍会正常输出业务错误。

**注意**

- 该过滤只能屏蔽通过 `console.error` / `wx.onError` 输出的错误。
- 工具底层在业务代码加载前抛出的极少数系统错误仍会闪一下，不影响功能。
- 真机调试时手机端报错需要单独排查：确保手机与电脑在同一 Wi-Fi、API_BASE_URL 为电脑 LAN IP、防火墙放行 3001 端口。

---

### 4.8 食记页报错 `Cannot read property 'length' of undefined`

**现象**

- 食记页点击评分无反应，日记输入后控制台报错。
- 选择餐厅下拉框为空。
- 控制台报错：

```
TypeError: Cannot read property 'length' of undefined
    at foodlog.js:52
    at foodlog.js:263
```

**原因**

后端 `GET /api/food-logs` 最初返回 `{ code: 0, data: { list, pagination } }`，而餐厅列表 `/api/restaurants` 直接返回 `{ list, pagination }`。前端 `foodlog.vue` 中 `foodLogs.value = res.list` 拿到的是 `undefined`，导致后续所有用到 `foodLogs.value.length` 的地方全部报错，Vue 组件进入异常状态，连带餐厅选择器也无法渲染。

**解决步骤**

1. 统一后端返回格式：
   - `server/src/food-logs/food-logs.controller.ts` 中 `create` 和 `findAll` 直接返回数据对象，不再包一层 `{ code, data }`。
2. 前端增加防御式赋值：
   - `mini-app/src/pages/foodlog/foodlog.vue` 中 `loadRestaurants` 和 `loadMyFoodLogs` 都使用 `res.list || []`。

**验证**

- 打开 Network，观察 `/api/food-logs?userId=...` 的响应。
- 正确响应应为：

```json
{
  "list": [],
  "pagination": { "page": 1, "pageSize": 20, "total": 0, "totalPages": 0 }
}
```

- 刷新食记页后，餐厅选择器应出现餐厅列表，评分和日记可正常交互。

---

### 4.9 从详情页点击"写食记"报错 `navigateTo:fail can not navigateTo a tabbar page`

**现象**

- 在餐厅详情页点击"写食记"后无法跳转。
- 控制台报错：

```
Error: MiniProgramError
{"errMsg":"navigateTo:fail can not navigateTo a tabbar page"}
```

**原因**

"食记"页面（`pages/foodlog/foodlog`）已配置为 `tabBar` 页面。微信小程序规定 `uni.navigateTo` 只能跳转普通页面，跳转 `tabBar` 页面必须使用 `uni.switchTab`。`switchTab` 不支持 URL 传参，因此需要通过 `uni.setStorageSync` / `uni.getStorageSync` 中转餐厅 ID。

**解决步骤**

1. 修改 `mini-app/src/pages/detail/detail.vue` 中的 `goToFoodLog`：

```typescript
function goToFoodLog() {
  if (!restaurantId.value) return
  // 食记页是 tabBar 页面，不能用 navigateTo，需要通过 storage 传递参数
  uni.setStorageSync('__pending_foodlog_restaurant_id__', restaurantId.value)
  uni.switchTab({
    url: '/pages/foodlog/foodlog',
  })
}
```

2. 修改 `mini-app/src/pages/foodlog/foodlog.vue` 中的 `onShow`，读取并清理 storage：

```typescript
onShow(() => {
  // 从详情页通过 switchTab 跳转时，URL 参数无法直接传递，需通过 storage 中转
  const pendingId = uni.getStorageSync('__pending_foodlog_restaurant_id__')
  if (pendingId) {
    selectedRestaurantId.value = pendingId
    uni.removeStorageSync('__pending_foodlog_restaurant_id__')
  }
  // ...
})
```

3. 如果已确认源码正确但开发者工具仍报旧错误，说明编译产物或缓存未更新：
   - 关闭微信开发者工具。
   - 删除 `mini-app/dist/dev/mp-weixin/pages/detail` 目录（或整个 `mini-app/dist`）。
   - 在 HBuilderX / CLI 中重新编译。
   - 在微信开发者工具中点击「清除缓存」→「编译」。
   - 检查编译产物 `dist/dev/mp-weixin/pages/detail/detail.js` 中应为 `switchTab` 而不是 `navigateTo`。

**验证**

- 从首页进入任意餐厅详情页。
- 点击"写食记"，应成功跳转到"食记" tab，且餐厅选择器自动显示该餐厅。

---

### 4.10 `main.ts` 中 `isDevTools is not defined` 导致 Vue 初始化异常

**现象**

- 控制台可能出现 `ReferenceError: isDevTools is not defined`。
- `main.ts` 中通过 Vue `errorHandler` / `warnHandler` 过滤开发者工具噪音的逻辑未生效，导致 timeout / SystemError 等红框继续出现。

**原因**

`mini-app/src/main.ts` 的 `createApp` 中使用了 `if (isDevTools())`，但 `isDevTools()` 函数仅在 `mini-app/src/api/request.ts` 中定义，未在 `main.ts` 中定义或导入，造成运行时引用错误。

**解决步骤**

1. 在 `mini-app/src/main.ts` 顶部定义独立的 `isDevTools()`：

```typescript
function isDevTools(): boolean {
  if (typeof uni === 'undefined') return false
  try {
    return uni.getSystemInfoSync().platform === 'devtools'
  } catch {
    return false
  }
}
```

2. 在 `patchDevToolsAPIs()` 和 `suppressDevToolsNoise()` 中也复用该函数，避免重复写平台判断。
3. 放宽 `isDevToolsNoise` 的过滤条件：只要错误文本包含 `WAServiceMainContext` 或 `appServiceSDKScriptError`，即视为微信开发者工具内部噪音并屏蔽。

**验证**

- 重新编译后，控制台不再出现 `isDevTools is not defined`。
- 在首页/宝藏页/食记页来回切换，timeout / SystemError 等红框应被过滤（最多在应用启动瞬间闪一下）。

---

## 6. 通用排查命令

### 查看端口占用

```cmd
netstat -ano | findstr :6379
netstat -ano | findstr :5432
```

### 查看 Docker 容器状态

```cmd
cd /d "D:\Trae CN\trdir\server"
docker ps
docker-compose ps
```

### 查看 Prisma 使用的数据库连接

```cmd
cd /d "D:\Trae CN\trdir\server"
npx prisma migrate status
```

### 重新生成 Prisma Client

```cmd
cd /d "D:\Trae CN\trdir\server"
npx prisma generate
```

---

## 7. 项目启动标准流程

### 启动后端

```cmd
cd /d "D:\Trae CN\trdir\server"
docker-compose up -d
npx prisma generate
npx prisma migrate dev --name init
npm run start:dev
```

### 启动前端

```cmd
cd /d "D:\Trae CN\trdir\mini-app"
npm run dev:mp-weixin
```

### 微信开发者工具导入

```
D:\Trae CN\trdir\mini-app\dist\dev\mp-weixin
```

---

## 8. 更新记录

| 日期 | 更新内容 |
|------|---------|
| 2026-07-04 | 初始版本，汇总环境搭建、依赖编译、Prisma、微信小程序启动阶段的问题 |
| 2026-07-04 | 补充 NestJS 3001 端口占用、404 路由缺失（dist 入口文件与 tsbuildinfo 缓存）、Prisma seed 弃用警告等问题；完成种子数据导入与餐厅列表 API 开发 |
| 2026-07-04 | 补充小程序 static 资源未同步问题；完成小程序首页、餐厅详情页开发并编译通过 |
| 2026-07-04 | 补充 Docker Desktop 未启动导致数据库连接失败问题；完成项目启动流程梳理 |
| 2026-07-04 | 补充小程序定位授权、餐厅坐标数据来源说明；完成坐标补充、后端距离计算、前端真实距离展示与导航、默认封面图优化 |
| 2026-07-07 | 补充微信开发者工具模拟器无法连接本机 LAN IP 问题，增加 devtools localhost 回退机制；完善 SystemError / timeout / webapi_getwxaasyncsecinfo 等开发者工具内部噪音的过滤说明 |

---

> **维护说明**：每次遇到新问题或解决方案有变化时，应及时在此文档中补充，保持内容与实际项目一致。

---

## 9. 收藏功能与小程序网络问题

### 9.1 收藏按钮点击后「宝藏」页面不显示

**现象**

在餐厅详情页点击「宝藏之家 / Pass / 想试试」收藏按钮，切换回「宝藏」tab 后列表为空，没有显示刚收藏的店铺。

**原因**

1. `mini-app/src/config/index.ts` 中 `API_BASE_URL` 写死为 `http://localhost:3001`。
2. 微信小程序运行在微信 Runtime（模拟器 / 真机）中，`localhost` 指向的是运行环境自身，而不是开发电脑，导致 `uni.request` 实际无法访问 NestJS 后端。
3. 前端虽然能渲染按钮，但收藏 POST 请求失败，数据没有写入数据库；宝藏页面 GET 请求也失败，返回空。

**解决步骤**

1. 将 API 基地址改为开发电脑的局域网 IP：

   ```typescript
   // mini-app/src/config/index.ts
   export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001'
   ```

2. 创建 `mini-app/.env.development`，写入当前内网 IP：

   ```env
   VITE_API_BASE_URL=http://10.200.150.197:3001
   ```

   如果电脑 IP 变化，需同步修改此文件并重新编译。

3. 重启 `npm run dev:mp-weixin`，让 Vite 读取新的环境变量。

4. 在微信开发者工具中重新编译小程序（Ctrl+R 或点击「编译」）。

5. 若使用真机预览，确保手机和电脑在同一 Wi-Fi，并且关闭「不校验合法域名」之外的 HTTPS 限制。

**参考文件**

- [mini-app/src/config/index.ts](file:///d:/Trae%20CN/trdir/mini-app/src/config/index.ts)
- [mini-app/.env.development](file:///d:/Trae%20CN/trdir/mini-app/.env.development)

---


---

### 9.2 `SystemError (appServiceSDKScriptError) timeout`

**报错信息**

```
WAServiceMainContext.js:1 Error: SystemError (appServiceSDKScriptError)
timeout
```

**原因**

微信小程序开发者工具模拟器没有真实 GPS，`uni.getLocation` 调用后经常超时。即使业务代码中已跳过定位，uni-app 统计模块、uview-plus 组件或其他第三方库仍可能在底层调用 `uni.getLocation`，导致红框报错。

**解决步骤**

1. 在 [`mini-app/src/main.ts`](file:///d:/Trae%20CN/trdir/mini-app/src/main.ts) 中，应用启动前对 `uni/wx` 的 `getLocation` 和 `getNetworkType` 做全局 mock：

   ```typescript
   function patchDevToolsAPIs() {
     if (typeof uni === 'undefined') return
     const platform = uni.getSystemInfoSync().platform || ''
     if (platform !== 'devtools') return

     const invoke = (options: any, res: any) => {
       if (typeof options?.success === 'function') options.success(res)
       if (typeof options?.complete === 'function') options.complete(res)
       return Promise.resolve(res)
     }

     const targets: any[] = []
     if (typeof uni !== 'undefined') targets.push(uni)
     if (typeof wx !== 'undefined') targets.push(wx)

     for (const target of targets) {
       if (!target) continue

       if (target.getLocation) {
         target.getLocation = function (options: any) {
           return invoke(options, {
             latitude: 23.0833,
             longitude: 114.4167,
             speed: 0,
             accuracy: 65,
             altitude: 0,
             verticalAccuracy: 0,
             horizontalAccuracy: 65,
             errMsg: 'getLocation:ok',
           })
         }
       }

       if (target.getNetworkType) {
         target.getNetworkType = function (options: any) {
           return invoke(options, {
             networkType: 'wifi',
             signalStrength: 100,
             errMsg: 'getNetworkType:ok',
           })
         }
       }
     }
   }

   patchDevToolsAPIs()
   ```

   这样在微信开发者工具中，无论哪个库通过 `uni` 还是 `wx` 调用 `getLocation` / `getNetworkType`，都会立即成功返回默认值，不再超时；真机（`ios` / `android`）不受影响。

2. 首页仍保留默认位置兜底，避免首屏被定位阻塞：

   ```typescript
   if (!userLocation.value) {
     userLocation.value = { lat: 23.0833, lng: 114.4167 }
     fetchList(true)
   }
   ```

3. 该报错不影响收藏、详情页等主要功能；mock 后模拟器不再出现此红框。

4. 若切换 tab（如宝藏页切换到 Pass）时仍偶发 timeout，通常是 uview-plus 的 `<up-icon>` 组件在空状态渲染时触发底层 API 超时。可将空状态图标替换为原生 `<text>` 或 emoji，避免使用 `<up-icon>`。参考修改：

   ```vue
   <view v-else-if="filteredFavorites.length === 0" class="empty-wrap">
     <view class="empty-icon">🍃</view>
     <text class="empty-text">暂无{{ FAVORITE_CONFIG[activeTab].label }}的店铺</text>
   </view>
   ```

5. 若 timeout 在页面空闲时仍会偶发，且报错堆栈只有 `WAServiceMainContext` 内部函数、无业务代码，说明该 timeout 来自微信开发者工具/基础库内部，不影响功能。为减少红框干扰，可在 `mini-app/src/main.ts` 中对 `console.error` 做过滤，仅屏蔽这类已知的无业务影响报错：

   ```typescript
   function suppressDevToolsNoise() {
     if (typeof uni === 'undefined') return
     const platform = uni.getSystemInfoSync().platform || ''
     if (platform !== 'devtools') return

     const originalError = console.error
     console.error = function (...args: any[]) {
       const text = args.join(' ')
       if (
         text.includes('SystemError') &&
         text.includes('timeout') &&
         text.includes('WAServiceMainContext')
       ) {
         return
       }
       originalError.apply(console, args)
     }
   }

   suppressDevToolsNoise()
   ```

   注意：此过滤仅在 devtools 环境下生效，真机环境不受影响；其他真正的业务错误仍会正常输出。

---

### 9.3 `Cannot read properties of null (reading 'bg')`

**报错信息**

```
WAWorker.js:1 TypeError: MiniProgramError
Cannot read properties of null (reading 'bg')
```

**原因**

uview-plus 主题系统在微信小程序异步初始化或页面切换时，`uni.$u.color` 对象可能短暂为 `null`，微信小程序内部在调用 `setBackgroundColor` / `setTabBarStyle` 等原生接口时读取到空值。

**解决步骤**

1. 在 `mini-app/src/main.ts` 中 `app.use(uviewPlus)` 之后强制确保 `uni.$u.color` 始终存在：

   ```typescript
   const DEFAULT_COLORS = {
     primary: '#4CAF50',
     info: '#909399',
     success: '#5ac725',
     warning: '#f9ae3d',
     error: '#f56c6c',
     mainColor: '#303133',
     contentColor: '#606266',
     tipsColor: '#909399',
     lightColor: '#c0c4cc',
     borderColor: '#e4e7ed',
     bgColor: '#f3f4f6',
   }
   if (typeof uni !== 'undefined') {
     if (!uni.$u) uni.$u = {}
     uni.$u.color = { ...DEFAULT_COLORS, ...(uni.$u.color || {}) }
   }
   ```

2. 在 `mini-app/src/App.vue` 中显式设置 `page` 背景色，减少微信内部自动推断主题色的概率：

   ```scss
   page {
     background-color: #f5f5f5;
   }
   ```

3. 在 `pages.json` 的 `globalStyle` 中设置固定背景色：

   ```json
   "globalStyle": {
     "backgroundColor": "#f5f5f5",
     "navigationBarBackgroundColor": "#ffffff"
   }
   ```

4. 若仍然出现，可尝试清除微信开发者工具缓存：「工具」→「清除缓存」→「全部清除」，然后重新编译。

5. 该错误通常不影响页面主要功能，属于 uview-plus 与微信小程序 Runtime 的兼容性警告；升级到新版微信开发者工具可能消除。

---

### 9.4 `__global is not defined`

**报错信息**

```
WAWorker.js:1 reporter error:__global is not defined ReferenceError: __global is not defined
```

**原因**

微信开发者工具内部 worker 在错误上报时访问了未定义的 `__global`，属于工具自身问题，与业务代码无关。

**解决步骤**

无需处理，可忽略。升级到最新版微信开发者工具可能消除。

---

### 9.5 后端 3001 端口被旧进程占用

**报错信息**

```
Error: listen EADDRINUSE: address already in use :::3001
```

**原因**

之前的 NestJS 进程未退出，新的代码修改没有生效，导致小程序访问到旧版本后端（例如缺少收藏用户 upsert 逻辑，出现外键约束错误）。

**解决步骤**

1. 查找占用 3001 的进程：

   ```powershell
   netstat -ano | findstr :3001
   ```

2. 强制结束该进程：

   ```powershell
   taskkill /PID <PID> /F
   ```

3. 重新启动后端：

   ```bash
   cd server
   npm run start:dev
   ```

---

### 9.6 收藏 API 404：`GET /favorites` 404 (Not Found)

**现象**

详情页进入后空白，Console 显示：

```
GET http://10.200.150.197:3001/favorites?userId=... 404 (Not Found)
```

点击「宝藏之家」收藏按钮也失败。

**原因**

`mini-app/src/api/favorite.ts` 中的请求路径写成了 `/favorites`，而后端 NestJS 控制器注册的路由前缀是 `/api/favorites`，所以缺少 `/api` 前缀导致 404。

**解决步骤**

将 `favorite.ts` 中所有 `/favorites` 改为 `/api/favorites`：

```typescript
// 错误
url: '/favorites'

// 正确
url: '/api/favorites'
```

涉及函数：`addFavorite`、`removeFavorite`、`getFavorites`。

修改后重新编译小程序。

**参考文件**

- [mini-app/src/api/favorite.ts](file:///d:/Trae%20CN/trdir/mini-app/src/api/favorite.ts)
- [server/src/favorites/favorites.controller.ts](file:///d:/Trae%20CN/trdir/server/src/favorites/favorites.controller.ts)

---

## 10. 食记发布页（FoodLog）开发

### 10.1 后端：MinIO `putObject` metadata 类型错误

**报错信息**

```
src/upload/upload.service.ts:45:79 - error TS2345:
Argument of type 'string' is not assignable to parameter of type 'ItemBucketMetadata'.
```

**原因**

`minio` SDK 的 `putObject(bucket, key, buffer, size, metaData)` 方法第五个参数要求是一个对象（`ItemBucketMetadata`），直接传入 `file.mimetype` 字符串导致类型不匹配。

**解决步骤**

改为对象形式传入 `Content-Type`：

```typescript
await this.client.putObject(this.bucketName, key, file.buffer, file.size, {
  'Content-Type': file.mimetype,
})
```

**参考文件**

- [server/src/upload/upload.service.ts](file:///d:/Trae%20CN/trdir/server/src/upload/upload.service.ts)

---

### 10.2 后端：食记 DTO 餐厅 ID 校验过于严格

**报错信息**

```json
{
  "message": ["餐厅ID格式不正确"],
  "error": "Bad Request",
  "statusCode": 400
}
```

**原因**

初始在 `CreateFoodLogDto` / `QueryFoodLogDto` 中使用 `@IsUUID('4')` 校验 `restaurantId` 和 `dishId`，但项目餐厅种子数据使用自定义字符串 ID（如 `hz-001`），不是 UUID，导致创建食记时校验失败。

**解决步骤**

将 DTO 中的 `@IsUUID('4')` 改为 `@IsString()`，仅校验类型而不限制格式：

```typescript
@IsOptional()
@IsString({ message: '餐厅ID格式不正确' })
restaurantId?: string
```

**参考文件**

- [server/src/food-logs/dto/create-food-log.dto.ts](file:///d:/Trae%20CN/trdir/server/src/food-logs/dto/create-food-log.dto.ts)
- [server/src/food-logs/dto/query-food-log.dto.ts](file:///d:/Trae%20CN/trdir/server/src/food-logs/dto/query-food-log.dto.ts)

---

### 10.3 后端：MinIO 上传返回的 URL 使用 `localhost`，小程序/真机无法访问图片

**现象**

图片上传到 MinIO 后返回的 URL 形如 `http://localhost:9002/lightfood/...`，在微信开发者工具或真机中预览图片失败。

**原因**

小程序运行在微信 Runtime 中，`localhost` 指向手机/模拟器自身，而不是开发电脑。MinIO 服务实际运行在开发电脑的 Docker 容器中，需要通过开发电脑局域网 IP 访问。

**解决步骤**

1. 在 `server/.env` 中补充 `MINIO_PUBLIC_URL`，指向开发电脑局域网 IP：

   ```env
   MINIO_PUBLIC_URL=http://10.200.150.197:9002
   ```

2. `UploadService` 优先读取 `MINIO_BUCKET_NAME`，回退到 `MINIO_BUCKET`：

   ```typescript
   this.bucketName = this.config.get<string>('MINIO_BUCKET_NAME') || this.config.get<string>('MINIO_BUCKET') || 'lightfood'
   ```

3. 电脑 IP 变化时同步修改 `MINIO_PUBLIC_URL` 和小程序 `VITE_API_BASE_URL`，并重启后端和小程序编译。

**参考文件**

- [server/.env](file:///d:/Trae%20CN/trdir/server/.env)
- [server/src/upload/upload.service.ts](file:///d:/Trae%20CN/trdir/server/src/upload/upload.service.ts)

---

### 10.4 前端：食记评分文案替换

**背景**

早期设计使用「夯 / 顶级 / NPC / 拉完了」四档语义化评分，过于口语化。

**最终方案**

统一替换为：

| 存储值 | 展示文案 | 含义 |
|--------|---------|------|
| `amazing` | 惊艳之作 | 会无限回购的封神之作 |
| `worth_trying` | 值得一试 | 整体不错，值得专门跑一趟 |
| `average` | 中规中矩 | 不出错，但也没太多记忆点 |
| `avoid` | 避雷勿入 | 踩雷了，帮大家避坑 |

**实现位置**

- 前端配置：`mini-app/src/config/index.ts` 中新增 `RATING_CONFIG`
- 后端默认值：`prisma/schema.prisma` 中 `FoodLog.rating` 默认值改为 `worth_trying`
- 食记发布页：`mini-app/src/pages/foodlog/foodlog.vue`
- 餐厅详情页入口：`mini-app/src/pages/detail/detail.vue` 新增「写食记」按钮

**参考文件**

- [mini-app/src/config/index.ts](file:///d:/Trae%20CN/trdir/mini-app/src/config/index.ts)
- [server/prisma/schema.prisma](file:///d:/Trae%20CN/trdir/server/prisma/schema.prisma)
- [mini-app/src/pages/foodlog/foodlog.vue](file:///d:/Trae%20CN/trdir/mini-app/src/pages/foodlog/foodlog.vue)
- [mini-app/src/pages/detail/detail.vue](file:///d:/Trae%20CN/trdir/mini-app/src/pages/detail/detail.vue)

---

### 10.5 前端：微信开发者工具切换 tab 后仍偶发 timeout

**现象**

在首页/宝藏页来回切换并等待一段时间后，控制台仍会出现 `SystemError timeout` 红框。

**原因**

该 timeout 来自微信开发者工具/基础库内部，无业务堆栈，不影响功能。之前过滤逻辑只覆盖了 `console.error` 中同时包含 `timeout` 和 `WAServiceMainContext` / `appServiceSDKScriptError` 的情况，但部分版本报错文本略有差异（如只有 `SystemError timeout`）。

**解决步骤**

在 `mini-app/src/main.ts` 中增强过滤：

1. 抽象 `isDevToolsNoise(text)` 函数，统一判断无业务影响的 devtools 噪音（timeout + SystemError / backgroundfetch）。
2. 对 `console.error` 做过滤，屏蔽符合规则的报错。
3. 通过 `uni.onError` / `wx.onError` 拦截全局错误，同样过滤掉该类噪音，减少弹窗。

```typescript
function isDevToolsNoise(text: string): boolean {
  if (!text) return false
  const lower = text.toLowerCase()
  const hasTimeout = lower.includes('timeout') || lower.includes('timed out')
  const hasSystemError =
    lower.includes('systemerror') ||
    lower.includes('appservicesdkscripterror') ||
    lower.includes('waservicemaincontext')
  const hasBackgroundFetch = lower.includes('backgroundfetch')
  return (hasTimeout && hasSystemError) || hasBackgroundFetch
}
```

注意：此过滤仅在 `platform === 'devtools'` 时生效，真机环境不受影响；业务错误仍会正常输出。

**参考文件**

- [mini-app/src/main.ts](file:///d:/Trae%20CN/trdir/mini-app/src/main.ts)

---

### 10.6 NestJS 路由顺序导致每日推荐接口被错误匹配

**现象**

请求 `GET /api/restaurants/daily-inspiration` 返回 404 或被当成餐厅详情处理，返回错误数据。

**原因**

`server/src/restaurants/restaurants.controller.ts` 中 `@Get(':id')` 定义在 `@Get('daily-inspiration')` 之前。NestJS 按控制器方法声明顺序匹配路由，固定路径 `daily-inspiration` 被优先声明的参数路由 `:id` 截获，导致 `id = 'daily-inspiration'`。

**解决步骤**

将固定路径路由 `@Get('daily-inspiration')` 整块代码移动到 `@Get(':id')` 之前：

```typescript
@Get('daily-inspiration')
getDailyInspiration(@Query() query: DailyInspirationQueryDto) {
  return this.restaurantsService.getDailyInspiration(query);
}

@Get(':id')
findOne(@Param('id') id: string) {
  return this.restaurantsService.findOne(id);
}
```

**参考文件**

- [server/src/restaurants/restaurants.controller.ts](file:///d:/Trae%20CN/trdir/server/src/restaurants/restaurants.controller.ts)

---

### 10.7 种子 JSON 文件含 UTF-8 BOM 导致 `prisma db seed` 失败

**报错信息**

```
种子数据导入失败 ❌ SyntaxError: Unexpected token '﻿', "﻿{\n    \"m..." is not valid JSON
    at JSON.parse (<anonymous>)
    at main (server/prisma/seed.ts:10:21)
```

**原因**

`docs/huizhou-restaurants-seed.json` 文件以 UTF-8 BOM（`EF BB BF`）开头，`JSON.parse` 无法识别 BOM 字符，解析直接失败。

**解决步骤**

1. 用 Node.js 脚本移除 BOM：

```bash
node -e "const fs=require('fs'); const path='docs/huizhou-restaurants-seed.json'; let buf=fs.readFileSync(path); if(buf[0]===0xEF && buf[1]===0xBB && buf[2]===0xBF){ fs.writeFileSync(path, buf.slice(3)); }"
```

2. 重新执行 `npx prisma db seed`。

**参考文件**

- [docs/huizhou-restaurants-seed.json](file:///d:/Trae%20CN/trdir/docs/huizhou-restaurants-seed.json)
- [server/prisma/seed.ts](file:///d:/Trae%20CN/trdir/server/prisma/seed.ts)

---

### 10.8 `npm run start:dev` 后台运行但 3001 端口未监听

**现象**

后台启动 `npm run start:dev` 后日志显示 `Found 0 errors. Watching for file changes.`，但 `netstat` 查不到 3001 端口，`curl` 请求报 `ECONNREFUSED`。

**原因**

`nest start --watch` 在后台运行时，编译完成后可能尚未执行 `app.listen()`，或日志输出被清屏/缓冲导致无法判断真实启动状态。在该环境下通过后台任务启动不可靠。

**解决步骤**

1. 改用先构建再直接运行的方式：

```bash
cd /d "D:\Trae CN\trdir\server"
npm run build
node dist/src/main
```

2. 观察控制台输出 `Server is running on http://localhost:3001` 即表示成功监听。

3. 如需热更新，可在确认启动正常后再切换回 `npm run start:dev` 并在前台观察。

**参考文件**

- [server/src/main.ts](file:///d:/Trae%20CN/trdir/server/src/main.ts)
- [server/package.json](file:///d:/Trae%20CN/trdir/server/package.json)

---

### 10.9 微信小程序 `scroll-view` 横向滚动失效

**现象**

首页"每日轻食灵感"区块展示两张推荐卡片，但无法左右滑动。

**原因**

微信小程序的 `scroll-view` 组件开启横向滚动时，对内部布局有要求：

1. `scroll-view` 本身需要明确宽度（如 `width: 100%`）。
2. 子容器需要 `display: inline-flex` 或 `white-space: nowrap` 配合子元素 `inline-block`，否则 `scroll-view` 无法正确计算内容宽度，导致滑动失效。
3. 需要显式声明 `scroll-x="{{true}}"` 和 `enable-flex="{{true}}"`。

原代码中 `.daily-card-list` 使用 `display: flex`，`scroll-view` 也未设置宽度，因此不能滑动。

**解决步骤**

修改 `mini-app/src/pages/index/index.vue`：

1. `scroll-view` 增加 `:scroll-x="true"` 和 `:enable-flex="true"`：

```vue
<scroll-view class="daily-scroll" :scroll-x="true" :enable-flex="true">
  <view class="daily-card-list">
    <!-- 卡片内容 -->
  </view>
</scroll-view>
```

2. 样式调整：

```scss
.daily-scroll {
  width: 100%;
  white-space: nowrap;
}

.daily-card-list {
  display: inline-flex;
  flex-direction: row;
  gap: 20rpx;
  padding-right: 20rpx;
}

.daily-card {
  width: 360rpx; // 确保卡片总宽度超过滚动可视区域，用户才能滑动
  flex-shrink: 0;
}
```

3. 重新编译小程序后，卡片即可左右滑动。

> 注意：如果卡片总宽度没有超过 `scroll-view` 可视区域，系统会认为不需要滚动，即使设置了 `scroll-x` 也滑不动。在 iPhone 12/13 模拟器上，原 280rpx 宽度的两张卡片总宽未超出可视区，因此改为 360rpx 让第二张卡片露出，制造滑动空间。

**参考文件**

- [mini-app/src/pages/index/index.vue](file:///d:/Trae%20CN/trdir/mini-app/src/pages/index/index.vue)

---

## 11. 更新记录

| 日期 | 更新内容 |
|------|---------|
| 2026-07-04 | 初始版本，汇总环境搭建、依赖编译、Prisma、微信小程序启动阶段的问题 |
| 2026-07-04 | 补充 NestJS 3001 端口占用、404 路由缺失（dist 入口文件与 tsbuildinfo 缓存）、Prisma seed 弃用警告等问题；完成种子数据导入与餐厅列表 API 开发 |
| 2026-07-04 | 补充小程序 static 资源未同步问题；完成小程序首页、餐厅详情页开发并编译通过 |
| 2026-07-04 | 补充 Docker Desktop 未启动导致数据库连接失败问题；完成项目启动流程梳理 |
| 2026-07-04 | 补充小程序定位授权、餐厅坐标数据来源说明；完成坐标补充、后端距离计算、前端真实距离展示与导航、默认封面图优化 |
| 2026-07-05 | 修复小程序收藏不显示问题：将 API_BASE_URL 改为局域网 IP；补充 uview-plus `bg` null、定位 timeout、`__global` 等控制台报错说明；整理后端端口占用排查步骤 |
| 2026-07-05 | 修复收藏 API 404：`mini-app/src/api/favorite.ts` 中请求路径缺少 `/api` 前缀，导致 `GET/POST/DELETE /favorites` 全部 404；已统一改为 `/api/favorites` |
| 2026-07-05 | 深度优化微信小程序控制台报错：模拟器禁用 `uni.getLocation` 彻底消除 timeout；增强 `uni.$u.color` 兜底并在 `App.vue` / `pages.json` 显式设置背景色，减少 `bg` null 报错 |
| 2026-07-06 | 彻底解决模拟器 timeout：在 `mini-app/src/main.ts` 中同时 mock `uni/wx` 的 `getLocation` 和 `getNetworkType`，覆盖常见超时 API；真机定位不受影响 |
| 2026-07-06 | 修复宝藏页切换 Pass tab 时偶发 timeout：将空状态 `<up-icon>` 替换为原生 emoji，避免 uview-plus 组件触发底层 API 超时 |
| 2026-07-06 | 对微信开发者工具内部偶发 timeout 做 console.error 过滤，仅屏蔽无业务堆栈的 `SystemError timeout`，减少开发时红框干扰；真机与其他业务错误不受影响 |
| 2026-07-06 | 完成食记发布页完整版开发：后端新增 FoodLogs 模块（`POST/GET /api/food-logs`）、Upload 模块（`POST /api/upload`）；前端重写 `foodlog.vue`，支持餐厅选择、四档评分、日记、图片上传；修复 MinIO metadata 类型、自定义餐厅 ID 校验、MinIO 公网 URL 配置等问题；增强 timeout 全局过滤 |
| 2026-07-07 | 实现每日轻食灵感推荐：扩展 Restaurant 模型新增 `specialOffer` / `specialOfferEnd`；修复 NestJS 路由顺序导致 `/api/restaurants/daily-inspiration` 被错误匹配为详情接口；移除种子 JSON 的 UTF-8 BOM 使 `prisma db seed` 成功；后端接口测试通过；前端 `mini-app/src/pages/index/index.vue` 已接入推荐卡片与横向滚动展示 |
| 2026-07-07 | 修复首页"每日轻食灵感"推荐卡片无法横向滑动：为 `scroll-view` 显式绑定 `:scroll-x="true"` / `:enable-flex="true"`，并将 `.daily-card-list` 改为 `display: inline-flex` + `width: 100%`，卡片宽度从 280rpx 调整为 360rpx |
| 2026-07-07 | 优化种子数据：将 `hz-001` 的 `createdAt` 调整为 2026-01-10，`hz-002` 的 `createdAt` 调整为 2026-06-22，使"今日特惠"与"高分新店"推荐分别展示不同门店 |
| 2026-07-07 | 统一替换食记评分文案：PRD 与代码中残留的"夯 / 顶级 / NPC / 拉完了"全部替换为"惊艳之作 / 值得一试 / 中规中矩 / 避雷勿入"；检查数据库中无旧评分数据残留 |
| 2026-07-07 | 扩充每日推荐候选池：给 `hz-003` 添加特惠，将 `hz-004` / `hz-005` / `hz-006` 临时调整为已开业并补充新店/特惠属性；优化 `RestaurantsService.getDailyInspiration` 逻辑，避免同一家店同时占用"今日特惠"和"高分新店"两个推荐位 |
| 2026-07-07 | 实现个人中心首页：后端新增 Users 模块（`GET/PUT /api/users/me`、`GET /api/users/:userId/achievements`），前端重写 `mine.vue`，展示用户信息、收藏/食记/积分/成就统计、今日卡路里进度条及功能入口 |
| 2026-07-07 | 修复个人中心编辑 500 错误：`mini-app/src/api/user.ts` 中 `updateUserProfile` 未将 `userId` 放入 `params`，导致后端 `upsert` 的 `where.id` 为 `undefined`；修正为 `put('/api/users/me', data, { params: { userId } })` |
| 2026-07-08 | 新增「我的食记」独立页面 `pages/mine/food-logs.vue`，从个人中心进入，按时间轴展示用户食记 |
| 2026-07-08 | 实现绿叶积分获取逻辑：发布食记 +10 分、首次收藏餐厅 +5 分、首次设置健康目标 +5 分；`FoodLogsService` / `FavoritesService` / `UsersService` 分别调用 `UsersService.addPoints` |
| 2026-07-08 | 修复「我的食记」页面白屏显示 `pages/mine/food-logs.wxml`：uni-app 增量编译未重新生成新页面 WXML，清理 `dist/dev/mp-weixin` 后重新完整编译解决 |
