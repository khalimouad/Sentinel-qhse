import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { IdentityGuard, type AuthenticatedRequest } from '../auth.js';
import { CosmeticsService } from './cosmetics.service.js';

@ApiTags('Cosmétiques BPF ISO 22716')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Tenant-Id', required: true })
@Controller('cosmetics')
@UseGuards(IdentityGuard)
export class CosmeticsController {
  constructor(private readonly service: CosmeticsService) {}

  @Get()
  overview(@Req() req: AuthenticatedRequest, @Headers('x-tenant-id') tenantId: string | undefined) {
    return this.service.overview(req.principal, tenantId);
  }

  @Post('raw-materials')
  createRawMaterial(@Req() req: AuthenticatedRequest, @Headers('x-tenant-id') tenantId: string | undefined, @Body() body: Record<string, unknown>) {
    return this.service.createRawMaterial(req.principal, tenantId, body);
  }

  @Patch('raw-materials/:id')
  releaseRawMaterial(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.releaseRawMaterial(req.principal, tenantId, id);
  }

  @Post('batches')
  createBatch(@Req() req: AuthenticatedRequest, @Headers('x-tenant-id') tenantId: string | undefined, @Body() body: Record<string, unknown>) {
    return this.service.createBatch(req.principal, tenantId, body);
  }

  @Patch('batches/:id')
  releaseBatch(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.service.releaseBatch(req.principal, tenantId, id);
  }

  @Post('deviations')
  createDeviation(@Req() req: AuthenticatedRequest, @Headers('x-tenant-id') tenantId: string | undefined, @Body() body: Record<string, unknown>) {
    return this.service.createDeviation(req.principal, tenantId, body);
  }
}
