import asyncio
from app.db.database import AsyncSessionLocal
from app.db.models_existing import KnowledgeBase, User
from sqlalchemy import select

async def check():
    async with AsyncSessionLocal() as db:
        # 检查用户
        result = await db.execute(select(User).where(User.username == 'admin'))
        user = result.scalar_one_or_none()
        print(f'Admin用户ID: {user.id if user else "None"}')
        
        # 检查知识库
        result = await db.execute(select(KnowledgeBase))
        kbs = result.scalars().all()
        print(f'知识库数量: {len(kbs)}')
        for kb in kbs:
            print(f'  - {kb.name} (owner_id: {kb.owner_id}, is_public: {kb.is_public})')

asyncio.run(check())
