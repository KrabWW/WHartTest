from __future__ import annotations

from dataclasses import dataclass
from typing import Any
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field


app = FastAPI(title="WHartTest Demo Shop", version="1.0.0")


@dataclass(frozen=True)
class Product:
    id: int
    name: str
    price: float
    stock: int
    category: str


PRODUCTS = [
    Product(1, "自动化测试课程", 199.0, 20, "课程"),
    Product(2, "缺陷管理模板", 39.0, 50, "模板"),
    Product(3, "测试报告服务", 299.0, 8, "服务"),
]

USERS = {"demo": {"password": "demo123456", "name": "演示用户"}}
TOKENS: dict[str, str] = {}
CARTS: dict[str, dict[int, int]] = {}
ORDERS: dict[str, list[dict[str, Any]]] = {}


class LoginRequest(BaseModel):
    username: str = Field(min_length=1)
    password: str = Field(min_length=1)


class CartItemRequest(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=99)


class OrderCreateRequest(BaseModel):
    token: str
    receiver_name: str = Field(min_length=1)
    receiver_phone: str = Field(min_length=6)
    address: str = Field(min_length=4)


def product_to_dict(product: Product) -> dict[str, Any]:
    return {
        "id": product.id,
        "name": product.name,
        "price": product.price,
        "stock": product.stock,
        "category": product.category,
    }


def find_product(product_id: int) -> Product:
    for product in PRODUCTS:
        if product.id == product_id:
            return product
    raise HTTPException(status_code=404, detail="商品不存在")


def require_user(token: str) -> str:
    username = TOKENS.get(token)
    if not username:
        raise HTTPException(status_code=401, detail="登录状态无效")
    return username


def cart_snapshot(username: str) -> dict[str, Any]:
    items = []
    total = 0.0
    for product_id, quantity in CARTS.get(username, {}).items():
        product = find_product(product_id)
        subtotal = round(product.price * quantity, 2)
        total += subtotal
        items.append(
            {
                "product": product_to_dict(product),
                "quantity": quantity,
                "subtotal": subtotal,
            }
        )
    return {"items": items, "total": round(total, 2)}


def page(title: str, body: str) -> HTMLResponse:
    return HTMLResponse(
        f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{title}</title>
  <style>
    body {{ margin: 0; font-family: Arial, "Microsoft YaHei", sans-serif; background: #f6f8fb; color: #17202a; }}
    header {{ background: #1f2937; color: white; padding: 16px 28px; display: flex; justify-content: space-between; align-items: center; }}
    nav a {{ color: white; margin-left: 18px; text-decoration: none; }}
    main {{ max-width: 960px; margin: 28px auto; padding: 0 20px; }}
    section {{ background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 24px; margin-bottom: 18px; }}
    label {{ display: block; margin: 12px 0 6px; font-weight: 600; }}
    input {{ width: 100%; box-sizing: border-box; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; }}
    button {{ margin-top: 14px; padding: 10px 14px; border: 0; border-radius: 6px; background: #2563eb; color: white; cursor: pointer; }}
    button.secondary {{ background: #475569; }}
    .grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }}
    .card {{ border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; background: #ffffff; }}
    .muted {{ color: #64748b; }}
    .status {{ margin-top: 12px; min-height: 24px; font-weight: 600; }}
    .success {{ color: #047857; }}
    .error {{ color: #b91c1c; }}
  </style>
</head>
<body>
  <header>
    <strong data-testid="app-title">智能商城 Demo</strong>
    <nav>
      <a data-testid="nav-login" href="/">登录</a>
      <a data-testid="nav-products" href="/products">商品</a>
      <a data-testid="nav-cart" href="/cart">购物车</a>
      <a data-testid="nav-orders" href="/orders">订单</a>
    </nav>
  </header>
  <main>{body}</main>
</body>
</html>"""
    )


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/login")
def login(payload: LoginRequest) -> dict[str, str]:
    user = USERS.get(payload.username)
    if not user or user["password"] != payload.password:
        raise HTTPException(status_code=401, detail="用户名或密码错误")
    token = f"demo-{uuid4().hex}"
    TOKENS[token] = payload.username
    CARTS.setdefault(payload.username, {})
    ORDERS.setdefault(payload.username, [])
    return {"token": token, "username": payload.username, "display_name": user["name"]}


@app.get("/api/products")
def list_products() -> dict[str, list[dict[str, Any]]]:
    return {"items": [product_to_dict(product) for product in PRODUCTS]}


@app.post("/api/cart/items")
def add_cart_item(payload: CartItemRequest, token: str) -> dict[str, Any]:
    username = require_user(token)
    product = find_product(payload.product_id)
    if payload.quantity > product.stock:
        raise HTTPException(status_code=400, detail="库存不足")
    cart = CARTS.setdefault(username, {})
    cart[payload.product_id] = cart.get(payload.product_id, 0) + payload.quantity
    if cart[payload.product_id] > product.stock:
        raise HTTPException(status_code=400, detail="购物车数量超过库存")
    return cart_snapshot(username)


@app.get("/api/cart")
def get_cart(token: str) -> dict[str, Any]:
    username = require_user(token)
    return cart_snapshot(username)


@app.post("/api/orders")
def create_order(payload: OrderCreateRequest) -> dict[str, Any]:
    username = require_user(payload.token)
    snapshot = cart_snapshot(username)
    if not snapshot["items"]:
        raise HTTPException(status_code=400, detail="购物车为空")
    order = {
        "id": f"ORD-{uuid4().hex[:8].upper()}",
        "receiver_name": payload.receiver_name,
        "receiver_phone": payload.receiver_phone,
        "address": payload.address,
        "status": "已提交",
        "items": snapshot["items"],
        "total": snapshot["total"],
    }
    ORDERS.setdefault(username, []).append(order)
    CARTS[username] = {}
    return order


@app.get("/api/orders")
def list_orders(token: str) -> dict[str, list[dict[str, Any]]]:
    username = require_user(token)
    return {"items": ORDERS.get(username, [])}


@app.get("/", response_class=HTMLResponse)
def login_page() -> HTMLResponse:
    return page(
        "智能商城 Demo - 登录",
        """
<section>
  <h1>登录</h1>
  <p class="muted">演示账号：demo / demo123456</p>
  <label for="username">用户名</label>
  <input data-testid="login-username" id="username" value="demo" />
  <label for="password">密码</label>
  <input data-testid="login-password" id="password" type="password" value="demo123456" />
  <button data-testid="login-submit" onclick="login()">登录</button>
  <div data-testid="login-message" id="message" class="status"></div>
</section>
<script>
async function login() {
  const username = document.querySelector('[data-testid="login-username"]').value;
  const password = document.querySelector('[data-testid="login-password"]').value;
  const response = await fetch('/api/login', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({username, password})
  });
  const message = document.querySelector('[data-testid="login-message"]');
  if (response.ok) {
    const data = await response.json();
    localStorage.setItem('demoToken', data.token);
    message.className = 'status success';
    message.textContent = '登录成功，正在进入商品页';
    setTimeout(() => location.href = '/products', 500);
  } else {
    message.className = 'status error';
    message.textContent = '登录失败';
  }
}
</script>
""",
    )


@app.get("/products", response_class=HTMLResponse)
def products_page() -> HTMLResponse:
    cards = "".join(
        f"""
<div class="card" data-testid="product-card-{product.id}">
  <h2>{product.name}</h2>
  <p class="muted">{product.category}</p>
  <p>价格：{product.price:.2f}</p>
  <p>库存：{product.stock}</p>
  <button data-testid="add-cart-{product.id}" onclick="addToCart({product.id})">加入购物车</button>
</div>"""
        for product in PRODUCTS
    )
    return page(
        "智能商城 Demo - 商品",
        f"""
<section>
  <h1>商品列表</h1>
  <div class="grid">{cards}</div>
  <div data-testid="product-message" id="message" class="status"></div>
</section>
<script>
async function addToCart(productId) {{
  const token = localStorage.getItem('demoToken');
  const response = await fetch('/api/cart/items?token=' + encodeURIComponent(token || ''), {{
    method: 'POST',
    headers: {{'Content-Type': 'application/json'}},
    body: JSON.stringify({{product_id: productId, quantity: 1}})
  }});
  const message = document.querySelector('[data-testid="product-message"]');
  if (response.ok) {{
    message.className = 'status success';
    message.textContent = '已加入购物车';
  }} else {{
    message.className = 'status error';
    message.textContent = '加入失败，请先登录';
  }}
}}
</script>
""",
    )


@app.get("/cart", response_class=HTMLResponse)
def cart_page() -> HTMLResponse:
    return page(
        "智能商城 Demo - 购物车",
        """
<section>
  <h1>购物车</h1>
  <button data-testid="cart-refresh" onclick="loadCart()">刷新购物车</button>
  <div data-testid="cart-items" id="items"></div>
  <h2 data-testid="cart-total" id="total">总计：0.00</h2>
  <label for="receiver">收货人</label>
  <input data-testid="order-receiver" id="receiver" value="张三" />
  <label for="phone">手机号</label>
  <input data-testid="order-phone" id="phone" value="13800138000" />
  <label for="address">地址</label>
  <input data-testid="order-address" id="address" value="上海市浦东新区测试路 100 号" />
  <button data-testid="order-submit" onclick="submitOrder()">提交订单</button>
  <div data-testid="cart-message" id="message" class="status"></div>
</section>
<script>
async function loadCart() {
  const token = localStorage.getItem('demoToken');
  const response = await fetch('/api/cart?token=' + encodeURIComponent(token || ''));
  const items = document.querySelector('[data-testid="cart-items"]');
  const total = document.querySelector('[data-testid="cart-total"]');
  if (!response.ok) {
    items.textContent = '请先登录';
    return;
  }
  const data = await response.json();
  items.innerHTML = data.items.map((item, index) => `<p data-testid="cart-item-${index}">${item.product.name} x ${item.quantity} = ${item.subtotal}</p>`).join('');
  total.textContent = '总计：' + data.total.toFixed(2);
}
async function submitOrder() {
  const token = localStorage.getItem('demoToken');
  const response = await fetch('/api/orders', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      token,
      receiver_name: document.querySelector('[data-testid="order-receiver"]').value,
      receiver_phone: document.querySelector('[data-testid="order-phone"]').value,
      address: document.querySelector('[data-testid="order-address"]').value
    })
  });
  const message = document.querySelector('[data-testid="cart-message"]');
  if (response.ok) {
    const data = await response.json();
    message.className = 'status success';
    message.textContent = '订单提交成功：' + data.id;
    loadCart();
  } else {
    message.className = 'status error';
    message.textContent = '订单提交失败';
  }
}
loadCart();
</script>
""",
    )


@app.get("/orders", response_class=HTMLResponse)
def orders_page() -> HTMLResponse:
    return page(
        "智能商城 Demo - 订单",
        """
<section>
  <h1>订单查询</h1>
  <button data-testid="orders-refresh" onclick="loadOrders()">刷新订单</button>
  <div data-testid="order-list" id="orders"></div>
</section>
<script>
async function loadOrders() {
  const token = localStorage.getItem('demoToken');
  const response = await fetch('/api/orders?token=' + encodeURIComponent(token || ''));
  const container = document.querySelector('[data-testid="order-list"]');
  if (!response.ok) {
    container.textContent = '请先登录';
    return;
  }
  const data = await response.json();
  container.innerHTML = data.items.map((order, index) => `<div class="card" data-testid="order-record-${index}"><strong>${order.id}</strong><p>${order.status}</p><p>金额：${order.total}</p></div>`).join('');
}
loadOrders();
</script>
""",
    )
