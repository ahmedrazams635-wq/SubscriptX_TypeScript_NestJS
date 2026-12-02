import { Test } from '@nestjs/testing';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: { user: { findUnique: jest.Mock; create: jest.Mock } };

  beforeEach(async () => {
    prisma = { user: { findUnique: jest.fn(), create: jest.fn() } };
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: { sign: jest.fn().mockReturnValue('signed-token') } },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  it('registers a new user with a hashed password', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ id: '1', email: 'a@b.com', role: 'CUSTOMER' });

    const result = await service.register({ email: 'a@b.com', password: 'password123', fullName: 'A B' });

    expect(prisma.user.create).toHaveBeenCalled();
    const createArgs = prisma.user.create.mock.calls[0][0];
    expect(createArgs.data.passwordHash).not.toBe('password123');
    expect(result.accessToken).toBe('signed-token');
  });

  it('rejects registration for a duplicate email', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'existing' });
    await expect(service.register({ email: 'a@b.com', password: 'password123', fullName: 'A' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('logs in with correct credentials', async () => {
    const passwordHash = await bcrypt.hash('password123', 10);
    prisma.user.findUnique.mockResolvedValue({ id: '1', email: 'a@b.com', role: 'CUSTOMER', isActive: true, passwordHash });

    const result = await service.login({ email: 'a@b.com', password: 'password123' });
    expect(result.accessToken).toBe('signed-token');
  });

  it('rejects login with wrong password', async () => {
    const passwordHash = await bcrypt.hash('password123', 10);
    prisma.user.findUnique.mockResolvedValue({ id: '1', email: 'a@b.com', role: 'CUSTOMER', isActive: true, passwordHash });

    await expect(service.login({ email: 'a@b.com', password: 'wrong' })).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects login for an unknown email', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(service.login({ email: 'nobody@b.com', password: 'password123' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
