import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import { prisma } from '../../config/database';
import { redis } from '../../config/redis';
import {
  AuthenticationError,
  ConflictError,
  NotFoundError,
  LoginDto,
  CreateUserDto,
  AuthTokens,
  JwtPayload,
  ROLE_PERMISSIONS,
  JWT_EXPIRY,
  logger,
} from '@workflow/shared';

const privateKey = fs.readFileSync(
  process.env.JWT_PRIVATE_KEY_PATH || './keys/private.key',
  'utf8'
);
const publicKey = fs.readFileSync(
  process.env.JWT_PUBLIC_KEY_PATH || './keys/public.key',
  'utf8'
);

export class AuthService {
  async register(dto: CreateUserDto): Promise<AuthTokens> {
    // Check if user exists
    const existing = await prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existing) {
      throw new ConflictError('User already exists');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(dto.password, 10);

    // Create user with workspace
    const user = await prisma.user.create({
      data: {
        email: dto.email,
        name: dto.name,
        passwordHash,
        role: dto.role || 'developer',
        workspace: {
          create: {
            name: `${dto.name}'s Workspace`,
            slug: dto.email.split('@')[0].toLowerCase(),
          },
        },
      },
      include: {
        workspace: true,
      },
    });

    logger.info('User registered', { userId: user.id, email: user.email });

    return this.generateTokens(user);
  }

  async login(dto: LoginDto): Promise<AuthTokens> {
    // Find user
    const user = await prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user || !user.isActive) {
      throw new AuthenticationError('Invalid credentials');
    }

    // Verify password
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new AuthenticationError('Invalid credentials');
    }

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    logger.info('User logged in', { userId: user.id, email: user.email });

    return this.generateTokens(user);
  }

  async refreshToken(refreshToken: string): Promise<AuthTokens> {
    try {
      // Verify refresh token
      const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET!) as any;

      // Check if token exists in database
      const tokenRecord = await prisma.refreshToken.findUnique({
        where: { token: this.hashToken(refreshToken) },
        include: { user: true },
      });

      if (!tokenRecord || tokenRecord.expiresAt < new Date()) {
        throw new AuthenticationError('Invalid refresh token');
      }

      // Delete old token
      await prisma.refreshToken.delete({
        where: { id: tokenRecord.id },
      });

      // Generate new tokens
      return this.generateTokens(tokenRecord.user);
    } catch (error) {
      throw new AuthenticationError('Invalid refresh token');
    }
  }

  async logout(userId: string, refreshToken: string): Promise<void> {
    // Delete refresh token
    await prisma.refreshToken.deleteMany({
      where: {
        userId,
        token: this.hashToken(refreshToken),
      },
    });

    logger.info('User logged out', { userId });
  }

  private async generateTokens(user: any): Promise<AuthTokens> {
    const permissions = ROLE_PERMISSIONS[user.role as keyof typeof ROLE_PERMISSIONS] || [];

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role as any,
      permissions: permissions as any,
      workspaceId: user.workspaceId,
    };

    // Generate access token
    const accessToken = jwt.sign(payload as any, privateKey, {
      algorithm: 'RS256',
      expiresIn: JWT_EXPIRY.ACCESS_TOKEN,
    } as any);

    // Generate refresh token
    const refreshToken = jwt.sign(
      { sub: user.id },
      process.env.REFRESH_TOKEN_SECRET!,
      { expiresIn: JWT_EXPIRY.REFRESH_TOKEN } as any
    );

    // Store refresh token
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    await prisma.refreshToken.create({
      data: {
        token: this.hashToken(refreshToken),
        userId: user.id,
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return require('crypto').createHash('sha256').update(token).digest('hex');
  }
}
