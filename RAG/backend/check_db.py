import asyncio
from app.db.database import AsyncSessionLocal
from app.db.models_existing import User, KnowledgeBase, Document, ChatSession, ChatMessage
from sqlalchemy import select, func

async def check():
    async with AsyncSessionLocal() as db:
        # 用户表
        result = await db.execute(select(User))
        users = result.scalars().all()
        print(f"\n【用户表】共 {len(users)} 个用户:")
        for u in users:
            print(f"  - ID:{u.id} 用户名:{u.username} 邮箱:{u.email}")
        
        # 知识库表
        result = await db.execute(select(KnowledgeBase))
        kbs = result.scalars().all()
        print(f"\n【知识库表】共 {len(kbs)} 个知识库:")
        for kb in kbs:
            print(f"  - ID:{kb.id} 名称:{kb.name}")
            print(f"    描述:{kb.description[:50] if kb.description else '无'}...")
        
        # 文档表
        result = await db.execute(select(Document))
        docs = result.scalars().all()
        print(f"\n【文档表】共 {len(docs)} 个文档:")
        for doc in docs[:5]:  # 只显示前5个
            print(f"  - ID:{doc.id} 标题:{doc.title[:30]}...")
        if len(docs) > 5:
            print(f"    ... 还有 {len(docs)-5} 个文档")
        
        # 会话表
        result = await db.execute(select(ChatSession))
        sessions = result.scalars().all()
        print(f"\n【会话表】共 {len(sessions)} 个会话")
        
        # 消息表
        result = await db.execute(select(func.count(ChatMessage.id)))
        msg_count = result.scalar()
        print(f"\n【消息表】共 {msg_count} 条消息")

asyncio.run(check())
