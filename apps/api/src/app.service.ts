import { Injectable, type OnModuleInit } from '@nestjs/common';

import { AdminAuthService } from './admin-auth/admin-auth.service.js';

@Injectable()
export class AppService implements OnModuleInit {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  async onModuleInit() {
    await this.adminAuthService.ensureDefaultAdmin();
  }

  getHello(): string {
    return 'Hello World!';
  }
}
