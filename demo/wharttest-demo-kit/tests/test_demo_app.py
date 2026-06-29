from fastapi.testclient import TestClient
import pytest

from app import CARTS, ORDERS, TOKENS, app


client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_demo_state() -> None:
    TOKENS.clear()
    CARTS.clear()
    ORDERS.clear()


def login_token() -> str:
    response = client.post(
        "/api/login",
        json={"username": "demo", "password": "demo123456"},
    )
    assert response.status_code == 200
    return response.json()["token"]


def test_health() -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_login_rejects_wrong_password() -> None:
    response = client.post(
        "/api/login",
        json={"username": "demo", "password": "wrong"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "用户名或密码错误"


def test_product_list_has_demo_products() -> None:
    response = client.get("/api/products")
    assert response.status_code == 200
    items = response.json()["items"]
    assert len(items) == 3
    assert items[0]["name"] == "自动化测试课程"


def test_cart_add_and_list() -> None:
    token = login_token()
    add_response = client.post(
        f"/api/cart/items?token={token}",
        json={"product_id": 1, "quantity": 2},
    )
    assert add_response.status_code == 200
    assert add_response.json()["total"] == 398.0

    list_response = client.get(f"/api/cart?token={token}")
    assert list_response.status_code == 200
    assert list_response.json()["items"][0]["quantity"] == 2


def test_create_and_list_order() -> None:
    token = login_token()
    client.post(
        f"/api/cart/items?token={token}",
        json={"product_id": 2, "quantity": 1},
    )

    create_response = client.post(
        "/api/orders",
        json={
            "token": token,
            "receiver_name": "张三",
            "receiver_phone": "13800138000",
            "address": "上海市浦东新区测试路 100 号",
        },
    )
    assert create_response.status_code == 200
    order = create_response.json()
    assert order["id"].startswith("ORD-")
    assert order["total"] == 39.0

    list_response = client.get(f"/api/orders?token={token}")
    assert list_response.status_code == 200
    assert list_response.json()["items"][-1]["id"] == order["id"]
