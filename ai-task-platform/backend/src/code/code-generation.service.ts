import { Injectable, Logger } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { chatCompletion, isAIEnabled } from '../common/ai.config';

export interface GeneratedCodeFile {
  id: string;
  filename: string;
  language: string;
  code: string;
  description: string;
}

@Injectable()
export class CodeGenerationNestService {
  private readonly logger = new Logger(CodeGenerationNestService.name);

  async generateCode(taskTitle: string, taskDescription: string): Promise<GeneratedCodeFile[]> {
    if (isAIEnabled()) {
      try {
        this.logger.log(`AI代码生成: ${taskTitle}`);
        const taskType = this.analyzeTaskType(taskTitle, taskDescription);

        const systemPrompt = this.buildSystemPrompt(taskType);
        const userPrompt = this.buildUserPrompt(taskTitle, taskDescription);

        const aiResponse = await chatCompletion(systemPrompt, userPrompt);

        let jsonText = this.extractJsonFromResponse(aiResponse);

        if (jsonText) {
          try {
            const result = JSON.parse(jsonText) as Array<Omit<GeneratedCodeFile, 'id'>>;
            this.logger.log(`AI代码生成成功，生成 ${result.length} 个文件`);
            return result.map((f) => ({ ...f, id: uuidv4() }));
          } catch (parseErr: any) {
            this.logger.error('AI返回的JSON解析失败:', parseErr.message);
            this.logger.debug('AI原始响应前500字:', aiResponse.substring(0, 500));
          }
        } else {
          this.logger.error('无法从AI响应中提取JSON');
          this.logger.debug('AI原始响应前500字:', aiResponse.substring(0, 500));
        }
      } catch (error: any) {
        this.logger.error('AI代码生成失败，降级使用模板:', error.message);
      }
    }

    this.logger.warn('AI不可用或调用失败，使用模板生成代码');
    return this.generateTemplateCode(taskTitle, taskDescription);
  }

  private buildSystemPrompt(taskType: string): string {
    const isWeb = taskType === 'webpage';

    const webPrompt = `你是一位资深前端开发工程师。请根据用户的任务需求，生成一个功能完整、可交互的单页应用（SPA）。

【极其重要】
1. 用户的输入是"功能需求"，描述了他们想要什么功能。你必须根据需求去设计并实现这些功能，**绝对不要把用户的原始文字直接写到页面上当标题或内容**。
2. 页面应该有自己的专业标题和内容，标题应该反映网站/应用的主题，而不是用户的原始描述。

生成要求：
1. 生成 index.html（主页面），包含完整的HTML、内联CSS和内联JavaScript，形成一个独立的单页应用
2. 页面必须美观、现代、响应式，参考真实商业网站的设计风格（简洁、专业、有层次感）
3. 必须包含实际可交互的JavaScript功能：
   - 使用 localStorage 实现数据持久化（购物车、登录状态、收藏等）
   - 页面内路由切换（如：首页 ↔ 购物车 ↔ 登录/个人中心）
   - 表单验证和提交反馈
   - 按钮点击有实际效果，不能只是 alert()
4. 如果是电商/商城类需求，必须包含：
   - 商品列表（至少6个有真实感的产品，带图片占位、价格、描述）
   - 加入购物车功能（数量增减、总价计算）
   - 购物车页面（展示已选商品、修改数量、删除商品、计算总价）
   - 结算/模拟支付流程（表单填写 + 成功提示）
   - 用户登录/注册模拟（localStorage 存储用户状态）
5. 所有CSS和JS都内联在HTML中，不要外链文件
6. 返回JSON数组格式：[{ "filename": "index.html", "language": "html", "description": "描述", "code": "完整代码" }]
7. 只返回JSON数组，不要有任何额外文字`;

    const genericPrompt = `你是一位资深全栈开发工程师。请根据用户的任务描述，生成相应的代码文件。
要求：
1. 代码必须是可运行的、高质量的
2. 如果是后端/API任务，生成JavaScript/TypeScript代码
3. 如果是算法任务，生成对应语言的算法实现
4. 返回JSON数组格式：[{ "filename": "文件名", "language": "语言", "description": "描述", "code": "完整代码" }]
5. 只返回JSON数组，不要有任何额外文字`;

    return isWeb ? webPrompt : genericPrompt;
  }

  private buildUserPrompt(taskTitle: string, taskDescription: string): string {
    return `【用户需求】
标题：${taskTitle}
描述：${taskDescription || '无'}

【你的任务】
请根据上述需求，生成一个功能完整的代码项目。注意：
- 不要直接把用户的原始文字当作页面标题或内容
- 根据需求去设计和实现具体的功能
- 确保所有按钮和交互都是可用的，有实际效果

请生成代码文件JSON数组：`;
  }

  private analyzeTaskType(title: string, description: string): string {
    const text = (title + ' ' + description).toLowerCase();
    if (
      text.includes('网站') ||
      text.includes('网页') ||
      text.includes('商城') ||
      text.includes('电商') ||
      text.includes('页面') ||
      text.includes('前端') ||
      text.includes('展示') ||
      text.includes('官网') ||
      text.includes('portfolio') ||
      text.includes('landing')
    ) {
      return 'webpage';
    }
    if (text.includes('直播') || text.includes('live') || text.includes('stream') || text.includes('主播') || text.includes('弹幕')) {
      return 'livestream';
    }
    if (text.includes('视频') || text.includes('movie') || text.includes('film') || text.includes('剧集') || text.includes('影院')) {
      return 'video';
    }
    if (text.includes('音乐') || text.includes('music') || text.includes('歌曲') || text.includes('播放器') || text.includes('playlist')) {
      return 'music';
    }
    if (text.includes('博客') || text.includes('blog') || text.includes('文章') || text.includes('新闻') || text.includes('论坛') || text.includes('社区') || text.includes('帖子')) {
      return 'blog';
    }
    if (text.includes('社交') || text.includes('聊天') || text.includes('message') || text.includes('sns') || text.includes('交友') || text.includes('即时通讯')) {
      return 'social';
    }
    if (text.includes('登录') || text.includes('认证') || text.includes('auth') || text.includes('login')) {
      return 'auth';
    }
    if (text.includes('api') || text.includes('接口') || text.includes('后端')) {
      return 'api';
    }
    if (text.includes('组件') || text.includes('component')) {
      return 'component';
    }
    if (text.includes('算法') || text.includes('排序') || text.includes('数据结构')) {
      return 'algorithm';
    }
    return 'default';
  }

  private extractJsonFromResponse(text: string): string | null {
    const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (codeBlockMatch) {
      const candidate = codeBlockMatch[1].trim();
      if (candidate.startsWith('[')) return candidate;
    }

    const startIdx = text.indexOf('[');
    if (startIdx === -1) return null;

    let depth = 0;
    let inString = false;
    let escapeNext = false;

    for (let i = startIdx; i < text.length; i++) {
      const char = text[i];
      if (escapeNext) {
        escapeNext = false;
        continue;
      }
      if (char === '\\') {
        escapeNext = true;
        continue;
      }
      if (char === '"' && !inString) {
        inString = true;
        continue;
      }
      if (char === '"' && inString) {
        inString = false;
        continue;
      }
      if (inString) continue;
      if (char === '[') depth++;
      if (char === ']') depth--;
      if (depth === 0) {
        return text.substring(startIdx, i + 1).trim();
      }
    }
    return null;
  }

  private generateTemplateCode(taskTitle: string, taskDescription: string): GeneratedCodeFile[] {
    const text = (taskTitle + ' ' + taskDescription).toLowerCase();
    const isEcommerce = text.includes('电商') || text.includes('商城') || text.includes('购物');
    const isLivestream = text.includes('直播') || text.includes('live') || text.includes('stream') || text.includes('主播') || text.includes('弹幕');
    const isBlog = text.includes('博客') || text.includes('blog') || text.includes('文章') || text.includes('新闻') || text.includes('论坛') || text.includes('社区') || text.includes('帖子');
    const isVideo = text.includes('视频') || text.includes('movie') || text.includes('film') || text.includes('剧集') || text.includes('影院');
    const isMusic = text.includes('音乐') || text.includes('music') || text.includes('歌曲') || text.includes('播放器') || text.includes('playlist');
    const isSocial = text.includes('社交') || text.includes('聊天') || text.includes('message') || text.includes('sns') || text.includes('交友') || text.includes('即时通讯');

    if (isEcommerce) return this.generateEcommerceSPA();
    if (isLivestream) return this.generateLiveStreamingSPA();
    if (isBlog) return this.generateBlogSPA();
    if (isVideo) return this.generateVideoPlatformSPA();
    if (isMusic) return this.generateMusicPlatformSPA();
    if (isSocial) return this.generateSocialSPA();

    return this.generateGenericSPA(taskTitle);
  }

  private generateEcommerceSPA(): GeneratedCodeFile[] {
    const htmlCode = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>极速商城 - 精选好物</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f5f5f5;min-height:100vh}
  .navbar{background:#1a1a2e;color:#fff;padding:0 20px;display:flex;align-items:center;justify-content:space-between;height:60px;position:sticky;top:0;z-index:100;gap:16px}
  .navbar .logo{font-size:1.3rem;font-weight:700;letter-spacing:1px;white-space:nowrap}
  .navbar .search-box{flex:1;max-width:480px;position:relative}
  .navbar .search-box input{width:100%;padding:9px 16px 9px 38px;border:none;border-radius:8px;background:rgba(255,255,255,.15);color:#fff;font-size:.9rem;outline:none;transition:background .2s}
  .navbar .search-box input::placeholder{color:rgba(255,255,255,.6)}
  .navbar .search-box input:focus{background:rgba(255,255,255,.25)}
  .navbar .search-box .search-icon{position:absolute;left:12px;top:50%;transform:translateY(-50%);font-size:.9rem;opacity:.7}
  .navbar .nav-links{display:flex;gap:20px;align-items:center;white-space:nowrap}
  .navbar .nav-links a{color:#fff;text-decoration:none;font-size:.9rem;cursor:pointer;transition:opacity .2s}
  .navbar .nav-links a:hover{opacity:.8}
  .navbar .cart-btn{position:relative;background:none;border:none;color:#fff;cursor:pointer;font-size:1.1rem}
  .navbar .cart-count{position:absolute;top:-8px;right:-10px;background:#e74c3c;color:#fff;font-size:.7rem;width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center}
  .page{display:none;padding:24px;max-width:1200px;margin:0 auto}
  .page.active{display:block}
  .hero{background:linear-gradient(135deg,#667eea,#764ba2);color:#fff;text-align:center;padding:70px 20px 50px;border-radius:0 0 16px 16px;margin:-24px -24px 32px}
  .hero h1{font-size:2.6rem;margin-bottom:12px}
  .hero p{font-size:1.1rem;opacity:.9}
  .section-title{font-size:1.4rem;margin-bottom:16px;color:#1a1a2e;display:flex;align-items:center;justify-content:space-between}
  .section-title .count{font-size:.85rem;color:#999;font-weight:400}
  .product-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px}
  .product-card{background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,.06);transition:transform .2s,box-shadow .2s;display:flex;flex-direction:column}
  .product-card:hover{transform:translateY(-4px);box-shadow:0 8px 24px rgba(0,0,0,.12)}
  .product-img{height:160px;background:linear-gradient(135deg,#e8ecf8,#dde3f5);display:flex;align-items:center;justify-content:center;font-size:2.8rem}
  .product-info{padding:14px;flex:1;display:flex;flex-direction:column}
  .product-info h3{font-size:.95rem;margin-bottom:5px;color:#1a1a2e}
  .product-info .cat{font-size:.75rem;color:#667eea;margin-bottom:6px}
  .product-info .desc{font-size:.8rem;color:#777;margin-bottom:8px;line-height:1.4;flex:1}
  .product-info .price{font-size:1.2rem;color:#e74c3c;font-weight:700}
  .product-info .btn-add{width:100%;padding:9px;background:#1a1a2e;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:.85rem;transition:background .2s;margin-top:10px}
  .product-info .btn-add:hover{background:#2d2d44}
  .cart-item{display:flex;align-items:center;gap:14px;background:#fff;padding:14px;border-radius:12px;margin-bottom:10px;box-shadow:0 1px 4px rgba(0,0,0,.05)}
  .cart-item .item-img{width:72px;height:72px;background:linear-gradient(135deg,#e8ecf8,#dde3f5);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:1.6rem}
  .cart-item .item-info{flex:1}
  .cart-item .item-info h4{font-size:.95rem;margin-bottom:3px}
  .cart-item .item-info .item-price{color:#e74c3c;font-weight:600;font-size:.9rem}
  .cart-item .qty-controls{display:flex;align-items:center;gap:6px}
  .cart-item .qty-controls button{width:26px;height:26px;border:1px solid #ddd;background:#fff;border-radius:5px;cursor:pointer;font-size:1rem}
  .cart-item .qty-controls span{min-width:20px;text-align:center;font-size:.9rem}
  .cart-item .btn-remove{background:none;border:none;color:#bbb;cursor:pointer;font-size:1.1rem;margin-left:6px}
  .cart-item .btn-remove:hover{color:#e74c3c}
  .cart-summary{background:#fff;padding:18px;border-radius:12px;margin-top:14px}
  .cart-summary .row{display:flex;justify-content:space-between;margin-bottom:8px;font-size:.9rem;color:#666}
  .cart-summary .row.total-row{font-size:1.2rem;font-weight:700;color:#1a1a2e;margin-top:8px;padding-top:8px;border-top:1px solid #eee}
  .cart-summary .btn-checkout{width:100%;margin-top:14px;padding:12px;background:#e74c3c;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:1rem;font-weight:500}
  .cart-summary .btn-checkout:disabled{background:#ccc;cursor:not-allowed}
  .empty-state{text-align:center;padding:60px 20px;color:#999}
  .empty-state .icon{font-size:3.5rem;margin-bottom:12px}
  .form-group{margin-bottom:14px}
  .form-group label{display:block;margin-bottom:5px;font-size:.85rem;color:#555}
  .form-group input,.form-group select,.form-group textarea{width:100%;padding:10px 12px;border:1px solid #ddd;border-radius:8px;font-size:.9rem;outline:none}
  .form-group input:focus,.form-group select:focus,.form-group textarea:focus{border-color:#667eea}
  .form-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .btn-primary{padding:10px 24px;background:#1a1a2e;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:.9rem}
  .btn-secondary{padding:10px 24px;background:#fff;color:#1a1a2e;border:1px solid #ddd;border-radius:8px;cursor:pointer;font-size:.9rem}
  .toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%) translateY(100px);background:#1a1a2e;color:#fff;padding:10px 20px;border-radius:8px;font-size:.9rem;opacity:0;transition:all .3s;z-index:200}
  .toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
  .modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,.5);display:none;align-items:center;justify-content:center;z-index:150;padding:20px}
  .modal-overlay.active{display:flex}
  .modal{background:#fff;padding:28px;border-radius:16px;max-width:480px;width:100%;max-height:90vh;overflow-y:auto}
  .modal h2{margin-bottom:16px;color:#1a1a2e;font-size:1.3rem}
  .pay-methods{display:flex;gap:10px;margin-bottom:16px}
  .pay-method{flex:1;padding:12px;border:2px solid #eee;border-radius:10px;text-align:center;cursor:pointer;transition:all .2s}
  .pay-method:hover{border-color:#667eea}
  .pay-method.active{border-color:#1a1a2e;background:#f8f9ff}
  .pay-method .icon{font-size:1.5rem;margin-bottom:4px}
  .pay-method .name{font-size:.8rem;color:#555}
  .order-list{background:#f8f9fa;padding:14px;border-radius:10px;margin-bottom:16px}
  .order-list .oi{display:flex;justify-content:space-between;font-size:.85rem;margin-bottom:6px;color:#555}
  .order-list .oi:last-child{margin-bottom:0;padding-top:6px;border-top:1px solid #e0e0e0;font-weight:700;color:#1a1a2e}
  .spinner{width:40px;height:40px;border:3px solid #eee;border-top-color:#667eea;border-radius:50%;animation:spin 1s linear infinite;margin:20px auto}
  @keyframes spin{to{transform:rotate(360deg)}}
  .success-icon{font-size:3rem;margin-bottom:8px}
  @media(max-width:600px){.hero h1{font-size:1.8rem}.product-grid{grid-template-columns:repeat(2,1fr)}.navbar .search-box{max-width:160px}.form-row{grid-template-columns:1fr}}
</style>
</head>
<body>
<nav class="navbar">
  <div class="logo">⚡ 极速商城</div>
  <div class="search-box">
    <span class="search-icon">🔍</span>
    <input type="text" id="searchInput" placeholder="搜索商品..." oninput="doSearch()">
  </div>
  <div class="nav-links">
    <a onclick="showPage('home')">首页</a>
    <a onclick="showPage('cart')">购物车</a>
    <a onclick="showPage('login')">我的</a>
    <button class="cart-btn" onclick="showPage('cart')">🛒<span class="cart-count" id="cartCount">0</span></button>
  </div>
</nav>

<div class="page active" id="page-home">
  <div class="hero">
    <h1>发现品质好物</h1>
    <p>精选数码、家电、服饰、美食，品质生活从这里开始</p>
  </div>
  <h2 class="section-title"><span>🔥 热销推荐</span><span class="count" id="resultCount">共 16 件商品</span></h2>
  <div class="product-grid" id="productGrid"></div>
  <div class="empty-state" id="searchEmpty" style="display:none">
    <div class="icon">🔍</div>
    <p>没有找到匹配的商品</p>
  </div>
</div>

<div class="page" id="page-cart">
  <h2 class="section-title">🛒 购物车</h2>
  <div id="cartList"></div>
  <div class="cart-summary" id="cartSummary" style="display:none">
    <div class="row"><span>商品总价</span><span>¥<span id="subTotal">0</span></span></div>
    <div class="row"><span>运费</span><span>¥<span id="shipping">0</span></span></div>
    <div class="row total-row"><span>应付总额</span><span>¥<span id="cartTotal">0</span></span></div>
    <button class="btn-checkout" onclick="openPayModal()">去结算</button>
  </div>
  <div class="empty-state" id="cartEmpty">
    <div class="icon">🛒</div>
    <p>购物车是空的，去首页选购吧</p>
    <button class="btn-primary" onclick="showPage('home')" style="margin-top:14px">去购物</button>
  </div>
</div>

<div class="page" id="page-login">
  <h2 class="section-title">👤 个人中心</h2>
  <div id="authArea">
    <div style="max-width:360px;margin:0 auto;background:#fff;padding:32px;border-radius:16px">
      <h3 style="text-align:center;margin-bottom:20px">登录 / 注册</h3>
      <div class="form-group"><label>用户名</label><input type="text" id="loginUser" placeholder="请输入用户名"></div>
      <div class="form-group"><label>密码</label><input type="password" id="loginPass" placeholder="请输入密码"></div>
      <button class="btn-primary" style="width:100%" onclick="doLogin()">登录</button>
      <p style="text-align:center;margin-top:12px;font-size:.8rem;color:#999">新用户输入用户名密码即自动注册</p>
    </div>
  </div>
  <div id="profileArea" style="display:none;max-width:480px;margin:0 auto">
    <div style="background:#fff;padding:28px;border-radius:16px;text-align:center;margin-bottom:16px">
      <div style="font-size:3rem;margin-bottom:8px">👤</div>
      <h3 id="profileName" style="margin-bottom:4px"></h3>
      <p style="color:#666;font-size:.9rem">欢迎回来！</p>
    </div>
    <div style="background:#fff;padding:20px;border-radius:16px">
      <h4 style="margin-bottom:12px">📦 我的订单</h4>
      <div id="orderList"><p style="color:#999;font-size:.85rem">暂无订单</p></div>
    </div>
    <div style="text-align:center;margin-top:16px">
      <button class="btn-primary" onclick="doLogout()">退出登录</button>
    </div>
  </div>
</div>

<div class="modal-overlay" id="payModal">
  <div class="modal">
    <h2>💳 确认订单</h2>
    <div class="order-list" id="payOrderList"></div>
    <div class="form-group"><label>收货人姓名</label><input type="text" id="payName" placeholder="请输入收货人姓名"></div>
    <div class="form-row">
      <div class="form-group"><label>手机号码</label><input type="tel" id="payPhone" placeholder="11位手机号"></div>
      <div class="form-group"><label>所在地区</label><input type="text" id="payRegion" placeholder="如：广东省广州市"></div>
    </div>
    <div class="form-group"><label>详细地址</label><textarea id="payAddress" rows="2" placeholder="街道、门牌号等"></textarea></div>
    <label style="font-size:.85rem;color:#555;margin-bottom:8px;display:block">选择支付方式</label>
    <div class="pay-methods">
      <div class="pay-method active" onclick="selectPay(this,'wechat')"><div class="icon">💚</div><div class="name">微信支付</div></div>
      <div class="pay-method" onclick="selectPay(this,'alipay')"><div class="icon">🔵</div><div class="name">支付宝</div></div>
      <div class="pay-method" onclick="selectPay(this,'card')"><div class="icon">💳</div><div class="name">银行卡</div></div>
    </div>
    <div style="display:flex;gap:10px;margin-top:8px">
      <button class="btn-secondary" style="flex:1" onclick="closePayModal()">取消</button>
      <button class="btn-primary" style="flex:1" onclick="confirmPay()">确认支付</button>
    </div>
  </div>
</div>

<div class="modal-overlay" id="processingModal">
  <div class="modal" style="text-align:center;padding:40px">
    <div class="spinner"></div>
    <p style="color:#666">正在处理支付...</p>
  </div>
</div>

<div class="modal-overlay" id="successModal">
  <div class="modal" style="text-align:center">
    <div class="success-icon">🎉</div>
    <h2>支付成功！</h2>
    <p style="color:#666;margin-bottom:20px">您的订单已生成，我们将尽快为您发货。</p>
    <button class="btn-primary" onclick="closeSuccessModal()">继续购物</button>
  </div>
</div>

<div class="toast" id="toast"></div>

<script>
const products=[
{id:1,name:'iPhone 15 Pro',cat:'手机数码',desc:'A17 Pro芯片，钛金属边框，4800万像素主摄',price:7999,icon:'📱'},
{id:2,name:'MacBook Air M3',cat:'电脑办公',desc:'13.6英寸Liquid视网膜屏，18小时超长续航',price:8999,icon:'💻'},
{id:3,name:'Sony WH-1000XM5',cat:'影音娱乐',desc:'行业领先主动降噪，30小时续航，佩戴舒适',price:2499,icon:'🎧'},
{id:4,name:'iPad Air 5',cat:'手机数码',desc:'M1芯片，10.9英寸全面屏，支持Apple Pencil',price:4399,icon:'📱'},
{id:5,name:'AirPods Pro 2',cat:'影音娱乐',desc:'H2芯片，自适应降噪，个性化空间音频',price:1899,icon:'🎧'},
{id:6,name:'Nintendo Switch OLED',cat:'游戏电玩',desc:'7英寸OLED屏，64GB存储，Joy-Con手柄',price:2099,icon:'🎮'},
{id:7,name:'Dyson V12 Detect',cat:'家用电器',desc:'激光探测灰尘，压电式声学传感，60分钟续航',price:4499,icon:'🏠'},
{id:8,name:'Kindle Paperwhite 5',cat:'图书文具',desc:'6.8英寸护眼屏，冷暖色温调节，IPX8防水',price:1099,icon:'📚'},
{id:9,name:'小米14 Ultra',cat:'手机数码',desc:'徕卡光学全焦段四摄，骁龙8 Gen3，5300mAh',price:6499,icon:'📱'},
{id:10,name:'戴森吹风机 HD15',cat:'家用电器',desc:'智能温控，快速干发，多种风嘴配件',price:3199,icon:'💨'},
{id:11,name:'Nike Air Force 1',cat:'服饰鞋包',desc:'经典纯白空军一号，牛皮鞋面，气垫缓震',price:799,icon:'👟'},
{id:12,name:'SK-II 神仙水 230ml',cat:'美妆护肤',desc:'PITERA精华，调节水油平衡，改善肤质',price:1540,icon:'✨'},
{id:13,name:'海尔双开门冰箱 535L',cat:'家用电器',desc:'一级能效，风冷无霜，智能温控，大容量',price:3299,icon:'❄️'},
{id:14,name:'乐高 法拉利 Daytona',cat:'玩具乐器',desc:'3778颗粒，1:8比例，SP3跑车模型',price:2899,icon:'🏎️'},
{id:15,name:'三只松鼠坚果礼盒',cat:'食品生鲜',desc:'每日坚果混合装，8种果仁，1.5kg大包装',price:168,icon:'🥜'},
{id:16,name:'雅马哈 P-125 电钢琴',cat:'玩具乐器',desc:'88键重锤键盘，CF音色引擎，内置音箱',price:3899,icon:'🎹'}
];

let payMethod='wechat';
let filteredProducts=[...products];

function getCart(){return JSON.parse(localStorage.getItem('cart')||'[]');}
function saveCart(cart){localStorage.setItem('cart',JSON.stringify(cart));updateCartCount();}
function getUser(){return JSON.parse(localStorage.getItem('user')||'null');}
function saveUser(user){localStorage.setItem('user',JSON.stringify(user));updateAuthUI();}
function getOrders(){return JSON.parse(localStorage.getItem('orders')||'[]');}
function saveOrders(orders){localStorage.setItem('orders',JSON.stringify(orders));}

function showToast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2000);}
function showPage(name){document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));document.getElementById('page-'+name).classList.add('active');if(name==='cart')renderCart();if(name==='login')updateAuthUI();}
function updateCartCount(){const cart=getCart();document.getElementById('cartCount').textContent=cart.reduce((s,i)=>s+i.qty,0);}

function doSearch(){
  const q=document.getElementById('searchInput').value.trim().toLowerCase();
  filteredProducts=q?products.filter(p=>p.name.toLowerCase().includes(q)||p.cat.includes(q)||p.desc.includes(q)):[...products];
  renderProducts();
}

function addToCart(pid){
  const cart=getCart();const idx=cart.findIndex(i=>i.id===pid);
  if(idx>=0){cart[idx].qty++;}else{const p=products.find(x=>x.id===pid);cart.push({id:p.id,name:p.name,price:p.price,icon:p.icon,qty:1});}
  saveCart(cart);showToast('已加入购物车');
}

function renderProducts(){
  const grid=document.getElementById('productGrid');const empty=document.getElementById('searchEmpty');
  document.getElementById('resultCount').textContent='共 '+filteredProducts.length+' 件商品'+(filteredProducts.length!==products.length?' (搜索结果)':'');
  if(filteredProducts.length===0){grid.innerHTML='';empty.style.display='block';return;}
  empty.style.display='none';
  grid.innerHTML=filteredProducts.map(p=>\`<div class="product-card"><div class="product-img">\${p.icon}</div><div class="product-info"><div class="cat">\${p.cat}</div><h3>\${p.name}</h3><p class="desc">\${p.desc}</p><div class="price">¥\${p.price.toLocaleString()}</div><button class="btn-add" onclick="addToCart(\${p.id})">加入购物车</button></div></div>\`).join('');
}

function renderCart(){
  const cart=getCart();const list=document.getElementById('cartList');const empty=document.getElementById('cartEmpty');const sum=document.getElementById('cartSummary');
  if(cart.length===0){list.innerHTML='';empty.style.display='block';sum.style.display='none';return;}
  empty.style.display='none';sum.style.display='block';
  list.innerHTML=cart.map((item,i)=>\`<div class="cart-item"><div class="item-img">\${item.icon}</div><div class="item-info"><h4>\${item.name}</h4><div class="item-price">¥\${item.price.toLocaleString()}</div></div><div class="qty-controls"><button onclick="changeQty(\${i},-1)">−</button><span>\${item.qty}</span><button onclick="changeQty(\${i},1)">+</button></div><button class="btn-remove" onclick="removeItem(\${i})">🗑</button></div>\`).join('');
  const sub=cart.reduce((s,i)=>s+i.price*i.qty,0);const ship=sub>=99?0:10;
  document.getElementById('subTotal').textContent=sub.toLocaleString();
  document.getElementById('shipping').textContent=ship.toLocaleString();
  document.getElementById('cartTotal').textContent=(sub+ship).toLocaleString();
}
function changeQty(idx,delta){const cart=getCart();cart[idx].qty+=delta;if(cart[idx].qty<=0)cart.splice(idx,1);saveCart(cart);renderCart();}
function removeItem(idx){const cart=getCart();cart.splice(idx,1);saveCart(cart);renderCart();showToast('已删除');}

function openPayModal(){
  const cart=getCart();if(cart.length===0)return;
  const sub=cart.reduce((s,i)=>s+i.price*i.qty,0);const ship=sub>=99?0:10;
  document.getElementById('payOrderList').innerHTML=cart.map(i=>\`<div class="oi"><span>\${i.name} x\${i.qty}</span><span>¥\${(i.price*i.qty).toLocaleString()}</span></div>\`).join('')+\`<div class="oi"><span>运费</span><span>¥\${ship}</span></div><div class="oi"><span>应付总额</span><span>¥\${(sub+ship).toLocaleString()}</span></div>\`;
  document.getElementById('payModal').classList.add('active');
}
function closePayModal(){document.getElementById('payModal').classList.remove('active');}
function selectPay(el,m){document.querySelectorAll('.pay-method').forEach(e=>e.classList.remove('active'));el.classList.add('active');payMethod=m;}
function confirmPay(){
  const name=document.getElementById('payName').value.trim();const phoneRaw=document.getElementById('payPhone').value.trim();const region=document.getElementById('payRegion').value.trim();const addr=document.getElementById('payAddress').value.trim();
  const phone=phoneRaw.replace(/\D/g,'');
  if(!name||!phoneRaw||!region||!addr){showToast('请填写完整的收货信息');return;}
  if(!/^1[3-9]\d{9}$/.test(phone)){showToast('请输入正确的11位手机号');return;}
  closePayModal();
  document.getElementById('processingModal').classList.add('active');
  setTimeout(()=>{document.getElementById('processingModal').classList.remove('active');document.getElementById('successModal').classList.add('active');saveOrder();},2000);
}
function saveOrder(){
  const cart=getCart();const sub=cart.reduce((s,i)=>s+i.price*i.qty,0);const ship=sub>=99?0:10;
  const orders=getOrders();orders.unshift({id:Date.now(),items:cart,total:sub+ship,time:new Date().toLocaleString(),status:'待发货'});saveOrders(orders);
  localStorage.removeItem('cart');saveCart([]);renderCart();renderOrders();
}
function closeSuccessModal(){document.getElementById('successModal').classList.remove('active');showPage('home');}

function doLogin(){const u=document.getElementById('loginUser').value.trim();const p=document.getElementById('loginPass').value.trim();if(!u||!p){showToast('请填写完整信息');return;}saveUser({name:u});showToast('登录成功');}
function doLogout(){localStorage.removeItem('user');updateAuthUI();showToast('已退出');}
function updateAuthUI(){
  const user=getUser();
  document.getElementById('authArea').style.display=user?'none':'block';
  document.getElementById('profileArea').style.display=user?'block':'none';
  if(user){document.getElementById('profileName').textContent=user.name;renderOrders();}
}
function renderOrders(){
  const orders=getOrders();const el=document.getElementById('orderList');
  if(orders.length===0){el.innerHTML='<p style="color:#999;font-size:.85rem">暂无订单</p>';return;}
  el.innerHTML=orders.map(o=>\`<div style="background:#f8f9fa;padding:12px;border-radius:8px;margin-bottom:8px"><div style="display:flex;justify-content:space-between;font-size:.85rem;margin-bottom:6px"><span style="color:#999">\${o.time}</span><span style="color:#667eea;font-weight:500">\${o.status}</span></div><div style="font-size:.85rem;color:#555;margin-bottom:4px">\${o.items.map(i=>i.name+' x'+i.qty).join('、')}</div><div style="font-size:.9rem;font-weight:700;color:#e74c3c">¥\${o.total.toLocaleString()}</div></div>\`).join('');
}
renderProducts();updateCartCount();
</script>
</body>
</html>`;

    return [{
      id: uuidv4(),
      filename: 'index.html',
      language: 'html',
      description: '极速商城 v2 - 16款商品、搜索、完整支付流程、订单管理',
      code: htmlCode,
    }];
  }

  private generateGenericSPA(taskTitle: string): GeneratedCodeFile[] {
    const htmlCode = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>智能工作台</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f8f9fa;min-height:100vh}
  .sidebar{width:240px;background:#1a1a2e;color:#fff;position:fixed;height:100vh;padding:24px 0}
  .sidebar .logo{padding:0 24px 24px;font-size:1.3rem;font-weight:700}
  .sidebar .menu-item{padding:12px 24px;cursor:pointer;transition:background .2s;display:flex;align-items:center;gap:10px}
  .sidebar .menu-item:hover,.sidebar .menu-item.active{background:rgba(255,255,255,.1)}
  .main{margin-left:240px;padding:32px}
  .page{display:none}
  .page.active{display:block}
  .card-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:20px}
  .card{background:#fff;border-radius:12px;padding:24px;box-shadow:0 2px 8px rgba(0,0,0,.06)}
  .card h3{margin-bottom:8px;color:#1a1a2e}
  .card p{color:#666;font-size:.9rem;line-height:1.5}
  .stat-row{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:24px}
  .stat-card{background:#fff;border-radius:12px;padding:20px;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.06)}
  .stat-card .num{font-size:1.8rem;font-weight:700;color:#667eea}
  .stat-card .label{font-size:.85rem;color:#999;margin-top:4px}
  .btn{padding:8px 20px;background:#1a1a2e;color:#fff;border:none;border-radius:6px;cursor:pointer;margin-top:12px}
  .form-group{margin-bottom:14px}
  .form-group label{display:block;margin-bottom:4px;font-size:.85rem;color:#555}
  .form-group input,.form-group textarea{width:100%;padding:10px;border:1px solid #ddd;border-radius:6px}
  .task-item{background:#fff;padding:14px 16px;border-radius:8px;margin-bottom:8px;display:flex;align-items:center;gap:12px;box-shadow:0 1px 4px rgba(0,0,0,.04)}
  .task-item input[type=checkbox]{width:18px;height:18px}
  .task-item.done{text-decoration:line-through;color:#999}
  .task-item .del{margin-left:auto;background:none;border:none;color:#e74c3c;cursor:pointer}
  .toast{position:fixed;bottom:20px;right:20px;background:#1a1a2e;color:#fff;padding:12px 20px;border-radius:8px;opacity:0;transition:.3s}
  .toast.show{opacity:1}
  @media(max-width:768px){.sidebar{display:none}.main{margin-left:0}}
</style>
</head>
<body>
<div class="sidebar">
  <div class="logo">⚡ 智能工作台</div>
  <div class="menu-item active" onclick="showTab('dashboard',this)">📊 数据概览</div>
  <div class="menu-item" onclick="showTab('tasks',this)">✅ 任务管理</div>
  <div class="menu-item" onclick="showTab('notes',this)">📝 备忘录</div>
  <div class="menu-item" onclick="showTab('settings',this)">⚙️ 设置</div>
</div>
<div class="main">
  <div class="page active" id="tab-dashboard">
    <h2 style="margin-bottom:20px">数据概览</h2>
    <div class="stat-row">
      <div class="stat-card"><div class="num" id="s1">12</div><div class="label">今日任务</div></div>
      <div class="stat-card"><div class="num" id="s2">8</div><div class="label">已完成</div></div>
      <div class="stat-card"><div class="num" id="s3">4</div><div class="label">待处理</div></div>
      <div class="stat-card"><div class="num" id="s4">87%</div><div class="label">完成率</div></div>
    </div>
    <div class="card-grid">
      <div class="card"><h3>📈 效率分析</h3><p>本周工作效率较上周提升 15%，主要得益于任务拆分和时间管理优化。</p><button class="btn" onclick="showToast('查看详情功能开发中')">查看详情</button></div>
      <div class="card"><h3>⏰ 时间分布</h3><p>开发工作占比 45%，会议沟通 20%，文档编写 15%，其他 20%。</p><button class="btn" onclick="showToast('查看详情功能开发中')">查看详情</button></div>
    </div>
  </div>
  <div class="page" id="tab-tasks">
    <h2 style="margin-bottom:20px">任务管理</h2>
    <div style="display:flex;gap:10px;margin-bottom:16px">
      <input type="text" id="taskInput" placeholder="输入新任务..." style="flex:1;padding:10px;border:1px solid #ddd;border-radius:6px">
      <button class="btn" onclick="addTask()">添加</button>
    </div>
    <div id="taskList"></div>
  </div>
  <div class="page" id="tab-notes">
    <h2 style="margin-bottom:20px">备忘录</h2>
    <div class="form-group"><label>标题</label><input type="text" id="noteTitle" placeholder="备忘标题"></div>
    <div class="form-group"><label>内容</label><textarea id="noteBody" rows="6" placeholder="备忘内容..."></textarea></div>
    <button class="btn" onclick="saveNote()">保存备忘</button>
    <div id="noteList" style="margin-top:20px"></div>
  </div>
  <div class="page" id="tab-settings">
    <h2 style="margin-bottom:20px">设置</h2>
    <div class="card" style="max-width:400px">
      <div class="form-group"><label>显示名称</label><input type="text" id="setName" value="用户"></div>
      <div class="form-group"><label>主题颜色</label><div style="display:flex;gap:8px;margin-top:4px"><span style="width:28px;height:28px;border-radius:50%;background:#1a1a2e;cursor:pointer;border:2px solid #667eea"></span><span style="width:28px;height:28px;border-radius:50%;background:#e74c3c;cursor:pointer"></span><span style="width:28px;height:28px;border-radius:50%;background:#27ae60;cursor:pointer"></span></div></div>
      <button class="btn" onclick="saveSettings()">保存设置</button>
    </div>
  </div>
</div>
<div class="toast" id="toast"></div>
<script>
function showToast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2000);}
function showTab(id,el){document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));document.querySelectorAll('.menu-item').forEach(m=>m.classList.remove('active'));document.getElementById('tab-'+id).classList.add('active');el.classList.add('active');if(id==='tasks')renderTasks();if(id==='notes')renderNotes();}
function getTasks(){return JSON.parse(localStorage.getItem('tasks')||'[]');}
function saveTasks(t){localStorage.setItem('tasks',JSON.stringify(t));updateStats();}
function addTask(){const inp=document.getElementById('taskInput');const v=inp.value.trim();if(!v)return;const t=getTasks();t.push({id:Date.now(),text:v,done:false});saveTasks(t);inp.value='';renderTasks();showToast('任务已添加');}
function toggleTask(id){const t=getTasks();const i=t.findIndex(x=>x.id===id);if(i>=0){t[i].done=!t[i].done;saveTasks(t);renderTasks();}}
function delTask(id){const t=getTasks();saveTasks(t.filter(x=>x.id!==id));renderTasks();showToast('已删除');}
function renderTasks(){const list=document.getElementById('taskList');const t=getTasks();list.innerHTML=t.length?t.map(x=>\`<div class="task-item \${x.done?'done':''}"><input type="checkbox" \${x.done?'checked':''} onchange="toggleTask(\${x.id})"><span>\${x.text}</span><button class="del" onclick="delTask(\${x.id})">删除</button></div>\`).join(''):'<p style="color:#999">暂无任务</p>';}
function updateStats(){const t=getTasks();const done=t.filter(x=>x.done).length;document.getElementById('s1').textContent=t.length;document.getElementById('s2').textContent=done;document.getElementById('s3').textContent=t.length-done;document.getElementById('s4').textContent=t.length?Math.round(done/t.length*100)+'%':'0%';}
function getNotes(){return JSON.parse(localStorage.getItem('notes')||'[]');}
function saveNote(){const title=document.getElementById('noteTitle').value.trim();const body=document.getElementById('noteBody').value.trim();if(!title||!body){showToast('请填写完整');return;}const n=getNotes();n.unshift({id:Date.now(),title,body,time:new Date().toLocaleString()});localStorage.setItem('notes',JSON.stringify(n));document.getElementById('noteTitle').value='';document.getElementById('noteBody').value='';renderNotes();showToast('备忘已保存');}
function renderNotes(){const list=document.getElementById('noteList');const n=getNotes();list.innerHTML=n.length?n.map(x=>\`<div class="card" style="margin-bottom:10px"><h3>\${x.title}</h3><p>\${x.body}</p><p style="font-size:.8rem;color:#999;margin-top:6px">\${x.time}</p></div>\`).join(''):'<p style="color:#999">暂无备忘</p>';}
function saveSettings(){showToast('设置已保存');}
updateStats();
</script>
</body>
</html>`;

    return [{
      id: uuidv4(),
      filename: 'index.html',
      language: 'html',
      description: '智能工作台 - 功能完整的单页应用',
      code: htmlCode,
    }];
  }

  private generateLiveStreamingSPA(): GeneratedCodeFile[] {
    const htmlCode = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>星耀直播 - 精彩不间断</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0f0f1a;color:#fff;min-height:100vh}
  .navbar{background:#16162a;padding:0 20px;display:flex;align-items:center;justify-content:space-between;height:56px;position:sticky;top:0;z-index:100}
  .navbar .logo{font-size:1.3rem;font-weight:700;background:linear-gradient(90deg,#ff6b6b,#feca57);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
  .navbar .search-box{flex:1;max-width:360px;margin:0 20px;position:relative}
  .navbar .search-box input{width:100%;padding:8px 14px 8px 36px;border:none;border-radius:8px;background:#252540;color:#fff;font-size:.85rem;outline:none}
  .navbar .search-box input::placeholder{color:#888}
  .navbar .search-box .icon{position:absolute;left:12px;top:50%;transform:translateY(-50%);font-size:.85rem;opacity:.6}
  .navbar .nav-links{display:flex;gap:18px;align-items:center}
  .navbar .nav-links a{color:#ccc;text-decoration:none;font-size:.85rem;cursor:pointer}
  .navbar .nav-links a:hover{color:#fff}
  .navbar .user-btn{background:#ff6b6b;border:none;color:#fff;padding:6px 14px;border-radius:6px;cursor:pointer;font-size:.8rem}
  .main{max-width:1400px;margin:0 auto;padding:20px;display:grid;grid-template-columns:220px 1fr 300px;gap:16px}
  @media(max-width:1100px){.main{grid-template-columns:1fr 300px}.sidebar-left{display:none}}
  @media(max-width:768px){.main{grid-template-columns:1fr;padding:10px}.sidebar-right{display:none}}
  .sidebar-left{background:#16162a;border-radius:12px;padding:14px;height:fit-content}
  .sidebar-left h3{font-size:.85rem;color:#888;margin-bottom:10px;text-transform:uppercase;letter-spacing:1px}
  .live-cat{padding:8px 10px;border-radius:6px;cursor:pointer;font-size:.85rem;color:#ccc;display:flex;align-items:center;gap:8px;transition:background .2s}
  .live-cat:hover,.live-cat.active{background:#252540;color:#fff}
  .live-center{background:#16162a;border-radius:12px;overflow:hidden}
  .video-player{aspect-ratio:16/9;background:#000;position:relative;display:flex;align-items:center;justify-content:center}
  .video-player .play-btn{width:64px;height:64px;background:rgba(255,107,107,.9);border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:1.6rem;transition:transform .2s}
  .video-player .play-btn:hover{transform:scale(1.1)}
  .video-player .live-badge{position:absolute;top:12px;left:12px;background:#e74c3c;color:#fff;padding:3px 10px;border-radius:4px;font-size:.75rem;font-weight:600}
  .video-player .viewer-count{position:absolute;top:12px;right:12px;background:rgba(0,0,0,.6);color:#fff;padding:3px 10px;border-radius:4px;font-size:.75rem}
  .video-controls{background:#1e1e36;padding:8px 14px;display:flex;align-items:center;gap:14px}
  .video-controls button{background:none;border:none;color:#ccc;cursor:pointer;font-size:1rem;padding:4px}
  .video-controls button:hover{color:#fff}
  .video-controls .progress{flex:1;height:4px;background:#333;border-radius:2px;cursor:pointer;position:relative}
  .video-controls .progress .bar{height:100%;width:35%;background:#ff6b6b;border-radius:2px}
  .video-controls .time{font-size:.75rem;color:#888;white-space:nowrap}
  .streamer-info{padding:14px;display:flex;align-items:center;gap:12px;border-bottom:1px solid #252540}
  .streamer-info .avatar{width:48px;height:48px;border-radius:50%;background:linear-gradient(135deg,#667eea,#764ba2);display:flex;align-items:center;justify-content:center;font-size:1.4rem}
  .streamer-info .info{flex:1}
  .streamer-info .info h3{font-size:1rem;margin-bottom:2px}
  .streamer-info .info p{font-size:.8rem;color:#888}
  .streamer-info .btn-follow{padding:6px 16px;background:#ff6b6b;border:none;color:#fff;border-radius:6px;cursor:pointer;font-size:.8rem}
  .streamer-info .btn-follow.followed{background:#333}
  .gift-bar{padding:10px 14px;display:flex;gap:8px;overflow-x:auto}
  .gift-item{background:#252540;border:none;color:#fff;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:.85rem;display:flex;align-items:center;gap:4px;transition:background .2s;white-space:nowrap}
  .gift-item:hover{background:#353560}
  .sidebar-right{background:#16162a;border-radius:12px;display:flex;flex-direction:column;height:calc(100vh - 96px);max-height:700px}
  .chat-header{padding:12px 14px;border-bottom:1px solid #252540;font-size:.85rem;color:#888}
  .chat-messages{flex:1;overflow-y:auto;padding:10px 14px;display:flex;flex-direction:column;gap:6px}
  .chat-msg{font-size:.82rem;line-height:1.4}
  .chat-msg .user{color:#feca57;font-weight:500}
  .chat-msg .gift{color:#ff6b6b}
  .chat-input{padding:10px 14px;border-top:1px solid #252540;display:flex;gap:8px}
  .chat-input input{flex:1;padding:8px 12px;border:none;border-radius:6px;background:#252540;color:#fff;font-size:.85rem;outline:none}
  .chat-input input::placeholder{color:#666}
  .chat-input button{background:#ff6b6b;border:none;color:#fff;padding:8px 14px;border-radius:6px;cursor:pointer;font-size:.8rem}
  .recommend{margin-top:16px}
  .recommend h3{font-size:.95rem;margin-bottom:10px}
  .rec-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px}
  .rec-card{background:#16162a;border-radius:10px;overflow:hidden;cursor:pointer;transition:transform .2s}
  .rec-card:hover{transform:translateY(-3px)}
  .rec-card .thumb{aspect-ratio:16/9;background:linear-gradient(135deg,#252540,#353560);display:flex;align-items:center;justify-content:center;font-size:2rem;position:relative}
  .rec-card .thumb .live-tag{position:absolute;top:6px;left:6px;background:#e74c3c;color:#fff;font-size:.65rem;padding:2px 6px;border-radius:3px}
  .rec-card .thumb .viewer{position:absolute;bottom:6px;right:6px;background:rgba(0,0,0,.6);color:#fff;font-size:.65rem;padding:2px 6px;border-radius:3px}
  .rec-card .rec-info{padding:8px 10px}
  .rec-card .rec-info h4{font-size:.8rem;margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .rec-card .rec-info p{font-size:.7rem;color:#888}
  .toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%) translateY(100px);background:#ff6b6b;color:#fff;padding:10px 20px;border-radius:8px;font-size:.9rem;opacity:0;transition:all .3s;z-index:200}
  .toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
</style>
</head>
<body>
<nav class="navbar">
  <div class="logo">🔴 星耀直播</div>
  <div class="search-box"><span class="icon">🔍</span><input type="text" placeholder="搜索主播或直播间..."></div>
  <div class="nav-links">
    <a>首页</a><a>分类</a><a>排行榜</a><a>关注</a>
    <button class="user-btn" onclick="toggleLogin()">登录</button>
  </div>
</nav>
<div class="main">
  <div class="sidebar-left">
    <h3>热门分类</h3>
    <div class="live-cat active">🎮 游戏直播</div>
    <div class="live-cat">🎵 音乐才艺</div>
    <div class="live-cat">💬 聊天交友</div>
    <div class="live-cat">🏀 体育赛事</div>
    <div class="live-cat">🎓 知识分享</div>
    <div class="live-cat">🍳 美食烹饪</div>
    <div class="live-cat">🎨 手工绘画</div>
    <div class="live-cat">🐶 萌宠日常</div>
  </div>
  <div class="live-center">
    <div class="video-player" id="videoPlayer">
      <div class="live-badge">● LIVE</div>
      <div class="viewer-count">👁 12.5万 人气</div>
      <div class="play-btn" id="playBtn" onclick="togglePlay()">▶</div>
    </div>
    <div class="video-controls">
      <button onclick="togglePlay()" id="ctrlPlay">▶</button>
      <div class="progress" onclick="seek(event)"><div class="bar" id="progressBar"></div></div>
      <span class="time" id="timeDisplay">01:24:36</span>
      <button>🔊</button>
      <button>⛶</button>
    </div>
    <div class="streamer-info">
      <div class="avatar">🎮</div>
      <div class="info"><h3>游戏大咖_小杰</h3><p>🔴 正在直播《黑神话：悟空》速通挑战</p></div>
      <button class="btn-follow" id="followBtn" onclick="toggleFollow()">+ 关注</button>
    </div>
    <div class="gift-bar">
      <button class="gift-item" onclick="sendGift('🌹','玫瑰',1)">🌹 玫瑰 ¥1</button>
      <button class="gift-item" onclick="sendGift('🚀','火箭',100)">🚀 火箭 ¥100</button>
      <button class="gift-item" onclick="sendGift('👑','皇冠',500)">👑 皇冠 ¥500</button>
      <button class="gift-item" onclick="sendGift('💎','钻石',1000)">💎 钻石 ¥1000</button>
      <button class="gift-item" onclick="sendGift('🎁','礼盒',50)">🎁 礼盒 ¥50</button>
      <button class="gift-item" onclick="sendGift('❤️','爱心',5)">❤️ 爱心 ¥5</button>
    </div>
    <div class="recommend" style="padding:14px">
      <h3>📺 推荐直播</h3>
      <div class="rec-grid" id="recGrid"></div>
    </div>
  </div>
  <div class="sidebar-right">
    <div class="chat-header">💬 弹幕互动 (1,286)</div>
    <div class="chat-messages" id="chatMessages"></div>
    <div class="chat-input">
      <input type="text" id="chatInput" placeholder="发弹幕参与互动..." onkeydown="if(event.key==='Enter')sendChat()">
      <button onclick="sendChat()">发送</button>
    </div>
  </div>
</div>
<div class="toast" id="toast"></div>
<script>
let isPlaying=false;
let isFollowed=false;
let progress=35;
let danmaku=[
{u:'小明',t:'主播技术真强！'},
{u:'游戏达人',t:'这波操作666'},
{u:'路人甲',t:'刚来，这是什么游戏？'},
{u:'铁粉_01',t:'关注了关注了'},
{u:'夜猫子',t:'深夜党报到'},
{u:'萌萌哒',t:'主播声音好听'},
{u:'老司机',t:'求带飞'},
{u:'新手村',t:'这游戏多少钱？'},
{u:'吃瓜群众',t:'打得漂亮！'},
{u:'打赏大佬',t:'🚀 火箭 x1',gift:true}
];
const recData=[
{id:1,title:'音乐才女_晓晓',cat:'音乐才艺',viewer:'8.2万',icon:'🎵'},
{id:2,title:'美食探店_阿强',cat:'美食烹饪',viewer:'5.1万',icon:'🍳'},
{id:3,title:'篮球解说_大伟',cat:'体育赛事',viewer:'15.3万',icon:'🏀'},
{id:4,title:'萌宠日常_咪咪',cat:'萌宠日常',viewer:'3.8万',icon:'🐱'},
{id:5,title:'编程教学_老陈',cat:'知识分享',viewer:'2.4万',icon:'💻'},
{id:6,title:'手工达人_小美',cat:'手工绘画',viewer:'1.9万',icon:'🎨'}
];
function showToast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2000);}
function togglePlay(){
  isPlaying=!isPlaying;const btn=document.getElementById('playBtn');const ctrl=document.getElementById('ctrlPlay');
  if(isPlaying){btn.style.display='none';ctrl.textContent='⏸';showToast('开始播放');}else{btn.style.display='flex';ctrl.textContent='▶';showToast('已暂停');}
}
function seek(e){const rect=e.currentTarget.getBoundingClientRect();const pct=(e.clientX-rect.left)/rect.width;progress=Math.round(pct*100);document.getElementById('progressBar').style.width=progress+'%';}
function toggleFollow(){
  isFollowed=!isFollowed;const btn=document.getElementById('followBtn');
  if(isFollowed){btn.textContent='✓ 已关注';btn.classList.add('followed');showToast('关注成功');}else{btn.textContent='+ 关注';btn.classList.remove('followed');showToast('已取消关注');}
}
function toggleLogin(){showToast('登录功能开发中');}
function sendGift(icon,name,price){showToast('送出 '+icon+' '+name+' ¥'+price);addDanmaku('我','送出 '+icon+' '+name+' x1',true);}
function sendChat(){const inp=document.getElementById('chatInput');const v=inp.value.trim();if(!v)return;addDanmaku('我',v);inp.value='';}
function addDanmaku(user,text,isGift){const box=document.getElementById('chatMessages');const div=document.createElement('div');div.className='chat-msg';div.innerHTML=isGift?'<span class="gift">'+user+' '+text+'</span>':'<span class="user">'+user+':</span> '+text;box.appendChild(div);box.scrollTop=box.scrollHeight;}
function renderDanmaku(){const box=document.getElementById('chatMessages');box.innerHTML='';danmaku.forEach(d=>addDanmaku(d.u,d.t,d.gift));}
function renderRec(){document.getElementById('recGrid').innerHTML=recData.map(r=>\`<div class="rec-card" onclick="showToast('进入直播间：\${r.title}')"><div class="thumb">\${r.icon}<span class="live-tag">LIVE</span><span class="viewer">\${r.viewer}</span></div><div class="rec-info"><h4>\${r.title}</h4><p>\${r.cat}</p></div></div>\`).join('');}
renderDanmaku();renderRec();
</script>
</body>
</html>`;

    return [{
      id: uuidv4(),
      filename: 'index.html',
      language: 'html',
      description: '星耀直播 - 完整直播平台单页应用（播放器、弹幕、礼物、推荐）',
      code: htmlCode,
    }];
  }

  private generateBlogSPA(): GeneratedCodeFile[] {
    const htmlCode = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>知行博客 - 分享技术与生活</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f8f9fa;color:#333;min-height:100vh}
  .navbar{background:#fff;padding:0 24px;display:flex;align-items:center;justify-content:space-between;height:60px;position:sticky;top:0;z-index:100;box-shadow:0 1px 4px rgba(0,0,0,.06)}
  .navbar .logo{font-size:1.3rem;font-weight:700;color:#1a1a2e}
  .navbar .nav-links{display:flex;gap:20px;align-items:center}
  .navbar .nav-links a{color:#555;text-decoration:none;font-size:.9rem;cursor:pointer}
  .navbar .nav-links a:hover{color:#1a1a2e}
  .navbar .write-btn{background:#1a1a2e;color:#fff;border:none;padding:8px 18px;border-radius:6px;cursor:pointer;font-size:.85rem}
  .hero{background:linear-gradient(135deg,#667eea,#764ba2);color:#fff;text-align:center;padding:60px 20px}
  .hero h1{font-size:2.2rem;margin-bottom:10px}
  .hero p{opacity:.9}
  .main{max-width:900px;margin:0 auto;padding:24px}
  .post-card{background:#fff;border-radius:12px;padding:20px;margin-bottom:16px;box-shadow:0 1px 4px rgba(0,0,0,.06);cursor:pointer;transition:box-shadow .2s}
  .post-card:hover{box-shadow:0 4px 16px rgba(0,0,0,.1)}
  .post-card .meta{display:flex;gap:10px;font-size:.8rem;color:#888;margin-bottom:8px}
  .post-card .meta .tag{background:#f0f0f5;padding:2px 8px;border-radius:4px;color:#667eea}
  .post-card h2{font-size:1.15rem;margin-bottom:8px;color:#1a1a2e}
  .post-card .excerpt{color:#666;font-size:.9rem;line-height:1.6;margin-bottom:10px}
  .post-card .footer{display:flex;justify-content:space-between;align-items:center;font-size:.8rem;color:#999}
  .post-card .footer .actions{display:flex;gap:14px}
  .post-card .footer .actions span{cursor:pointer}
  .post-card .footer .actions span:hover{color:#667eea}
  .editor{display:none;background:#fff;border-radius:12px;padding:24px;margin-bottom:16px}
  .editor.active{display:block}
  .editor h3{margin-bottom:14px}
  .editor input,.editor textarea{width:100%;padding:10px;border:1px solid #ddd;border-radius:8px;margin-bottom:12px;font-family:inherit;outline:none}
  .editor input:focus,.editor textarea:focus{border-color:#667eea}
  .editor .btn-group{display:flex;gap:10px}
  .editor button{padding:8px 20px;border:none;border-radius:6px;cursor:pointer;font-size:.85rem}
  .editor .btn-pub{background:#1a1a2e;color:#fff}
  .editor .btn-cancel{background:#f0f0f5;color:#555}
  .detail{display:none;background:#fff;border-radius:12px;padding:24px}
  .detail.active{display:block}
  .detail .back{color:#667eea;cursor:pointer;font-size:.9rem;margin-bottom:12px}
  .detail h1{font-size:1.5rem;margin-bottom:10px}
  .detail .content{line-height:1.8;color:#444;margin-top:16px}
  .detail .content p{margin-bottom:12px}
  .detail .content h3{margin:16px 0 8px;color:#1a1a2e}
  .detail .content code{background:#f4f4f8;padding:2px 6px;border-radius:4px;font-family:monospace;font-size:.9rem}
  .detail .content pre{background:#1a1a2e;color:#fff;padding:14px;border-radius:8px;overflow-x:auto;margin:10px 0}
  .toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%) translateY(100px);background:#1a1a2e;color:#fff;padding:10px 20px;border-radius:8px;font-size:.9rem;opacity:0;transition:all .3s;z-index:200}
  .toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
</style>
</head>
<body>
<nav class="navbar">
  <div class="logo">✍️ 知行博客</div>
  <div class="nav-links">
    <a onclick="showHome()">首页</a>
    <a onclick="showToast('分类功能开发中')">分类</a>
    <a onclick="showToast('标签功能开发中')">标签</a>
    <a onclick="showToast('关于页面开发中')">关于</a>
    <button class="write-btn" onclick="showEditor()">写文章</button>
  </div>
</nav>
<div class="hero"><h1>知行博客</h1><p>分享技术、记录生活、沉淀思考</p></div>
<div class="main">
  <div class="editor" id="editorPanel">
    <h3>📝 发布新文章</h3>
    <input type="text" id="postTitle" placeholder="文章标题">
    <input type="text" id="postTag" placeholder="标签，如：前端、React、生活">
    <textarea id="postBody" rows="8" placeholder="文章内容..."></textarea>
    <div class="btn-group">
      <button class="btn-pub" onclick="publishPost()">发布</button>
      <button class="btn-cancel" onclick="hideEditor()">取消</button>
    </div>
  </div>
  <div id="postList"></div>
  <div class="detail" id="postDetail">
    <div class="back" onclick="showHome()">← 返回列表</div>
    <div id="detailContent"></div>
  </div>
</div>
<div class="toast" id="toast"></div>
<script>
const defaultPosts=[
{id:1,title:'深入理解 React Hooks 原理',tag:'前端',author:'张三',date:'2024-06-15',likes:128,views:'2.3k',excerpt:'React Hooks 彻底改变了我们编写组件的方式。本文将深入探讨 useState、useEffect 等核心 Hook 的实现原理...',content:'<p>React Hooks 是 React 16.8 引入的新特性，它让我们可以在函数组件中使用状态和其他 React 特性。</p><h3>useState 原理</h3><p>useState 通过闭包和链表结构来管理组件状态。每次调用 useState，React 都会按顺序访问链表中的对应节点。</p><h3>useEffect 原理</h3><p>useEffect 用于处理副作用。React 会在每次渲染后比较依赖数组，决定是否需要重新执行 effect。</p>'},
{id:2,title:'Node.js 性能优化实践指南',tag:'后端',author:'李四',date:'2024-06-10',likes:96,views:'1.8k',excerpt:'本文总结了 Node.js 应用在生产环境中的常见性能瓶颈，以及对应的优化策略和最佳实践...',content:'<p>Node.js 凭借其事件驱动和非阻塞 I/O 模型，成为构建高并发应用的首选。但在实际生产环境中，我们仍然会遇到各种性能问题。</p><h3>内存泄漏排查</h3><p>使用 --inspect 标志启动 Node.js，配合 Chrome DevTools 进行内存分析。</p><h3>事件循环优化</h3><p>避免在事件循环中执行长时间运行的同步代码，使用 setImmediate 或 process.nextTick 进行任务拆分。</p>'},
{id:3,title:'我的 remote work 一年总结',tag:'生活',author:'王五',date:'2024-06-05',likes:234,views:'5.1k',excerpt:'从办公室到远程办公，这一年的转变让我重新思考了工作与生活的平衡。分享一些真实的心得体会...',content:'<p>一年前，我开始尝试远程办公。起初充满了新鲜感和自由感，但很快也遇到了各种挑战。</p><h3>时间管理</h3><p>远程办公最大的挑战是自我管理。没有固定的上下班时间，很容易陷入工作与生活界限模糊的状态。</p><h3>沟通效率</h3><p>异步沟通成为常态。学会用文字清晰表达想法，比面对面交流更加重要。</p>'},
{id:4,title:'TypeScript 高级类型体操',tag:'前端',author:'赵六',date:'2024-05-28',likes:167,views:'3.2k',excerpt:'从条件类型到模板字面量类型，TypeScript 的类型系统远比想象中强大。本文通过实例带你领略类型体操的魅力...',content:'<p>TypeScript 的类型系统是一门图灵完备的语言。通过巧妙地组合各种类型操作符，我们可以实现惊人的类型推导能力。</p><h3>条件类型</h3><p>条件类型允许我们根据类型关系选择不同的类型分支。</p><h3>映射类型</h3><p>映射类型可以基于已有类型创建新类型，是实现工具类型的基础。</p>'},
{id:5,title:'从零搭建微服务架构',tag:'架构',author:'孙七',date:'2024-05-20',likes:89,views:'1.5k',excerpt:'微服务不是银弹，但在合适的场景下它能带来巨大的收益。本文从一个实际项目出发，讲解微服务拆分和落地的完整过程...',content:'<p>微服务架构已经成为现代后端开发的主流选择。但如何正确拆分服务、如何保证服务间通信的可靠性，都是需要深思熟虑的问题。</p><h3>服务拆分原则</h3><p>按业务能力拆分，而非按技术层次拆分。每个服务应该围绕一个完整的业务领域构建。</p>'}
];
function getPosts(){return JSON.parse(localStorage.getItem('blog_posts')||JSON.stringify(defaultPosts));}
function savePosts(p){localStorage.setItem('blog_posts',JSON.stringify(p));}
function showToast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2000);}
function showEditor(){document.getElementById('editorPanel').classList.add('active');document.getElementById('postList').style.display='none';document.getElementById('postDetail').classList.remove('active');}
function hideEditor(){document.getElementById('editorPanel').classList.remove('active');document.getElementById('postList').style.display='block';}
function showHome(){document.getElementById('editorPanel').classList.remove('active');document.getElementById('postDetail').classList.remove('active');document.getElementById('postList').style.display='block';renderPosts();}
function publishPost(){const title=document.getElementById('postTitle').value.trim();const tag=document.getElementById('postTag').value.trim()||'随笔';const body=document.getElementById('postBody').value.trim();if(!title||!body){showToast('请填写标题和内容');return;}const p=getPosts();p.unshift({id:Date.now(),title,tag,author:'我',date:new Date().toLocaleDateString(),likes:0,views:'0',excerpt:body.substring(0,80)+'...',content:'<p>'+body.replace(/\n/g,'</p><p>')+'</p>'});savePosts(p);document.getElementById('postTitle').value='';document.getElementById('postTag').value='';document.getElementById('postBody').value='';hideEditor();renderPosts();showToast('文章发布成功');}
function likePost(id){const p=getPosts();const i=p.findIndex(x=>x.id===id);if(i>=0){p[i].likes++;savePosts(p);renderPosts();showToast('点赞成功');}}
function showDetail(id){const p=getPosts().find(x=>x.id===id);if(!p)return;document.getElementById('postList').style.display='none';document.getElementById('editorPanel').classList.remove('active');const d=document.getElementById('postDetail');d.classList.add('active');document.getElementById('detailContent').innerHTML='<div class="meta"><span class="tag">'+p.tag+'</span><span>'+p.author+' · '+p.date+'</span></div><h1>'+p.title+'</h1><div class="content">'+p.content+'</div><div style="margin-top:20px;padding-top:16px;border-top:1px solid #eee"><span style="cursor:pointer;color:#667eea" onclick="likePost('+p.id+')">❤️ '+p.likes+'</span></div>';}
function renderPosts(){const list=document.getElementById('postList');const p=getPosts();list.innerHTML=p.map(x=>\`<div class="post-card" onclick="showDetail(\${x.id})"><div class="meta"><span class="tag">\${x.tag}</span><span>\${x.author} · \${x.date}</span></div><h2>\${x.title}</h2><p class="excerpt">\${x.excerpt}</p><div class="footer"><div class="actions"><span onclick="event.stopPropagation();likePost(\${x.id})">❤️ \${x.likes}</span><span>👁 \${x.views}</span></div></div></div>\`).join('');}
renderPosts();
</script>
</body>
</html>`;

    return [{
      id: uuidv4(),
      filename: 'index.html',
      language: 'html',
      description: '知行博客 - 完整博客平台（文章列表、发布、详情、点赞）',
      code: htmlCode,
    }];
  }

  private generateVideoPlatformSPA(): GeneratedCodeFile[] {
    const htmlCode = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>极光影院 - 海量影视在线观看</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0d1117;color:#c9d1d9;min-height:100vh}
  .navbar{background:#161b22;padding:0 20px;display:flex;align-items:center;justify-content:space-between;height:58px;position:sticky;top:0;z-index:100;border-bottom:1px solid #30363d}
  .navbar .logo{font-size:1.25rem;font-weight:700;color:#58a6ff}
  .navbar .search-box{flex:1;max-width:400px;margin:0 20px;position:relative}
  .navbar .search-box input{width:100%;padding:8px 14px 8px 36px;border:1px solid #30363d;border-radius:8px;background:#0d1117;color:#c9d1d9;font-size:.85rem;outline:none}
  .navbar .search-box input:focus{border-color:#58a6ff}
  .navbar .search-box .icon{position:absolute;left:12px;top:50%;transform:translateY(-50%);font-size:.85rem;opacity:.5}
  .navbar .nav-links{display:flex;gap:18px;align-items:center}
  .navbar .nav-links a{color:#8b949e;text-decoration:none;font-size:.85rem;cursor:pointer}
  .navbar .nav-links a:hover{color:#fff}
  .hero{background:linear-gradient(180deg,#161b22,#0d1117);padding:30px 20px}
  .hero .featured{display:grid;grid-template-columns:2fr 1fr;gap:16px;max-width:1200px;margin:0 auto}
  @media(max-width:768px){.hero .featured{grid-template-columns:1fr}}
  .featured-main{aspect-ratio:16/9;background:#21262d;border-radius:12px;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden;cursor:pointer}
  .featured-main .bg{position:absolute;inset:0;background:linear-gradient(135deg,#1a2332,#2d1b2e);opacity:.8}
  .featured-main .content{position:relative;z-index:1;text-align:center}
  .featured-main .content .play{width:56px;height:56px;background:rgba(88,166,255,.9);border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 10px;font-size:1.4rem;color:#fff}
  .featured-main .content h2{color:#fff;margin-bottom:4px}
  .featured-main .content p{color:#8b949e;font-size:.85rem}
  .featured-side{display:flex;flex-direction:column;gap:12px}
  .side-card{flex:1;background:#21262d;border-radius:10px;padding:14px;display:flex;align-items:center;gap:12px;cursor:pointer;transition:background .2s}
  .side-card:hover{background:#30363d}
  .side-card .thumb{width:80px;height:56px;background:linear-gradient(135deg,#1a2332,#2d1b2e);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:1.4rem}
  .side-card .info h4{font-size:.85rem;color:#fff;margin-bottom:3px}
  .side-card .info p{font-size:.75rem;color:#8b949e}
  .main{max-width:1200px;margin:0 auto;padding:20px}
  .section-title{font-size:1.1rem;margin-bottom:14px;color:#fff;display:flex;align-items:center;gap:6px}
  .video-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px}
  .video-card{background:#161b22;border-radius:10px;overflow:hidden;cursor:pointer;transition:transform .2s}
  .video-card:hover{transform:translateY(-3px)}
  .video-card .thumb{aspect-ratio:16/9;background:linear-gradient(135deg,#1a2332,#2d1b2e);display:flex;align-items:center;justify-content:center;font-size:2.2rem;position:relative}
  .video-card .thumb .duration{position:absolute;bottom:6px;right:6px;background:rgba(0,0,0,.7);color:#fff;font-size:.7rem;padding:2px 5px;border-radius:3px}
  .video-card .info{padding:10px}
  .video-card .info h4{font-size:.85rem;color:#fff;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .video-card .info p{font-size:.75rem;color:#8b949e}
  .player-modal{position:fixed;inset:0;background:rgba(0,0,0,.85);display:none;align-items:center;justify-content:center;z-index:200;padding:20px}
  .player-modal.active{display:flex}
  .player-box{background:#161b22;border-radius:12px;max-width:900px;width:100%;overflow:hidden}
  .player-screen{aspect-ratio:16/9;background:#000;display:flex;align-items:center;justify-content:center;position:relative}
  .player-screen .big-play{width:64px;height:64px;background:rgba(88,166,255,.9);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:1.5rem;cursor:pointer}
  .player-info{padding:16px}
  .player-info h2{font-size:1.1rem;margin-bottom:6px}
  .player-info p{color:#8b949e;font-size:.85rem}
  .toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%) translateY(100px);background:#238636;color:#fff;padding:10px 20px;border-radius:8px;font-size:.9rem;opacity:0;transition:all .3s;z-index:200}
  .toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
</style>
</head>
<body>
<nav class="navbar">
  <div class="logo">🎬 极光影院</div>
  <div class="search-box"><span class="icon">🔍</span><input type="text" placeholder="搜索电影、剧集..."></div>
  <div class="nav-links"><a>首页</a><a>电影</a><a>剧集</a><a>综艺</a><a>动漫</a></div>
</nav>
<div class="hero">
  <div class="featured">
    <div class="featured-main" onclick="playVideo('星际穿越','克里斯托弗·诺兰执导科幻巨作')">
      <div class="bg"></div>
      <div class="content"><div class="play">▶</div><h2>星际穿越</h2><p>克里斯托弗·诺兰 · 科幻 / 冒险</p></div>
    </div>
    <div class="featured-side">
      <div class="side-card" onclick="playVideo('盗梦空间','诺兰经典烧脑神作')"><div class="thumb">🎭</div><div class="info"><h4>盗梦空间</h4><p>科幻 · 悬疑 · 9.3分</p></div></div>
      <div class="side-card" onclick="playVideo('千与千寻','宫崎骏经典动画')"><div class="thumb">🐉</div><div class="info"><h4>千与千寻</h4><p>动画 · 奇幻 · 9.4分</p></div></div>
      <div class="side-card" onclick="playVideo('肖申克的救赎','影史第一经典')"><div class="thumb">🔑</div><div class="info"><h4>肖申克的救赎</h4><p>剧情 · 犯罪 · 9.7分</p></div></div>
    </div>
  </div>
</div>
<div class="main">
  <h3 class="section-title">🔥 热播推荐</h3>
  <div class="video-grid" id="videoGrid"></div>
</div>
<div class="player-modal" id="playerModal" onclick="closePlayer(event)">
  <div class="player-box" onclick="event.stopPropagation()">
    <div class="player-screen"><div class="big-play" onclick="showToast('开始播放')">▶</div></div>
    <div class="player-info"><h2 id="playerTitle"></h2><p id="playerDesc"></p></div>
  </div>
</div>
<div class="toast" id="toast"></div>
<script>
const videos=[
{id:1,title:'流浪地球2',cat:'科幻',duration:'2:53:00',icon:'🌍',meta:'吴京 · 刘德华 · 8.3分'},
{id:2,title:'三体',cat:'科幻',duration:'45:00',icon:'🔭',meta:'张鲁一 · 于和伟 · 8.7分'},
{id:3,title:'狂飙',cat:'剧集',duration:'45:00',icon:'🚔',meta:'张译 · 张颂文 · 9.1分'},
{id:4,title:'漫长的季节',cat:'悬疑',duration:'60:00',icon:'🍂',meta:'范伟 · 秦昊 · 9.4分'},
{id:5,title:'奥本海默',cat:'传记',duration:'3:00:00',icon:'⚛️',meta:'基里安·墨菲 · 8.8分'},
{id:6,title:'灌篮高手',cat:'动画',duration:'2:04:00',icon:'🏀',meta:'井上雄彦 · 8.9分'},
{id:7,title:'毒舌律师',cat:'剧情',duration:'2:13:00',icon:'⚖️',meta:'黄子华 · 7.5分'},
{id:8,title:'宇宙探索编辑部',cat:'喜剧',duration:'1:58:00',icon:'🚀',meta:'杨皓宇 · 8.0分'}
];
function showToast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2000);}
function playVideo(title,desc){document.getElementById('playerTitle').textContent=title;document.getElementById('playerDesc').textContent=desc;document.getElementById('playerModal').classList.add('active');}
function closePlayer(e){if(e.target===document.getElementById('playerModal'))document.getElementById('playerModal').classList.remove('active');}
function renderGrid(){document.getElementById('videoGrid').innerHTML=videos.map(v=>\`<div class="video-card" onclick="playVideo('\${v.title}','\${v.meta}')"><div class="thumb">\${v.icon}<span class="duration">\${v.duration}</span></div><div class="info"><h4>\${v.title}</h4><p>\${v.cat} · \${v.meta}</p></div></div>\`).join('');}
renderGrid();
</script>
</body>
</html>`;

    return [{
      id: uuidv4(),
      filename: 'index.html',
      language: 'html',
      description: '极光影院 - 视频平台（播放器、影片列表、详情弹窗）',
      code: htmlCode,
    }];
  }

  private generateMusicPlatformSPA(): GeneratedCodeFile[] {
    const htmlCode = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>音悦台 - 发现好音乐</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#121212;color:#fff;min-height:100vh;padding-bottom:80px}
  .navbar{background:#070707;padding:0 20px;display:flex;align-items:center;justify-content:space-between;height:60px;position:sticky;top:0;z-index:100}
  .navbar .logo{font-size:1.3rem;font-weight:700;color:#1db954}
  .navbar .search-box{flex:1;max-width:400px;margin:0 20px}
  .navbar .search-box input{width:100%;padding:9px 14px;border:none;border-radius:20px;background:#242424;color:#fff;font-size:.85rem;outline:none}
  .navbar .search-box input::placeholder{color:#888}
  .navbar .nav-links{display:flex;gap:20px;align-items:center}
  .navbar .nav-links a{color:#b3b3b3;text-decoration:none;font-size:.85rem;cursor:pointer}
  .navbar .nav-links a:hover{color:#fff}
  .main{max-width:1200px;margin:0 auto;padding:24px}
  .section-title{font-size:1.3rem;margin-bottom:16px}
  .playlist-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:20px}
  .playlist-card{background:#181818;border-radius:8px;padding:14px;cursor:pointer;transition:background .2s}
  .playlist-card:hover{background:#282828}
  .playlist-card .cover{aspect-ratio:1;background:linear-gradient(135deg,#1a3a2f,#2d5a3f);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:3rem;margin-bottom:10px;position:relative}
  .playlist-card .cover .play-btn{position:absolute;bottom:8px;right:8px;width:40px;height:40px;background:#1db954;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:1rem;opacity:0;transform:translateY(4px);transition:all .2s;box-shadow:0 4px 12px rgba(0,0,0,.4)}
  .playlist-card:hover .cover .play-btn{opacity:1;transform:translateY(0)}
  .playlist-card h4{font-size:.9rem;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .playlist-card p{font-size:.8rem;color:#888}
  .song-list{background:#181818;border-radius:8px;padding:16px;margin-top:20px}
  .song-item{display:flex;align-items:center;gap:12px;padding:10px;border-radius:6px;cursor:pointer;transition:background .2s}
  .song-item:hover{background:#282828}
  .song-item .num{width:20px;text-align:center;color:#888;font-size:.85rem}
  .song-item .song-info{flex:1}
  .song-item .song-info h4{font-size:.9rem;margin-bottom:2px}
  .song-item .song-info p{font-size:.8rem;color:#888}
  .song-item .duration{color:#888;font-size:.8rem}
  .player-bar{position:fixed;bottom:0;left:0;right:0;background:#181818;border-top:1px solid #282828;padding:8px 20px;display:flex;align-items:center;gap:16px;z-index:100}
  .player-bar .song{display:flex;align-items:center;gap:10px;flex:1}
  .player-bar .song .thumb{width:48px;height:48px;background:linear-gradient(135deg,#1a3a2f,#2d5a3f);border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:1.4rem}
  .player-bar .song .info h4{font-size:.85rem}
  .player-bar .song .info p{font-size:.75rem;color:#888}
  .player-bar .controls{display:flex;align-items:center;gap:16px}
  .player-bar .controls button{background:none;border:none;color:#fff;cursor:pointer;font-size:1.2rem}
  .player-bar .controls .play-pause{width:36px;height:36px;background:#fff;color:#000;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:1rem}
  .player-bar .progress{flex:1;height:4px;background:#535353;border-radius:2px;cursor:pointer;position:relative}
  .player-bar .progress .bar{height:100%;width:30%;background:#1db954;border-radius:2px}
  .toast{position:fixed;bottom:80px;left:50%;transform:translateX(-50%) translateY(100px);background:#1db954;color:#fff;padding:10px 20px;border-radius:8px;font-size:.9rem;opacity:0;transition:all .3s;z-index:200}
  .toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
</style>
</head>
<body>
<nav class="navbar">
  <div class="logo">🎵 音悦台</div>
  <div class="search-box"><input type="text" placeholder="搜索歌曲、歌手、专辑..."></div>
  <div class="nav-links"><a>首页</a><a>发现</a><a>歌单</a><a>排行榜</a></div>
</nav>
<div class="main">
  <h2 class="section-title">🎧 为你推荐</h2>
  <div class="playlist-grid" id="playlistGrid"></div>
  <h2 class="section-title" style="margin-top:28px">🎶 热门单曲</h2>
  <div class="song-list" id="songList"></div>
</div>
<div class="player-bar">
  <div class="song">
    <div class="thumb">🎵</div>
    <div class="info"><h4 id="playingTitle">未在播放</h4><p id="playingArtist">选择一首歌曲</p></div>
  </div>
  <div class="controls">
    <button>⏮</button>
    <button class="play-pause" onclick="togglePlay()" id="playPauseBtn">▶</button>
    <button>⏭</button>
  </div>
  <div class="progress" onclick="seek(event)"><div class="bar" id="playerBar"></div></div>
</div>
<div class="toast" id="toast"></div>
<script>
const playlists=[
{id:1,name:'每日推荐',desc:'根据你的口味生成',icon:'🌅',color:'linear-gradient(135deg,#ff6b6b,#feca57)'},
{id:2,name:'华语流行',desc:'热门华语金曲',icon:'🎤',color:'linear-gradient(135deg,#667eea,#764ba2)'},
{id:3,name:'欧美经典',desc:'Billboard 热单',icon:'🎸',color:'linear-gradient(135deg,#11998e,#38ef7d)'},
{id:4,name:'电子音乐',desc:'EDM / House / Trance',icon:'🎛️',color:'linear-gradient(135deg,#fc466b,#3f5efb)'},
{id:5,name:'轻音乐',desc:'放松身心',icon:'🎹',color:'linear-gradient(135deg,#a8edea,#fed6e3)'},
{id:6,name:'摇滚精选',desc:'经典摇滚合集',icon:'🤘',color:'linear-gradient(135deg,#434343,#000)'}
];
const songs=[
{id:1,title:'晴天',artist:'周杰伦',duration:'4:29'},
{id:2,title:'起风了',artist:'买辣椒也用券',duration:'5:13'},
{id:3,title:'孤勇者',artist:'陈奕迅',duration:'4:16'},
{id:4,title:'漠河舞厅',artist:'柳爽',duration:'5:42'},
{id:5,title:'如愿',artist:'王菲',duration:'4:22'},
{id:6,title:'嘉宾',artist:'张远',duration:'4:36'},
{id:7,title:'花海',artist:'周杰伦',duration:'4:24'},
{id:8,title:'体面',artist:'于文文',duration:'4:12'}
];
let isPlaying=false;
let currentSong=null;
function showToast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2000);}
function playSong(s){currentSong=s;document.getElementById('playingTitle').textContent=s.title;document.getElementById('playingArtist').textContent=s.artist;isPlaying=true;document.getElementById('playPauseBtn').textContent='⏸';showToast('正在播放：'+s.title+' - '+s.artist);}
function togglePlay(){if(!currentSong){showToast('请先选择一首歌曲');return;}isPlaying=!isPlaying;document.getElementById('playPauseBtn').textContent=isPlaying?'⏸':'▶';showToast(isPlaying?'继续播放':'已暂停');}
function seek(e){const rect=e.currentTarget.getBoundingClientRect();const pct=(e.clientX-rect.left)/rect.width;document.getElementById('playerBar').style.width=Math.round(pct*100)+'%';}
function renderPlaylists(){document.getElementById('playlistGrid').innerHTML=playlists.map(p=>\`<div class="playlist-card" onclick="showToast('打开歌单：\${p.name}')"><div class="cover" style="background:\${p.color}">\${p.icon}<div class="play-btn">▶</div></div><h4>\${p.name}</h4><p>\${p.desc}</p></div>\`).join('');}
function renderSongs(){document.getElementById('songList').innerHTML=songs.map((s,i)=>\`<div class="song-item" onclick="playSong({title:'\${s.title}',artist:'\${s.artist}'})"><div class="num">\${i+1}</div><div class="song-info"><h4>\${s.title}</h4><p>\${s.artist}</p></div><div class="duration">\${s.duration}</div></div>\`).join('');}
renderPlaylists();renderSongs();
</script>
</body>
</html>`;

    return [{
      id: uuidv4(),
      filename: 'index.html',
      language: 'html',
      description: '音悦台 - 音乐平台（歌单、播放器、歌曲列表）',
      code: htmlCode,
    }];
  }

  private generateSocialSPA(): GeneratedCodeFile[] {
    const htmlCode = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>友邻圈 - 连接你我</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f0f2f5;color:#333;min-height:100vh}
  .navbar{background:#fff;padding:0 20px;display:flex;align-items:center;justify-content:space-between;height:56px;position:sticky;top:0;z-index:100;box-shadow:0 1px 2px rgba(0,0,0,.08)}
  .navbar .logo{font-size:1.3rem;font-weight:700;color:#1877f2}
  .navbar .search-box{flex:1;max-width:320px;margin:0 16px}
  .navbar .search-box input{width:100%;padding:8px 14px;border:none;border-radius:20px;background:#f0f2f5;font-size:.85rem;outline:none}
  .navbar .nav-links{display:flex;gap:20px;align-items:center}
  .navbar .nav-links a{color:#65676b;text-decoration:none;font-size:.9rem;cursor:pointer;font-weight:500}
  .navbar .nav-links a:hover{color:#1877f2}
  .main{max-width:680px;margin:0 auto;padding:20px}
  .post-composer{background:#fff;border-radius:12px;padding:14px;margin-bottom:16px}
  .post-composer .input-row{display:flex;gap:10px;align-items:center;margin-bottom:10px}
  .post-composer .avatar{width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,#667eea,#764ba2);display:flex;align-items:center;justify-content:center;color:#fff;font-size:1rem}
  .post-composer input{flex:1;padding:10px 14px;border:none;border-radius:20px;background:#f0f2f5;font-size:.9rem;outline:none}
  .post-composer .actions{display:flex;justify-content:space-around;padding-top:10px;border-top:1px solid #eee}
  .post-composer .actions button{background:none;border:none;color:#65676b;cursor:pointer;font-size:.85rem;display:flex;align-items:center;gap:4px;padding:6px 12px;border-radius:6px}
  .post-composer .actions button:hover{background:#f0f2f5}
  .feed-post{background:#fff;border-radius:12px;padding:14px;margin-bottom:14px}
  .feed-post .header{display:flex;align-items:center;gap:10px;margin-bottom:10px}
  .feed-post .header .avatar{width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,#667eea,#764ba2);display:flex;align-items:center;justify-content:center;color:#fff;font-size:1rem}
  .feed-post .header .info h4{font-size:.9rem}
  .feed-post .header .info p{font-size:.75rem;color:#65676b}
  .feed-post .content{font-size:.9rem;line-height:1.5;margin-bottom:10px}
  .feed-post .actions{display:flex;gap:8px;padding-top:10px;border-top:1px solid #eee}
  .feed-post .actions button{flex:1;background:none;border:none;color:#65676b;cursor:pointer;font-size:.8rem;padding:6px;display:flex;align-items:center;justify-content:center;gap:4px;border-radius:4px}
  .feed-post .actions button:hover{background:#f0f2f5}
  .feed-post .actions button.liked{color:#e74c3c}
  .toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%) translateY(100px);background:#1877f2;color:#fff;padding:10px 20px;border-radius:8px;font-size:.9rem;opacity:0;transition:all .3s;z-index:200}
  .toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
</style>
</head>
<body>
<nav class="navbar">
  <div class="logo">👥 友邻圈</div>
  <div class="search-box"><input type="text" placeholder="搜索好友、动态..."></div>
  <div class="nav-links"><a>首页</a><a>好友</a><a>消息</a><a>通知</a></div>
</nav>
<div class="main">
  <div class="post-composer">
    <div class="input-row">
      <div class="avatar">我</div>
      <input type="text" id="postInput" placeholder="分享你的新鲜事..." onkeydown="if(event.key==='Enter')publishPost()">
    </div>
    <div class="actions">
      <button onclick="showToast('图片功能开发中')">📷 图片</button>
      <button onclick="showToast('视频功能开发中')">🎥 视频</button>
      <button onclick="showToast('位置功能开发中')">📍 位置</button>
      <button onclick="publishPost()">📝 发布</button>
    </div>
  </div>
  <div id="feedList"></div>
</div>
<div class="toast" id="toast"></div>
<script>
const defaultFeed=[
{id:1,user:'小明',avatar:'😎',time:'5分钟前',content:'今天天气真好，出去跑了一圈，感觉整个人都精神了！🏃‍♂️',likes:12,comments:3,shares:1},
{id:2,user:'小红',avatar:'🌸',time:'20分钟前',content:'终于看完了《三体》全集，震撼到说不出话来。推荐大家都去读一读！📚',likes:28,comments:8,shares:5},
{id:3,user:'大伟',avatar:'🎮',time:'1小时前',content:'新买的机械键盘到了，手感无敌！打字变成了享受 ⌨️',likes:15,comments:6,shares:0},
{id:4,user:'小美',avatar:'🎨',time:'2小时前',content:'画了一幅新的水彩，大家觉得怎么样？欢迎提意见 🎨',likes:42,comments:15,shares:3},
{id:5,user:'阿强',avatar:'🍜',time:'3小时前',content:'周末做了一顿大餐，红烧肉、清蒸鱼、麻婆豆腐，全部光盘！🍽️',likes:36,comments:10,shares:2}
];
function getFeed(){return JSON.parse(localStorage.getItem('social_feed')||JSON.stringify(defaultFeed));}
function saveFeed(f){localStorage.setItem('social_feed',JSON.stringify(f));}
function showToast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2000);}
function publishPost(){const v=document.getElementById('postInput').value.trim();if(!v){showToast('请输入内容');return;}const f=getFeed();f.unshift({id:Date.now(),user:'我',avatar:'我',time:'刚刚',content:v,likes:0,comments:0,shares:0});saveFeed(f);document.getElementById('postInput').value='';renderFeed();showToast('发布成功');}
function likePost(id){const f=getFeed();const i=f.findIndex(x=>x.id===id);if(i>=0){f[i].likes++;saveFeed(f);renderFeed();}}
function renderFeed(){const list=document.getElementById('feedList');const f=getFeed();list.innerHTML=f.map(p=>\`<div class="feed-post"><div class="header"><div class="avatar">\${p.avatar}</div><div class="info"><h4>\${p.user}</h4><p>\${p.time}</p></div></div><div class="content">\${p.content}</div><div class="actions"><button onclick="likePost(\${p.id})">❤️ \${p.likes}</button><button onclick="showToast('评论功能开发中')">💬 \${p.comments}</button><button onclick="showToast('分享功能开发中')">↗️ \${p.shares}</button></div></div>\`).join('');}
renderFeed();
</script>
</body>
</html>`;

    return [{
      id: uuidv4(),
      filename: 'index.html',
      language: 'html',
      description: '友邻圈 - 社交平台（动态发布、点赞、信息流）',
      code: htmlCode,
    }];
  }
}
