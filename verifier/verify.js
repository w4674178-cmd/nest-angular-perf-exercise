#!/usr/bin/env node
/**
 * Verifier for the Nest.js + Angular performance-optimization task.
 *
 * Usage: node verifier/verify.js <initial|solution|path-to-backend-dir>
 *
 * Builds the target backend (npm run build), starts it on a free port,
 * then checks:
 *  - functional correctness (totals, pagination, filters, detail, 404)
 *  - regression (response shapes / field sets unchanged)
 *  - performance (large-page latency, repeat-request latency)
 *
 * Expected: initial FAILS the performance checks (functional passes),
 * solution PASSES everything. Any correct optimization that keeps the
 * API contract should also pass — thresholds are generous on purpose.
 * No dependencies beyond Node >= 18 (global fetch).
 */
'use strict';
const { spawn, execSync } = require('child_process');
const path = require('path');
const net = require('net');
const fs = require('fs');

const target = process.argv[2] || 'solution';
const root = path.resolve(__dirname, '..');
const backendDir =
  target === 'initial' || target === 'solution'
    ? path.join(root, target, 'backend')
    : path.resolve(target);

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) passed++;
  else failed++;
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`);
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

async function main() {
  console.log(`target: ${target} (${path.relative(process.cwd(), backendDir) || backendDir})`);
  console.log('building backend: npm run build');
  execSync('npm run build', { cwd: backendDir, stdio: 'inherit' });

  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn('node', ['dist/main.js'], {
    cwd: backendDir,
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => (serverLog += d));
  server.stderr.on('data', (d) => (serverLog += d));

  async function get(p) {
    const t0 = performance.now();
    const res = await fetch(base + p);
    const body = await res.json().catch(() => null);
    return { status: res.status, body, ms: performance.now() - t0 };
  }

  try {
    // wait for health
    let up = false;
    for (let i = 0; i < 100 && !up; i++) {
      try {
        const r = await get('/health');
        up = r.status === 200 && r.body && r.body.status === 'ok';
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    check('backend starts and /health responds', up, serverLog.trim().split('\n')[0] || '');
    if (!up) throw new Error('backend did not start');

    // ---- functional correctness ----
    const list = await get('/products');
    check(
      'GET /products default page: 20 items, total 2000',
      list.status === 200 && list.body.items.length === 20 && list.body.total === 2000,
      `items=${list.body?.items?.length} total=${list.body?.total}`,
    );

    const page2 = await get('/products?page=2&pageSize=20');
    const ids1 = new Set(list.body.items.map((i) => i.id));
    check(
      'pagination: page 2 disjoint from page 1, total stable',
      page2.body.total === 2000 && page2.body.items.every((i) => !ids1.has(i.id)),
    );

    const filtered = await get('/products?category=Electronics&pageSize=5');
    check(
      'filter category=Electronics: total 400, all items match',
      filtered.body.total === 400 &&
        filtered.body.items.every((i) => i.category === 'Electronics'),
      `total=${filtered.body?.total}`,
    );

    const searched = await get('/products?q=' + encodeURIComponent('Books Product 4'));
    check(
      'search q matches names',
      searched.body.total > 0 &&
        searched.body.items.every((i) => i.name.includes('Books Product 4')),
      `total=${searched.body?.total}`,
    );

    const detail = await get('/products/1');
    check(
      'GET /products/1 detail correct',
      detail.status === 200 &&
        detail.body.id === 1 &&
        detail.body.category === 'Electronics' &&
        typeof detail.body.supplierName === 'string' &&
        detail.body.supplierName.length > 0 &&
        typeof detail.body.rating === 'number',
      JSON.stringify(detail.body),
    );

    const missing = await get('/products/999999');
    check('GET /products/999999 returns 404', missing.status === 404, `status=${missing.status}`);

    const orders = await get('/orders?pageSize=10');
    check(
      'GET /orders: 10 items, total 800',
      orders.body.items.length === 10 && orders.body.total === 800,
      `items=${orders.body?.items?.length} total=${orders.body?.total}`,
    );

    const paid = await get('/orders?status=paid&pageSize=5');
    check(
      'filter orders status=paid: total 200, all match',
      paid.body.total === 200 && paid.body.items.every((i) => i.status === 'paid'),
      `total=${paid.body?.total}`,
    );

    // ---- regression: response shapes ----
    const productKeys = Object.keys(list.body.items[0]).sort().join(',');
    check(
      'regression: product item field set unchanged',
      productKeys === 'category,id,name,price,rating,stock,supplierName',
      productKeys,
    );
    const orderKeys = Object.keys(orders.body.items[0]).sort().join(',');
    check(
      'regression: order item field set unchanged',
      orderKeys === 'customerName,id,productId,quantity,status,total',
      orderKeys,
    );
    const pageKeys = Object.keys(list.body).sort().join(',');
    check(
      'regression: page envelope field set unchanged',
      pageKeys === 'items,page,pageSize,total',
      pageKeys,
    );

    // ---- performance ----
    // Large page, distinct pages each time so a cache alone cannot pass:
    // this catches the N+1. Initial: 100 rows x 2 sequential 12ms
    // queries ~= 2400ms. Batched: ~24ms. Threshold 800ms is generous.
    const largeTimes = [];
    for (const p of [3, 4, 5]) {
      const r = await get(`/products?page=${p}&pageSize=100`);
      if (r.body.items.length !== 100) throw new Error('large page wrong size');
      largeTimes.push(r.ms);
    }
    const largeMedian = median(largeTimes);
    check(
      'performance: pageSize=100 median latency < 800ms (no N+1)',
      largeMedian < 800,
      `median=${largeMedian.toFixed(0)}ms samples=${largeTimes.map((t) => t.toFixed(0)).join('/')}`,
    );

    // Repeat identical request: catches missing cache / re-computation.
    // Initial: 20 rows x 2 x 12ms ~= 480ms every time. Cached: ~ms.
    await get('/products?page=7&pageSize=20'); // warm-up
    const repeatTimes = [];
    for (let i = 0; i < 5; i++) {
      repeatTimes.push((await get('/products?page=7&pageSize=20')).ms);
    }
    const repeatMedian = median(repeatTimes);
    check(
      'performance: repeat identical request median < 150ms (cache)',
      repeatMedian < 150,
      `median=${repeatMedian.toFixed(0)}ms samples=${repeatTimes.map((t) => t.toFixed(0)).join('/')}`,
    );

    // Orders large page: same N+1 pattern on the second resource.
    const orderTimes = [];
    for (const p of [2, 3]) {
      orderTimes.push((await get(`/orders?page=${p}&pageSize=100`)).ms);
    }
    const orderMedian = median(orderTimes);
    check(
      'performance: orders pageSize=100 median latency < 800ms (no N+1)',
      orderMedian < 800,
      `median=${orderMedian.toFixed(0)}ms samples=${orderTimes.map((t) => t.toFixed(0)).join('/')}`,
    );

    // ---- frontend interaction/rendering (static checks) ----
    // Static source checks: rendering performance cannot be measured
    // headlessly here, so verify the known anti-patterns are gone.
    // Patterns accept equivalent correct implementations (signals,
    // @for track, virtual scroll, request cache) — not only the
    // reference solution's exact spelling.
    const frontendDir = path.join(path.dirname(backendDir), 'frontend', 'src');
    if (fs.existsSync(frontendDir)) {
      let src = '';
      const walk = (d) => {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
          const f = path.join(d, e.name);
          if (e.isDirectory()) walk(f);
          else if (e.name.endsWith('.ts') || e.name.endsWith('.html')) src += fs.readFileSync(f, 'utf8') + '\n';
        }
      };
      walk(frontendDir);
      src = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''); // strip comments
      check('frontend: OnPush change detection (or signals)',
        /ChangeDetectionStrategy\.OnPush|signal\s*\(|computed\s*\(/.test(src));
      check('frontend: list row identity (trackBy or @for track)',
        /trackBy\s*:\s*\w|@for\s*\([^)]*track\s+\w/.test(src));
      check('frontend: no bulk render (pageSize <= 50 or virtual scroll)',
        !/pageSize\s*=\s*(?:[6-9]\d|\d{3,})/.test(src) && !/list\(\s*1\s*,\s*(?:[6-9]\d|\d{3,})/.test(src)
        || /cdk-virtual-scroll|virtualScroll/.test(src));
      check('frontend: duplicate requests de-duplicated (shareReplay/cache)',
        /shareReplay|cache/i.test(src));
    }
  } finally {
    server.kill('SIGTERM');
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  console.log(failed === 0 ? 'RESULT: PASS' : 'RESULT: FAIL');
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('verifier error:', err.message);
  console.log('RESULT: FAIL');
  process.exit(1);
});
