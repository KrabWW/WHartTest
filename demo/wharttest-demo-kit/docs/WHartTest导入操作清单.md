# WHartTest 导入操作清单

## 1. 启动演示程序

在 `demo/wharttest-demo-kit` 目录执行：

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app:app --host 127.0.0.1 --port 18080 --reload
```

浏览器访问：

```text
http://127.0.0.1:18080
```

登录账号：

```text
demo / demo123456
```

## 2. 上传需求文档

进入 WHartTest：

```text
需求管理 -> 上传需求文档
```

推荐上传：

```text
docs/智能商城订单系统需求说明.md
```

上传后执行：

1. AI 拆分模块。
2. 检查模块边界。
3. 启动需求评审。
4. 查看评审报告。

## 3. 生成功能测试用例

进入：

```text
测试管理 -> 用例管理
```

操作：

1. 新建模块：`智能商城演示`。
2. 点击生成用例。
3. 选择已上传的需求文档。
4. 选择所有需求模块。
5. 测试类型选择：冒烟、功能、异常、边界。
6. 保存模块选择：`智能商城演示`。
7. 确认生成。

## 4. 配置 UI 自动化环境

如果 WHartTest 使用 Docker 部署，目标地址填写：

```text
http://host.docker.internal:18080
```

如果 WHartTest 和演示程序都直接跑在同一台机器本地进程里，目标地址填写：

```text
http://127.0.0.1:18080
```

## 5. 推荐 UI 自动化场景

1. 登录成功：输入 `demo/demo123456`，点击登录，进入商品页。
2. 登录失败：输入错误密码，页面展示失败提示。
3. 加入购物车：登录后进入商品页，点击第一个商品的加入购物车按钮。
4. 提交订单：进入购物车页，填写收货信息，提交订单成功。
5. 查询订单：进入订单页，看到刚提交的订单记录。

## 6. 稳定元素选择器

常用 `data-testid`：

```text
login-username
login-password
login-submit
login-message
nav-products
product-card-1
add-cart-1
cart-refresh
cart-items
cart-total
order-receiver
order-phone
order-address
order-submit
orders-refresh
order-list
```

## 7. API 自动化材料

接口文档：

```text
docs/智能商城API接口说明.md
```

可优先创建这些接口用例：

1. 健康检查。
2. 登录成功。
3. 登录失败。
4. 查询商品列表。
5. 登录后加入购物车。
6. 创建订单。
7. 查询订单列表。
