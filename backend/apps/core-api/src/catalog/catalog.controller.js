import {
  Bind,
  Body,
  Controller,
  Delete,
  Dependencies,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../auth/admin.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CatalogService } from './catalog.service';
import { includeInactive } from './catalog.validation';

@Controller('admin/catalog')
@UseGuards(JwtAuthGuard, AdminGuard)
@Dependencies(CatalogService)
export class CatalogController {
  constructor(catalog) {
    this.catalog = catalog;
  }

  @Get('shops')
  @Bind(Query('includeInactive'))
  listShops(inactive) {
    return this.catalog.listShops(includeInactive(inactive));
  }

  @Post('shops')
  @Bind(Req(), Body())
  createShop(request, body) {
    return this.catalog.createShop(request.user, body);
  }

  @Patch('shops/:id')
  @Bind(Param('id'), Body())
  updateShop(id, body) {
    return this.catalog.updateShop(id, body);
  }

  @Delete('shops/:id')
  @Bind(Param('id'))
  deactivateShop(id) {
    return this.catalog.deactivateShop(id);
  }

  @Get('products')
  @Bind(Query('includeInactive'))
  listProducts(inactive) {
    return this.catalog.listProducts(includeInactive(inactive));
  }

  @Post('products')
  @Bind(Body())
  createProduct(body) {
    return this.catalog.createProduct(body);
  }

  @Patch('products/:id')
  @Bind(Param('id'), Body())
  updateProduct(id, body) {
    return this.catalog.updateProduct(id, body);
  }

  @Delete('products/:id')
  @Bind(Param('id'))
  deactivateProduct(id) {
    return this.catalog.deactivateProduct(id);
  }

  @Get('associations')
  @Bind(Query('includeInactive'), Query('shopId'), Query('productId'))
  listAssociations(inactive, shopId, productId) {
    return this.catalog.listAssociations(
      includeInactive(inactive),
      shopId,
      productId,
    );
  }

  @Post('associations')
  @Bind(Body())
  associate(body) {
    return this.catalog.associate(body);
  }

  @Delete('associations/:id')
  @Bind(Param('id'))
  deactivateAssociation(id) {
    return this.catalog.deactivateAssociation(id);
  }
}
