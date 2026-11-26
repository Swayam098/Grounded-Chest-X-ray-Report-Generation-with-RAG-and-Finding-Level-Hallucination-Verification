import sys

sys.path.insert(0, '.')
from fastapi.testclient import TestClient

from app.main import create_app

app = create_app()
client = TestClient(app)

print('Testing 5 failed login attempts...')
for i in range(5):
    response = client.post(
        '/api/v1/auth/login',
        json={'email': 'admin@cxr-verify.local', 'password': 'wrongpassword'},
    )
    print(f'Attempt {i+1}: status={response.status_code}')
    assert response.status_code == 401, f'Expected 401, got {response.status_code}'
print('SUCCESS: All 5 attempts returned 401')
