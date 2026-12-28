import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { shareReplay } from 'rxjs/operators';

export interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
  supplierName: string;
  rating: number;
}
export interface ProductPage {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * FIX: identical in-flight / recent requests share one HTTP call
 * (shareReplay cache keyed by page+pageSize), so duplicate
 * subscriptions no longer hit the network twice.
 */
@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly api = 'http://localhost:3000';
  private readonly cache = new Map<string, Observable<ProductPage>>();

  constructor(private readonly http: HttpClient) {}

  list(page: number, pageSize: number): Observable<ProductPage> {
    const key = `${page}:${pageSize}`;
    let hit = this.cache.get(key);
    if (!hit) {
      hit = this.http
        .get<ProductPage>(`${this.api}/products?page=${page}&pageSize=${pageSize}`)
        .pipe(shareReplay(1));
      this.cache.set(key, hit);
    }
    return hit;
  }
}
