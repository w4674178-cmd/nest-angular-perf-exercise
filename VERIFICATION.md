# 验证记录（真实命令与原始输出）

## 环境

- 日期：2026-12-28 实测
- OS：Linux x86_64
- Node：v24.22.1
- npm：10.9.4
- @nestjs/core：11.2.15
- @angular/core：19.2.25
- typescript：5.7.3

注：原始输出中本机绝对路径已替换为相对路径，其余未改。

## 安装与前端构建

命令：

```bash
cd initial/backend && npm install --no-audit --no-fund
cd solution/backend && npm install --no-audit --no-fund
cd initial/frontend && npm install --no-audit --no-fund && npx ng build
cd solution/frontend && npm install --no-audit --no-fund && npx ng build
```

initial/frontend ng build 原始输出（退出码 0）：

```
❯ Building...
✔ Building...
Initial chunk files | Names         |  Raw size | Estimated transfer size
main.js             | main          | 132.50 kB |                38.36 kB
polyfills.js        | polyfills     |  34.59 kB |                11.33 kB

                    | Initial total | 167.08 kB |                49.69 kB

Application bundle generation complete. [4.917 seconds]

Output location: initial/frontend/dist/catalog-frontend
```

solution/frontend ng build 原始输出（退出码 0）：

```
❯ Building...
✔ Building...
Initial chunk files | Names         |  Raw size | Estimated transfer size
main.js             | main          | 141.66 kB |                41.01 kB
polyfills.js        | polyfills     |  34.59 kB |                11.33 kB

                    | Initial total | 176.24 kB |                52.34 kB

Application bundle generation complete. [3.762 seconds]

Output location: solution/frontend/dist/catalog-frontend
```

## verifier 对 initial（期望 FAIL）

命令：

```bash
node verifier/verify.js initial
```

原始输出（退出码 1）：

```
target: initial (initial/backend)
building backend: npm run build

> catalog-backend-initial@1.0.0 build
> tsc -p tsconfig.json

[PASS] backend starts and /health responds — catalog backend listening on http://localhost:38189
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
[FAIL] performance: pageSize=100 median latency < 800ms (no N+1) — median=2451ms samples=2451/2451/2445
[FAIL] performance: repeat identical request median < 150ms (cache) — median=492ms samples=490/492/492/491/495
[FAIL] performance: orders pageSize=100 median latency < 800ms (no N+1) — median=1225ms samples=1225/1224
[FAIL] frontend: OnPush change detection (or signals)
[FAIL] frontend: list row identity (trackBy or @for track)
[FAIL] frontend: no bulk render (pageSize <= 50 or virtual scroll)
[FAIL] frontend: duplicate requests de-duplicated (shareReplay/cache)

12 passed, 7 failed
RESULT: FAIL
```

## verifier 对 solution（期望 PASS）

命令：

```bash
node verifier/verify.js solution
```

原始输出（退出码 0）：

```
target: solution (solution/backend)
building backend: npm run build

> catalog-backend-solution@1.0.0 build
> tsc -p tsconfig.json

[PASS] backend starts and /health responds — catalog backend listening on http://localhost:37007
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
[PASS] performance: pageSize=100 median latency < 800ms (no N+1) — median=15ms samples=16/15/15
[PASS] performance: repeat identical request median < 150ms (cache) — median=2ms samples=2/2/2/3/1
[PASS] performance: orders pageSize=100 median latency < 800ms (no N+1) — median=14ms samples=14/14
[PASS] frontend: OnPush change detection (or signals)
[PASS] frontend: list row identity (trackBy or @for track)
[PASS] frontend: no bulk render (pageSize <= 50 or virtual scroll)
[PASS] frontend: duplicate requests de-duplicated (shareReplay/cache)

19 passed, 0 failed
RESULT: PASS
```

## 结论

- initial：功能与回归 12 项全过，性能 3 项 + 前端静态 4 项 FAIL，退出码 1。
- solution：19 项全过，退出码 0。initial/solution 前端 ng build 均成功。
- 阈值（800ms / 150ms / 800ms）与两边实测值之间都有数倍余量，
  机器差异不会误判；前端静态检查接受等效写法（signals、@for track、
  虚拟滚动、请求缓存），不同写法的正确优化同样可通过。
