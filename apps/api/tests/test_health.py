"""Health check tests."""

from fastapi.testclient import TestClient

from app.main import create_app


def test_health_check():
    """Test that /health returns 200 and {'status': 'ok'}."""
    app = create_app()
    client = TestClient(app)
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_readiness_check():
    """Test that /ready returns 200 and {'status': 'ok'}."""
    app = create_app()
    client = TestClient(app)
    response = client.get("/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
