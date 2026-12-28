import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { ProductListComponent } from './app/product-list.component';

bootstrapApplication(ProductListComponent, {
  providers: [provideHttpClient()],
});
