import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observable } from 'rxjs';
import { Product, ProductPage, ProductService } from './product.service';

/**
 * REFERENCE SOLUTION component — fixes vs initial/:
 * 1. OnPush change detection.
 * 2. trackBy on *ngFor: rows are reused, not re-created.
 * 3. Server pagination: 20 rows per page instead of rendering 500.
 * 4. Single request via the de-duplicating service + async pipe.
 */
@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *ngIf="page$ | async as page">
      <h1>Products ({{ page.total }})</h1>
      <ul>
        <li *ngFor="let p of page.items; trackBy: trackById">
          {{ p.name }} — {{ p.category }} — {{ p.price }} —
          {{ p.supplierName }} — ★{{ p.rating }}
        </li>
      </ul>
      <button (click)="prev()" [disabled]="currentPage <= 1">Prev</button>
      <span>Page {{ currentPage }}</span>
      <button (click)="next()">Next</button>
    </ng-container>
  `,
})
export class ProductListComponent implements OnInit {
  page$!: Observable<ProductPage>;
  currentPage = 1;
  private readonly pageSize = 20;

  constructor(private readonly service: ProductService) {}

  ngOnInit(): void {
    this.load();
  }

  trackById(_index: number, p: Product): number {
    return p.id;
  }

  prev(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.load();
    }
  }

  next(): void {
    this.currentPage++;
    this.load();
  }

  private load(): void {
    this.page$ = this.service.list(this.currentPage, this.pageSize);
  }
}
