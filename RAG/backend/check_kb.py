import asyncio
from app.db.database import AsyncSessionLocal
from app.db.models_existing import KnowledgeBase
from sqlalchemy import select

async def check():
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(KnowledgeBase))
        kbs = result.scalars().all()
        print(f'知识库数量: {len(kbs)}')
        for kb in kbs:
            print(f'  - {kb.name}')

asyncio.run(check())
