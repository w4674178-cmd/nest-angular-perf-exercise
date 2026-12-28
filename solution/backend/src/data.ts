// Deterministic in-memory dataset. Same seed in initial/ and solution/
// so responses are directly comparable. No external DB is required;
// SimulatedDb adds a fixed per-query latency to model a real database.
export interface ProductRow {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
  supplierId: number;
}
export interface OrderRow {
  id: number;
  productId: number;
  customerId: number;
  quantity: number;
  status: string;
  total: number;
}

export const CATEGORIES = ['Electronics', 'Home', 'Sports', 'Books', 'Toys'];
export const ORDER_STATUSES = ['pending', 'paid', 'shipped', 'delivered'];

export const SUPPLIERS = new Map<number, string>();
for (let i = 1; i <= 50; i++) SUPPLIERS.set(i, `Supplier ${i}`);

export const CUSTOMERS = new Map<number, string>();
for (let i = 1; i <= 100; i++) CUSTOMERS.set(i, `Customer ${i}`);

export const RATINGS = new Map<number, number>();
export const PRODUCTS: ProductRow[] = [];
for (let i = 1; i <= 2000; i++) {
  const category = CATEGORIES[(i - 1) % CATEGORIES.length];
  PRODUCTS.push({
    id: i,
    name: `${category} Product ${i}`,
    category,
    price: Math.round(((i * 37) % 500 + 10) * 100) / 100,
    stock: (i * 13) % 200,
    supplierId: ((i - 1) % 50) + 1,
  });
  RATINGS.set(i, Math.round((((i * 7) % 40) / 10 + 1) * 10) / 10);
}

export const ORDERS: OrderRow[] = [];
for (let i = 1; i <= 800; i++) {
  const productId = ((i * 3 - 1) % 2000) + 1;
  const quantity = (i % 5) + 1;
  ORDERS.push({
    id: i,
    productId,
    customerId: ((i - 1) % 100) + 1,
    quantity,
    status: ORDER_STATUSES[(i - 1) % ORDER_STATUSES.length],
    total: Math.round(quantity * PRODUCTS[productId - 1].price * 100) / 100,
  });
}

const QUERY_LATENCY_MS = 12;
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Simulates a database where every single query costs QUERY_LATENCY_MS. */
export class SimulatedDb {
  async findSupplier(id: number): Promise<string> {
    await delay(QUERY_LATENCY_MS);
    return SUPPLIERS.get(id) ?? 'Unknown';
  }
  async findRating(productId: number): Promise<number> {
    await delay(QUERY_LATENCY_MS);
    return RATINGS.get(productId) ?? 0;
  }
  async findCustomer(id: number): Promise<string> {
    await delay(QUERY_LATENCY_MS);
    return CUSTOMERS.get(id) ?? 'Unknown';
  }
  /** One batched query for many ids: still a single round trip. */
  async findSuppliers(ids: number[]): Promise<Map<number, string>> {
    await delay(QUERY_LATENCY_MS);
    return new Map(ids.map((id) => [id, SUPPLIERS.get(id) ?? 'Unknown']));
  }
  async findRatings(ids: number[]): Promise<Map<number, number>> {
    await delay(QUERY_LATENCY_MS);
    return new Map(ids.map((id) => [id, RATINGS.get(id) ?? 0]));
  }
  async findCustomers(ids: number[]): Promise<Map<number, string>> {
    await delay(QUERY_LATENCY_MS);
    return new Map(ids.map((id) => [id, CUSTOMERS.get(id) ?? 'Unknown']));
  }
}
