import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateDonorDto } from './dto/create-donor.dto.js';

@Injectable()
export class DonorService {
  constructor(private readonly prisma: PrismaService) {}

  // Dipakai modul lain (Order). Mengembalikan null jika donor belum ada.
  async findByPhone(phone: string) {
    // Penjaga penting: filter ORM yang bernilai undefined diabaikan, sehingga
    // first({ phone: undefined }) akan mengembalikan donor MANA SAJA.
    if (typeof phone !== 'string' || !phone.trim()) {
      throw new BadRequestException('Nomor HP wajib diisi.');
    }

    return this.prisma.client.orm.public.Donor.first({ phone });
  }

  async findById(id: string) {
    if (typeof id !== 'string' || !id.trim()) {
      throw new BadRequestException('ID akun member wajib diisi.');
    }
    const donor = await this.prisma.client.orm.public.Donor.first({
      id: id.trim(),
    });
    if (!donor) throw new NotFoundException('Akun member tidak ditemukan.');
    return donor;
  }

  async create(data: CreateDonorDto) {
    const name = data.name?.trim();
    const email = data.email?.trim().toLowerCase();
    const phone = data.phone?.trim();

    if (!name || name.length > 100) {
      throw new BadRequestException(
        'Nama wajib diisi dan maksimal 100 karakter.',
      );
    }
    if (
      !email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254
    ) {
      throw new BadRequestException(
        'Email wajib diisi dengan format yang valid.',
      );
    }
    if (!phone || phone.length < 8 || phone.length > 20) {
      throw new BadRequestException(
        'Nomor telepon wajib diisi (8–20 karakter).',
      );
    }

    const existingDonor = await this.findByPhone(phone);

    if (existingDonor) {
      if (
        existingDonor.email?.toLowerCase() === email &&
        existingDonor.name === name
      ) {
        return existingDonor;
      }
      throw new ConflictException(
        'Nomor telepon sudah terdaftar dengan data yang berbeda.',
      );
    }

    return this.prisma.client.orm.public.Donor.create({
      phone,
      name,
      email,
    });
  }

  // Dipakai keranjang pengunjung (guest-cart): satu donor tamu per cookie sesi.
  // guestKey adalah hash token cookie, bukan nomor telepon asli.
  async findOrCreateGuestDonor(guestKey: string) {
    if (!/^[0-9a-f]{64}$/.test(guestKey)) {
      throw new BadRequestException('Sesi pengunjung tidak valid.');
    }
    const phone = `guest:${guestKey}`;
    const existing = await this.findByPhone(phone);
    if (existing) return existing;
    try {
      return await this.prisma.client.orm.public.Donor.create({
        phone,
        name: 'Pengunjung PetHub',
      });
    } catch (error) {
      const raced = await this.findByPhone(phone);
      if (raced) return raced;
      throw error;
    }
  }
}
