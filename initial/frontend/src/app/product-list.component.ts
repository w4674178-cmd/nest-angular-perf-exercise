import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Product, ProductService } from './product.service';

/**
 * INITIAL (slow) component — intentional performance bugs:
 * 1. Default change detection (no OnPush).
 * 2. *ngFor without trackBy: the whole list re-renders on any change.
 * 3. Loads 500 rows at once and renders them all (no pagination).
 * 4. Fires the same HTTP request twice on init (duplicate request).
 */
@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [CommonModule],
  template: `
    <h1>Products ({{ total }})</h1>
    <ul>
      <li *ngFor="let p of products">
        {{ p.name }} — {{ p.category }} — {{ p.price }} — {{ p.supplierName }}
        — ★{{ p.rating }}
      </li>
    </ul>
  `,
})
export class ProductListComponent implements OnInit {
  products: Product[] = [];
  total = 0;

  constructor(private readonly service: ProductService) {}

  ngOnInit(): void {
    // BUG: duplicate identical requests; BUG: 500 rows in one page.
    this.service.list(1, 500).subscribe((r) => {
      this.products = r.items;
      this.total = r.total;
    });
    this.service.list(1, 500).subscribe((r) => {
      this.products = r.items;
      this.total = r.total;
    });
  }
}
