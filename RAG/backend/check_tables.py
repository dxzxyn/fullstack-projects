"""检查数据库表结构"""
import asyncio
import asyncpg

async def check_tables():
    conn = await asyncpg.connect(
        host='111.230.114.142',
        port=5432,
        user='student',
        password='information123456',
        database='vectordb'
    )
    
    # 获取knowledge_bases表结构
    print("=== knowledge_bases 表结构 ===")
    columns = await conn.fetch("""
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = 'knowledge_bases'
        ORDER BY ordinal_position
    """)
    
    for col in columns:
        nullable = "NULL" if col['is_nullable'] == 'YES' else "NOT NULL"
        print(f"  {col['column_name']}: {col['data_type']} {nullable}")
    
    # 获取chat_sessions表结构
    print("\n=== chat_sessions 表结构 ===")
    columns = await conn.fetch("""
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = 'chat_sessions'
        ORDER BY ordinal_position
    """)
    
    for col in columns:
        nullable = "NULL" if col['is_nullable'] == 'YES' else "NOT NULL"
        print(f"  {col['column_name']}: {col['data_type']} {nullable}")
    
    # 获取documents表结构
    print("\n=== documents 表结构 ===")
    columns = await conn.fetch("""
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = 'documents'
        ORDER BY ordinal_position
    """)
    
    for col in columns:
        nullable = "NULL" if col['is_nullable'] == 'YES' else "NOT NULL"
        print(f"  {col['column_name']}: {col['data_type']} {nullable}")
    
    # 获取chat_messages表结构
    print("\n=== chat_messages 表结构 ===")
    columns = await conn.fetch("""
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = 'chat_messages'
        ORDER BY ordinal_position
    """)
    
    for col in columns:
        nullable = "NULL" if col['is_nullable'] == 'YES' else "NOT NULL"
        print(f"  {col['column_name']}: {col['data_type']} {nullable}")
    
    await conn.close()

if __name__ == "__main__":
    asyncio.run(check_tables())
