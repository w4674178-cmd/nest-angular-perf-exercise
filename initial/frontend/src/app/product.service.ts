import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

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

/** INITIAL (slow): no caching / no request de-duplication. */
@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly api = 'http://localhost:3000';
  constructor(private readonly http: HttpClient) {}

  list(page: number, pageSize: number): Observable<ProductPage> {
    // BUG: every call is a brand-new HTTP request, even for identical args.
    return this.http.get<ProductPage>(
      `${this.api}/products?page=${page}&pageSize=${pageSize}`,
    );
  }
}
