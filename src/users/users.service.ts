import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '../common/enums/role.enum';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const users = await this.prisma.user.findMany({
      select: { id: true, email: true, fullName: true, role: true, isActive: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    return users;
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, fullName: true, role: true, isActive: true, createdAt: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  /** Customers may only read/update their own profile; admins may act on anyone. */
  assertOwnershipOrAdmin(requesterId: string, requesterRole: Role, targetId: string) {
    if (requesterRole !== Role.ADMIN && requesterId !== targetId) {
      throw new ForbiddenException('You may only access your own profile');
    }
  }

  async update(id: string, dto: UpdateUserDto) {
    await this.findOne(id);
    const updated = await this.prisma.user.update({
      where: { id },
      data: dto,
      select: { id: true, email: true, fullName: true, role: true, isActive: true, createdAt: true },
    });
    return updated;
  }
}
