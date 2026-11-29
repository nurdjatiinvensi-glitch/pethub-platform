import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { AdminAuthService } from '../../admin-auth/admin-auth.service.js';
import type { AppLoggerService } from '../../common/logging/app-logger.service.js';
import type { ImageStorageService } from '../../common/uploads/image-storage.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { OrderService } from '../order/order.service.js';
import { DistributionService } from './distribution.service.js';

describe('DistributionService', () => {
  it('requires at least three photos before storing or submitting evidence', async () => {
    const save = vi.fn();
    const service = new DistributionService(
      {} as PrismaService,
      {} as OrderService,
      { save, remove: vi.fn() } as unknown as ImageStorageService,
      {} as AdminAuthService,
      { error: vi.fn() } as unknown as AppLoggerService,
    );

    await expect(
      service.submit(
        'distribution-1',
        {
          id: 'distributor-1',
          name: 'Penyalur PetHub',
          email: 'penyalur@example.test',
          role: 'FEEDCARE_DISTRIBUTOR',
        },
        [
          { buffer: Buffer.from('one'), mimetype: 'image/jpeg', size: 3 },
          { buffer: Buffer.from('two'), mimetype: 'image/jpeg', size: 3 },
        ],
        [
          {
            latitude: -6.2,
            longitude: 106.8,
            capturedAt: new Date().toISOString(),
          },
          {
            latitude: -6.2,
            longitude: 106.8,
            capturedAt: new Date().toISOString(),
          },
        ],
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(save).not.toHaveBeenCalled();
  });
});
