import asyncio
from app.db.database import AsyncSessionLocal
from app.db.models_existing import Document
from sqlalchemy import select

async def check():
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Document))
        doc = result.scalar_one_or_none()
        if doc:
            print(f"文档ID: {doc.id}")
            print(f"文档标题: {doc.title}")
            print(f"创建时间: {doc.created_at}")
            print(f"内容长度: {doc.content_length}")
        else:
            print("没有文档")

asyncio.run(check())
