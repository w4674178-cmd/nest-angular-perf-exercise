# Nest.js + Angular 性能优化（中等）

商品目录 / 订单列表接口与前端列表的性能优化题。初始版本功能正确但很慢，
你的任务是在**不改变接口契约**的前提下把它优化到指标以内。

## 场景

- 后端：Nest.js 服务，内存数据集（2000 个商品、800 个订单、50 个供应商、
  100 个客户），用固定 12ms/次的模拟 DB 延迟代表真实数据库往返。
- 前端：Angular 商品列表组件，调用后端 `/products` 接口渲染。

## 初始版本慢在哪

后端 `initial/backend/src/catalog.service.ts`：

1. **N+1 查询**：列表里每一行都单独串行查一次供应商、一次评分
   （订单列表每行单独查客户）。pageSize=100 时一次请求要跑 200 次
   DB 往返，约 2.4 秒。
2. **无缓存**：相同请求每次都重跑全部查询，重复请求约 0.49 秒。
3. **无索引**：每次列表请求全表扫描过滤。

前端 `initial/frontend/src/app/`：

1. 默认变更检测（无 `OnPush`）。
2. `*ngFor` 无 `trackBy`，列表整体重渲染。
3. 一次加载 500 行全部渲染（无分页）。
4. 初始化时发两次相同的 HTTP 请求（无请求去重）。

## 接口契约（不许改）

| 路由 | 说明 |
|---|---|
| `GET /health` | `{status:"ok"}` |
| `GET /products?page&pageSize&category&q` | `{items,total,page,pageSize}`，item 字段：`id,name,category,price,stock,supplierName,rating` |
| `GET /products/:id` | 单个商品（同上字段），不存在返回 404 |
| `GET /orders?page&pageSize&status` | `{items,total,page,pageSize}`，item 字段：`id,productId,customerName,quantity,status,total` |

默认 page=1、pageSize=20；total 必须是过滤后的总数。

## 目标指标（verifier 阈值）

- `GET /products?pageSize=100`（不同页）中位延迟 **< 800ms**（初始约 2400ms）
- 相同请求重复访问中位延迟 **< 150ms**（初始约 490ms）
- `GET /orders?pageSize=100` 中位延迟 **< 800ms**（初始约 1200ms）
- 功能与回归检查全部通过（总数、分页、筛选、搜索、详情、404、字段形状）
- 前端静态检查通过：OnPush（或 signals）、trackBy（或 @for track）、
  不批量渲染（分页 ≤50 或虚拟滚动）、重复请求去重（shareReplay/缓存）

阈值留了很大余量：只要消除 N+1 并加缓存（或等效优化）即可通过，
不要求与参考解写法一致。

## 目录

```
initial/    初始 workspace（慢，但功能正确）
  backend/    Nest.js 后端
  frontend/   Angular 前端
solution/   参考解（接口契约与 initial 一致）
  backend/
  frontend/
verifier/   验证脚本（零依赖，Node >= 18）
README.md / LICENSE-NOTES.md / VERIFICATION.md
```

## 如何运行

后端（initial 和 solution 相同方式）：

```bash
cd initial/backend        # 或 solution/backend
npm install
npm run build
PORT=3000 npm start
# curl 'http://localhost:3000/products?page=1&pageSize=20'
```

前端为 Angular 19 工程（standalone 组件），可构建也可本地启动
（先按上面启动后端，前端默认连 http://localhost:3000）：

```bash
cd initial/frontend       # 或 solution/frontend
npm install
npm run build             # ng build，产物在 dist/
npm start                 # ng serve，http://localhost:4200
npm run typecheck         # 仅类型检查
```

## 如何验证

```bash
node verifier/verify.js initial    # 期望：功能全过，性能 3 项 + 前端 4 项 FAIL，退出码 1
node verifier/verify.js solution   # 期望：19 项全 PASS，退出码 0
```

verifier 会自动构建并启动被测后端、跑完检查后关闭。也可以传任意
后端目录路径验证自己的实现：`node verifier/verify.js <backend-dir>`。

## 参考解做了什么

- 后端：供应商/评分/客户改为整页批量查询（一次往返）；按
  category/status/id 建内存索引；列表接口加 30 秒 TTL 响应缓存。
- 前端：`OnPush` + `trackBy` + 服务端分页（20 行/页）+
  `shareReplay` 请求去重/缓存 + async pipe。

## 实测结果（2026-12-28，Node v24.22.1 / Linux x86_64）

`node verifier/verify.js <initial|solution>` 实测中位延迟，原始输出见
[VERIFICATION.md](VERIFICATION.md)：

| 检查 | 阈值 | initial 实测 | solution 实测 |
|---|---|---|---|
| `GET /products?pageSize=100`（不同页） | < 800ms | 2451ms | 15ms |
| 相同请求重复访问（缓存） | < 150ms | 492ms | 2ms |
| `GET /orders?pageSize=100` | < 800ms | 1225ms | 14ms |

initial：12 项功能/回归全过，性能 3 项 + 前端静态 4 项 FAIL（退出码 1）。
solution：19 项全 PASS（退出码 0）。initial / solution 前端 `ng build`
均成功（initial 初始包 167.08 kB、solution 176.24 kB，raw size）。
