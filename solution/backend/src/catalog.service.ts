import { Injectable, NotFoundException } from '@nestjs/common';
import { ORDERS, PRODUCTS, ProductRow, SimulatedDb } from './data';

export interface PageQuery {
  page?: string;
  pageSize?: string;
  category?: string;
  q?: string;
  status?: string;
}

function parsePage(query: PageQuery) {
  const page = Math.max(1, parseInt(query.page ?? '1', 10) || 1);
  const pageSize = Math.min(500, Math.max(1, parseInt(query.pageSize ?? '20', 10) || 20));
  return { page, pageSize };
}

/**
 * REFERENCE SOLUTION — same API contract as initial/, with the fixes:
 * 1. Batched queries: suppliers/ratings/customers for a whole page are
 *    fetched in ONE round trip each (kills the N+1).
 * 2. In-memory indexes by category/status/id (no full-table scans).
 * 3. Short-TTL response cache for list endpoints (identical repeat
 *    requests are served without touching the DB).
 * Pagination was already correct in initial/ and is kept identical.
 */
@Injectable()
export class CatalogService {
  private readonly db = new SimulatedDb();
  private readonly cache = new Map<string, { at: number; value: unknown }>();
  private static readonly CACHE_TTL_MS = 30_000;

  private readonly productsById = new Map(PRODUCTS.map((p) => [p.id, p]));
  private readonly productsByCategory = new Map<string, ProductRow[]>();
  private readonly ordersByStatus = new Map<string, typeof ORDERS>();

  constructor() {
    for (const p of PRODUCTS) {
      const list = this.productsByCategory.get(p.category) ?? [];
      list.push(p);
      this.productsByCategory.set(p.category, list);
    }
    for (const o of ORDERS) {
      const list = this.ordersByStatus.get(o.status) ?? [];
      list.push(o);
      this.ordersByStatus.set(o.status, list);
    }
  }

  private cached<T>(key: string): T | undefined {
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CatalogService.CACHE_TTL_MS) {
      return hit.value as T;
    }
    return undefined;
  }

  private store(key: string, value: unknown) {
    this.cache.set(key, { at: Date.now(), value });
  }

  async listProducts(query: PageQuery) {
    const { page, pageSize } = parsePage(query);
    const key = `products:${page}:${pageSize}:${query.category ?? ''}:${query.q ?? ''}`;
    const hit = this.cached(key);
    if (hit) return hit;

    let rows = query.category
      ? (this.productsByCategory.get(query.category) ?? [])
      : PRODUCTS;
    if (query.q) {
      const needle = query.q.toLowerCase();
      rows = rows.filter((p) => p.name.toLowerCase().includes(needle));
    }
    const total = rows.length;
    const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);

    // FIX: two batched round trips for the whole page, not 2 per row.
    const [suppliers, ratings] = await Promise.all([
      this.db.findSuppliers([...new Set(pageRows.map((p) => p.supplierId))]),
      this.db.findRatings(pageRows.map((p) => p.id)),
    ]);
    const items = pageRows.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      price: p.price,
      stock: p.stock,
      supplierName: suppliers.get(p.supplierId) ?? 'Unknown',
      rating: ratings.get(p.id) ?? 0,
    }));
    const result = { items, total, page, pageSize };
    this.store(key, result);
    return result;
  }

  async getProduct(id: number) {
    const p = this.productsById.get(id);
    if (!p) throw new NotFoundException(`product ${id} not found`);
    const [suppliers, ratings] = await Promise.all([
      this.db.findSuppliers([p.supplierId]),
      this.db.findRatings([p.id]),
    ]);
    return {
      id: p.id,
      name: p.name,
      category: p.category,
      price: p.price,
      stock: p.stock,
      supplierName: suppliers.get(p.supplierId) ?? 'Unknown',
      rating: ratings.get(p.id) ?? 0,
    };
  }

  async listOrders(query: PageQuery) {
    const { page, pageSize } = parsePage(query);
    const key = `orders:${page}:${pageSize}:${query.status ?? ''}`;
    const hit = this.cached(key);
    if (hit) return hit;

    const rows = query.status ? (this.ordersByStatus.get(query.status) ?? []) : ORDERS;
    const total = rows.length;
    const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);

    const customers = await this.db.findCustomers([
      ...new Set(pageRows.map((o) => o.customerId)),
    ]);
    const items = pageRows.map((o) => ({
      id: o.id,
      productId: o.productId,
      customerName: customers.get(o.customerId) ?? 'Unknown',
      quantity: o.quantity,
      status: o.status,
      total: o.total,
    }));
    const result = { items, total, page, pageSize };
    this.store(key, result);
    return result;
  }
}
