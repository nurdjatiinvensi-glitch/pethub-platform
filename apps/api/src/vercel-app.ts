import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module.js';
import { PrismaService } from './prisma/prisma.service.js';
import { LoggingModule } from './common/logging/logging.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { AdminAuthModule } from './admin-auth/admin-auth.module.js';
import { CartService } from './marketplace/cart/cart.service.js';
import { DonorService } from './feedcare/donor/donor.service.js';
import { GuestCartController } from './guest-cart.controller.js';
@Module({
  imports: [PrismaModule, LoggingModule, CatalogModule, AdminAuthModule],
  controllers: [GuestCartController],
  providers: [CartService, DonorService],
})
export class WebIntegrationModule {}
let boot: ReturnType<typeof create> | undefined;
async function create() {
  const app = await NestFactory.create(WebIntegrationModule, {
    logger: ['error', 'warn'],
    abortOnError: false,
  });
  await app.init();
  return app;
}
export async function getApplication() {
  try {
    return await (boot ??= create());
  } catch (e) {
    boot = undefined;
    throw e;
  }
}
export async function checkDatabase() {
  const app = await getApplication();
  return !!app.get(PrismaService).client;
}
