# 智能商城 API 接口说明

## 1. 服务地址

本机直接访问：

```text
http://127.0.0.1:18080
```

WHartTest Docker 容器访问宿主机服务时建议使用：

```text
http://host.docker.internal:18080
```

## 2. 健康检查

### GET /api/health

用于确认演示服务是否启动。

成功响应：

```json
{
  "status": "ok"
}
```

## 3. 登录接口

### POST /api/login

请求体：

```json
{
  "username": "demo",
  "password": "demo123456"
}
```

成功响应：

```json
{
  "token": "demo-xxxx",
  "username": "demo",
  "display_name": "演示用户"
}
```

失败响应：

```json
{
  "detail": "用户名或密码错误"
}
```

测试点：

1. 正确账号密码登录成功。
2. 错误密码返回 401。
3. 用户名或密码为空时返回参数错误。

## 4. 商品接口

### GET /api/products

成功响应：

```json
{
  "items": [
    {
      "id": 1,
      "name": "自动化测试课程",
      "price": 199.0,
      "stock": 20,
      "category": "课程"
    }
  ]
}
```

测试点：

1. 返回状态码为 200。
2. 商品数量不少于 3 个。
3. 每个商品包含 `id`、`name`、`price`、`stock`、`category` 字段。

## 5. 购物车接口

### POST /api/cart/items?token={token}

请求体：

```json
{
  "product_id": 1,
  "quantity": 1
}
```

成功响应：

```json
{
  "items": [
    {
      "product": {
        "id": 1,
        "name": "自动化测试课程",
        "price": 199.0,
        "stock": 20,
        "category": "课程"
      },
      "quantity": 1,
      "subtotal": 199.0
    }
  ],
  "total": 199.0
}
```

异常响应：

```json
{
  "detail": "登录状态无效"
}
```

```json
{
  "detail": "库存不足"
}
```

### GET /api/cart?token={token}

返回当前用户购物车。

测试点：

1. 登录后加入商品成功。
2. 无效 token 返回 401。
3. 不存在的商品 ID 返回 404。
4. 加入数量超过库存时返回 400。
5. 总价等于各商品小计之和。

## 6. 订单接口

### POST /api/orders

请求体：

```json
{
  "token": "demo-xxxx",
  "receiver_name": "张三",
  "receiver_phone": "13800138000",
  "address": "上海市浦东新区测试路 100 号"
}
```

成功响应：

```json
{
  "id": "ORD-1234ABCD",
  "receiver_name": "张三",
  "receiver_phone": "13800138000",
  "address": "上海市浦东新区测试路 100 号",
  "status": "已提交",
  "items": [],
  "total": 199.0
}
```

异常响应：

```json
{
  "detail": "购物车为空"
}
```

### GET /api/orders?token={token}

返回当前用户订单列表。

测试点：

1. 购物车有商品时可以创建订单。
2. 购物车为空时创建订单失败。
3. 创建订单后订单号以 `ORD-` 开头。
4. 创建订单后订单状态为“已提交”。
5. 创建订单后购物车清空。
6. 订单列表包含新创建的订单。
