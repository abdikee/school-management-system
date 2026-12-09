import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole } from '@prisma/client';

@Injectable()
export class MaintenanceModeGuard implements CanActivate {
  constructor(
    private prisma: PrismaService,
    private reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check if route is marked as public (skip maintenance check)
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    // Check if route is explicitly excluded from maintenance mode
    const skipMaintenance = this.reflector.getAllAndOverride<boolean>('skipMaintenance', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skipMaintenance) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // Get maintenance mode setting
    const setting = await this.prisma.setting.findUnique({
      where: { key: 'maintenance_mode' },
    });

    if (!setting) {
      return true; // No maintenance mode configured
    }

    const value = setting.value as { enabled: boolean; message?: string };
    if (!value.enabled) {
      return true; // Maintenance mode not enabled
    }

    // Allow SUPER_ADMIN to bypass maintenance mode
    if (user && user.role === UserRole.SUPER_ADMIN) {
      return true;
    }

    // Allow access to maintenance mode endpoints themselves
    const url = request.url || request.originalUrl;
    if (url.includes('/academic/maintenance')) {
      return true;
    }

    // Allow auth endpoints (login, refresh, logout, etc.)
    const authEndpoints = ['/auth/login', '/auth/refresh', '/auth/logout', '/auth/forgot-password', '/auth/reset-password', '/auth/register', '/auth/verify-email', '/auth/accept-invitation'];
    if (authEndpoints.some(endpoint => url.includes(endpoint))) {
      return true;
    }

    // Allow health check
    if (url.includes('/health')) {
      return true;
    }

    // Throw forbidden with maintenance message
    const message = value.message || 'System is under maintenance. Please try again later.';
    throw new ForbiddenException({
      message,
      maintenance: true,
    });
  }
}