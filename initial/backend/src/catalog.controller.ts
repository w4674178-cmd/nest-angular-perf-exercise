import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { CatalogService, PageQuery } from './catalog.service';

@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Get('products')
  listProducts(@Query() query: PageQuery) {
    return this.catalog.listProducts(query);
  }

  @Get('products/:id')
  getProduct(@Param('id', ParseIntPipe) id: number) {
    return this.catalog.getProduct(id);
  }

  @Get('orders')
  listOrders(@Query() query: PageQuery) {
    return this.catalog.listOrders(query);
  }
}
