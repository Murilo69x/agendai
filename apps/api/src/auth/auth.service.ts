import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { isUniqueViolation } from '../prisma/errors.js';
import { LoginDto, RegisterDto } from './auth.dto.js';

export interface AuthResponse {
  accessToken: string;
  user: { id: string; name: string; email: string };
  business: { id: string; name: string; slug: string };
}

const BCRYPT_ROUNDS = 10;

@Injectable()
export class AuthService {
  /** Hash usado quando o e-mail não existe, para o login levar o mesmo tempo nos dois casos. */
  private readonly dummyHash = bcrypt.hashSync('dummy-password', BCRYPT_ROUNDS);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      const user = await this.prisma.user.create({
        data: {
          name: dto.name,
          email: dto.email,
          passwordHash,
          business: { create: { name: dto.businessName, slug: dto.slug } },
        },
        include: { business: true },
      });
      return this.buildResponse(user, user.business);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('E-mail ou endereço (slug) já está em uso');
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { business: true },
    });
    const valid = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? this.dummyHash,
    );
    if (!user || !valid) {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }
    return this.buildResponse(user, user.business);
  }

  private async buildResponse(
    user: { id: string; name: string; email: string },
    business: { id: string; name: string; slug: string },
  ): Promise<AuthResponse> {
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      businessId: business.id,
    });
    return {
      accessToken,
      user: { id: user.id, name: user.name, email: user.email },
      business: { id: business.id, name: business.name, slug: business.slug },
    };
  }
}
