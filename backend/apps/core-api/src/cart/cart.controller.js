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
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CartService } from './cart.service.js';

@Controller('carts')
@UseGuards(JwtAuthGuard)
@Dependencies(CartService)
export class CartController {
  constructor(cartService) {
    this.cartService = cartService;
  }

  @Get()
  @Bind(Req())
  async list(req) {
    return this.cartService.listCart({ userId: req.user.sub });
  }


  @Post()
  @Bind(Req(), Body())
  async create(req, body) {
    return this.cartService.createCart({
      userId: req.user.sub,
      name: body.name,
    });
  }

  @Patch(':cartId')
  @Bind(Req(), Param('cartId'), Body())
  rename(req, cartId, body) {
    return this.cartService.renameCart({
      userId: req.user.sub,
      cartId,
      name: body.name,
    });
  }

  @Delete(':cartId')
  @Bind(Req(), Param('cartId'))
  remove(req, cartId) {
    return this.cartService.deleteCart({
      userId: req.user.sub,
      cartId,
    });
  }

  @Post(':cartId/products/:productId')
  @Bind(Req(), Param('cartId'), Param('productId'))
  addProduct(req, cartId, productId) {
    return this.cartService.addToCart({
      userId: req.user.sub,
      cartId,
      productId,
    });
  }

  @Delete(':cartId/products/:productId')
  @Bind(Req(), Param('cartId'), Param('productId'))
  removeProduct(req, cartId, productId) {
    return this.cartService.removeFromCart({
      userId: req.user.sub,
      cartId,
      productId,
    });
  }

  @Patch(':cartId/products/:productId')
  @Bind(Req(), Param('cartId'), Param('productId'), Body())
  updateQuantity(req, cartId, productId, body) {
    return this.cartService.updateQuantity({
      userId: req.user.sub,
      cartId,
      productId,
      quantity: body.quantity,
    });
  }
}
