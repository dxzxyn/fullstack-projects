"""检查admin用户"""
import asyncio
import asyncpg
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

async def check_admin():
    conn = await asyncpg.connect(
        host='111.230.114.142',
        port=5432,
        user='student',
        password='information123456',
        database='vectordb'
    )
    
    # 查询admin用户
    row = await conn.fetchrow("SELECT * FROM users WHERE username = 'admin'")
    
    if row:
        print(f"找到admin用户:")
        print(f"  ID: {row['id']}")
        print(f"  Username: {row['username']}")
        print(f"  Email: {row['email']}")
        print(f"  Password Hash: {row['hashed_password']}")
        
        # 验证密码
        is_valid = pwd_context.verify("admin123", row['hashed_password'])
        print(f"  密码验证结果: {is_valid}")
        
        # 生成新密码哈希
        new_hash = pwd_context.hash("admin123")
        print(f"  新生成的哈希: {new_hash}")
        
        # 更新密码
        await conn.execute(
            "UPDATE users SET hashed_password = $1 WHERE username = 'admin'",
            new_hash
        )
        print("  密码已更新为admin123的新哈希")
    else:
        print("未找到admin用户，创建新用户...")
        new_hash = pwd_context.hash("admin123")
        await conn.execute(
            "INSERT INTO users (username, email, hashed_password, created_at) VALUES ($1, $2, $3, NOW())",
            "admin", "admin@example.com", new_hash
        )
        print("admin用户已创建")
    
    await conn.close()

if __name__ == "__main__":
    asyncio.run(check_admin())
