import { Injectable, NotFoundException } from '@nestjs/common';
import { ORDERS, PRODUCTS, SimulatedDb } from './data';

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
 * INITIAL (slow) implementation — the performance bugs are intentional:
 * 1. N+1 queries: supplier + rating are fetched one row at a time,
 *    sequentially, for every item on the page (2 round trips per row).
 * 2. No cache: identical requests redo all the work every time.
 * 3. No indexes: every list request scans the full table.
 * The API contract (routes, shapes, totals) is correct — only slow.
 */
@Injectable()
export class CatalogService {
  private readonly db = new SimulatedDb();

  async listProducts(query: PageQuery) {
    const { page, pageSize } = parsePage(query);
    let rows = PRODUCTS.filter(
      (p) =>
        (!query.category || p.category === query.category) &&
        (!query.q || p.name.toLowerCase().includes(query.q.toLowerCase())),
    );
    const total = rows.length;
    rows = rows.slice((page - 1) * pageSize, page * pageSize);

    const items = [];
    for (const p of rows) {
      // BUG (N+1): two sequential DB round trips per row.
      const supplierName = await this.db.findSupplier(p.supplierId);
      const rating = await this.db.findRating(p.id);
      items.push({
        id: p.id,
        name: p.name,
        category: p.category,
        price: p.price,
        stock: p.stock,
        supplierName,
        rating,
      });
    }
    return { items, total, page, pageSize };
  }

  async getProduct(id: number) {
    const p = PRODUCTS.find((x) => x.id === id);
    if (!p) throw new NotFoundException(`product ${id} not found`);
    const supplierName = await this.db.findSupplier(p.supplierId);
    const rating = await this.db.findRating(p.id);
    return {
      id: p.id,
      name: p.name,
      category: p.category,
      price: p.price,
      stock: p.stock,
      supplierName,
      rating,
    };
  }

  async listOrders(query: PageQuery) {
    const { page, pageSize } = parsePage(query);
    let rows = ORDERS.filter((o) => !query.status || o.status === query.status);
    const total = rows.length;
    rows = rows.slice((page - 1) * pageSize, page * pageSize);

    const items = [];
    for (const o of rows) {
      // BUG (N+1): one sequential DB round trip per row.
      const customerName = await this.db.findCustomer(o.customerId);
      items.push({
        id: o.id,
        productId: o.productId,
        customerName,
        quantity: o.quantity,
        status: o.status,
        total: o.total,
      });
    }
    return { items, total, page, pageSize };
  }
}
