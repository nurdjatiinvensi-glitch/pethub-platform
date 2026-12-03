import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Req,
  Res,
  ForbiddenException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import { DonorService } from './feedcare/donor/donor.service.js';
import { CartService } from './marketplace/cart/cart.service.js';
import { isAllowedAdminOrigin } from './admin-auth/admin-origin.js';
@Controller('session-cart')
export class GuestCartController {
  constructor(
    private readonly donors: DonorService,
    private readonly carts: CartService,
  ) {}
  private async donor(req: Request, res: Response) {
    if (
      !['GET', 'HEAD'].includes(req.method) &&
      !isAllowedAdminOrigin(req.headers.origin)
    )
      throw new ForbiddenException('Origin permintaan tidak diizinkan.');
    let token = req.headers.cookie
      ?.split(';')
      .map((v) => v.trim())
      .find((v) => v.startsWith('pethub_cart='))
      ?.slice(12);
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      token = randomBytes(32).toString('base64url');
      res.append(
        'Set-Cookie',
        `pethub_cart=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`,
      );
    }
    const donor = await this.donors.findOrCreateGuestDonor(
      createHash('sha256').update(token).digest('hex'),
    );
    return donor.id;
  }
  @Get() async get(@Req() r: Request, @Res({ passthrough: true }) s: Response) {
    return this.carts.getCart(await this.donor(r, s));
  }
  @Post('items') async add(
    @Req() r: Request,
    @Res({ passthrough: true }) s: Response,
    @Body() b: { itemId?: unknown; quantity?: unknown },
  ) {
    return this.carts.addItem(
      await this.donor(r, s),
      b.itemId,
      b.quantity ?? 1,
    );
  }
  @Patch('items/:id') async update(
    @Req() r: Request,
    @Res({ passthrough: true }) s: Response,
    @Param('id') id: string,
    @Body() b: { quantity?: unknown; isSelected?: unknown },
  ) {
    return this.carts.updateItem(await this.donor(r, s), id, b);
  }
  @Delete('items/:id') async remove(
    @Req() r: Request,
    @Res({ passthrough: true }) s: Response,
    @Param('id') id: string,
  ) {
    return this.carts.removeItem(await this.donor(r, s), id);
  }
}
