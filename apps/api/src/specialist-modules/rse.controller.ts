import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { IdentityGuard, type AuthenticatedRequest } from '../auth.js';
import { RseService } from './rse.service.js';

@ApiTags('RSE ISO 26000')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Tenant-Id', required: true })
@Controller('rse')
@UseGuards(IdentityGuard)
export class RseController {
  constructor(private readonly service: RseService) {}

  @Get()
  overview(@Req() req: AuthenticatedRequest, @Headers('x-tenant-id') tenantId: string | undefined) {
    return this.service.overview(req.principal, tenantId);
  }

  @Patch('subjects/:id')
  updateSubject(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateSubject(req.principal, tenantId, id, body);
  }

  @Post('indicators')
  createIndicator(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createIndicator(req.principal, tenantId, body);
  }

  @Post('actions')
  createAction(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createRseAction(req.principal, tenantId, body);
  }
}
