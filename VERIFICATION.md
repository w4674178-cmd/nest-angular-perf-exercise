# 验证记录（真实命令与原始输出）

## 环境

- 日期：2026-12-28（UTC 10:15 前后实测）
- OS：Linux 7.0.0-58-generic x86_64
- Node：v24.22.1
- npm：10.9.4
- @nestjs/core：11.2.15
- @angular/core：19.2.25
- typescript：5.7.3

## 安装与前端类型检查

命令：

```bash
cd initial/backend && npm install --no-audit --no-fund
cd solution/backend && npm install --no-audit --no-fund
cd initial/frontend && npm install --no-audit --no-fund && npm run typecheck
cd solution/frontend && npm install --no-audit --no-fund && npm run typecheck
```

结果：四个工程均安装成功（后端各 100 packages，前端各 7 packages）；
initial 与 solution 前端 `tsc --noEmit` 均无错误退出。

## verifier 对 initial（期望 FAIL）

命令：

```bash
node verifier/verify.js initial
```

原始输出（退出码 1）：

```
target: initial (/home/hatch/workspace/clawhunt/delivery-21971/initial/backend)
building backend: npm run build

> catalog-backend-initial@1.0.0 build
> tsc -p tsconfig.json

[PASS] backend starts and /health responds — catalog backend listening on http://localhost:37361
[PASS] GET /products default page: 20 items, total 2000 — items=20 total=2000
[PASS] pagination: page 2 disjoint from page 1, total stable
[PASS] filter category=Electronics: total 400, all items match — total=400
[PASS] search q matches names — total=23
[PASS] GET /products/1 detail correct — {"id":1,"name":"Electronics Product 1","category":"Electronics","price":47,"stock":13,"supplierName":"Supplier 1","rating":1.7}
[PASS] GET /products/999999 returns 404 — status=404
[PASS] GET /orders: 10 items, total 800 — items=10 total=800
[PASS] filter orders status=paid: total 200, all match — total=200
[PASS] regression: product item field set unchanged — category,id,name,price,rating,stock,supplierName
[PASS] regression: order item field set unchanged — customerName,id,productId,quantity,status,total
[PASS] regression: page envelope field set unchanged — items,page,pageSize,total
[FAIL] performance: pageSize=100 median latency < 800ms (no N+1) — median=2439ms samples=2448/2437/2439
[FAIL] performance: repeat identical request median < 150ms (cache) — median=489ms samples=499/489/488/489/489
[FAIL] performance: orders pageSize=100 median latency < 800ms (no N+1) — median=1223ms samples=1223/1222

12 passed, 3 failed
RESULT: FAIL
```

## verifier 对 solution（期望 PASS）

命令：

```bash
node verifier/verify.js solution
```

原始输出（退出码 0）：

```
target: solution (/home/hatch/workspace/clawhunt/delivery-21971/solution/backend)
building backend: npm run build

> catalog-backend-solution@1.0.0 build
> tsc -p tsconfig.json

[PASS] backend starts and /health responds — catalog backend listening on http://localhost:43713
[PASS] GET /products default page: 20 items, total 2000 — items=20 total=2000
[PASS] pagination: page 2 disjoint from page 1, total stable
[PASS] filter category=Electronics: total 400, all items match — total=400
[PASS] search q matches names — total=23
[PASS] GET /products/1 detail correct — {"id":1,"name":"Electronics Product 1","category":"Electronics","price":47,"stock":13,"supplierName":"Supplier 1","rating":1.7}
[PASS] GET /products/999999 returns 404 — status=404
[PASS] GET /orders: 10 items, total 800 — items=10 total=800
[PASS] filter orders status=paid: total 200, all match — total=200
[PASS] regression: product item field set unchanged — category,id,name,price,rating,stock,supplierName
[PASS] regression: order item field set unchanged — customerName,id,productId,quantity,status,total
[PASS] regression: page envelope field set unchanged — items,page,pageSize,total
[PASS] performance: pageSize=100 median latency < 800ms (no N+1) — median=15ms samples=15/15/18
[PASS] performance: repeat identical request median < 150ms (cache) — median=1ms samples=2/1/1/1/1
[PASS] performance: orders pageSize=100 median latency < 800ms (no N+1) — median=14ms samples=14/14

15 passed, 0 failed
RESULT: PASS
```

## 结论

- initial：功能与回归 12 项全过，性能 3 项 FAIL（pageSize=100 中位
  2439ms、重复请求中位 489ms、orders 中位 1223ms），退出码 1。
- solution：15 项全过（pageSize=100 中位 15ms、重复请求中位 1ms、
  orders 中位 14ms），退出码 0。
- 阈值（800ms / 150ms / 800ms）与两边实测值之间都有数倍余量，
  机器差异不会误判；不同写法的正确优化同样可通过。
