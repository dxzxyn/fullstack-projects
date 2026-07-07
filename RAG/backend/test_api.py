import urllib.request
import urllib.error

# 使用已有的token
token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhZG1pbiIsInR5cGUiOiJhY2Nlc3MiLCJleHAiOjE3ODE2MTAxNzV9.T6NsOhDrbfTdIlX2xc9GOlnymZ9SI_nbjv5OML4-LU8"

# 测试知识库API
req = urllib.request.Request(
    "http://localhost:8002/api/v1/knowledge-bases",
    headers={"Authorization": f"Bearer {token}"}
)

try:
    with urllib.request.urlopen(req) as response:
        print(f"Status: {response.status}")
        print(f"Response: {response.read().decode()[:500]}")
except urllib.error.HTTPError as e:
    print(f"Error: {e.code}")
    print(f"Response: {e.read().decode()[:500]}")
