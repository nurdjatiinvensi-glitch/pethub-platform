import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';

import { CartService } from './cart.service.js';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get(':donorId')
  getCart(@Param('donorId') donorId: string) {
    return this.cartService.getCart(donorId);
  }

  @Post(':donorId/items')
  addItem(
    @Param('donorId') donorId: string,
    @Body() body: { itemId?: unknown; quantity?: unknown },
  ) {
    return this.cartService.addItem(donorId, body.itemId, body.quantity ?? 1);
  }

  @Patch(':donorId/items/:cartItemId')
  updateItem(
    @Param('donorId') donorId: string,
    @Param('cartItemId') cartItemId: string,
    @Body() body: { quantity?: unknown; isSelected?: unknown },
  ) {
    return this.cartService.updateItem(donorId, cartItemId, body);
  }

  @Patch(':donorId/selection')
  updateSelection(
    @Param('donorId') donorId: string,
    @Body('selected') selected: unknown,
  ) {
    return this.cartService.updateSelection(donorId, selected);
  }

  @Delete(':donorId/items/:cartItemId')
  removeItem(
    @Param('donorId') donorId: string,
    @Param('cartItemId') cartItemId: string,
  ) {
    return this.cartService.removeItem(donorId, cartItemId);
  }
}
