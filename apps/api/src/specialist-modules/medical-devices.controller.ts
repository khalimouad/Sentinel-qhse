import { Body, Controller, Get, Headers, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { IdentityGuard, type AuthenticatedRequest } from '../auth.js';
import { MedicalDevicesService } from './medical-devices.service.js';

@ApiTags('Dispositifs médicaux ISO 13485')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Tenant-Id', required: true })
@Controller('medical-devices')
@UseGuards(IdentityGuard)
export class MedicalDevicesController {
  constructor(private readonly service: MedicalDevicesService) {}

  @Get()
  overview(@Req() req: AuthenticatedRequest, @Headers('x-tenant-id') tenantId: string | undefined) {
    return this.service.overview(req.principal, tenantId);
  }

  @Post('tech-files')
  createTechFile(@Req() req: AuthenticatedRequest, @Headers('x-tenant-id') tenantId: string | undefined, @Body() body: Record<string, unknown>) {
    return this.service.createTechFile(req.principal, tenantId, body);
  }

  @Post('risks')
  createRisk(@Req() req: AuthenticatedRequest, @Headers('x-tenant-id') tenantId: string | undefined, @Body() body: Record<string, unknown>) {
    return this.service.createRisk(req.principal, tenantId, body);
  }

  @Post('udi-lots')
  createUdiLot(@Req() req: AuthenticatedRequest, @Headers('x-tenant-id') tenantId: string | undefined, @Body() body: Record<string, unknown>) {
    return this.service.createUdiLot(req.principal, tenantId, body);
  }

  @Post('vigilance')
  createVigilance(@Req() req: AuthenticatedRequest, @Headers('x-tenant-id') tenantId: string | undefined, @Body() body: Record<string, unknown>) {
    return this.service.createVigilance(req.principal, tenantId, body);
  }
}
