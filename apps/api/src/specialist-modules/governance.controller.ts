import { Body, Controller, Get, Headers, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { IdentityGuard, type AuthenticatedRequest } from '../auth.js';
import { GovernanceService } from './governance.service.js';

@ApiTags('Gouvernance ISO 37000')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Tenant-Id', required: true })
@Controller('governance')
@UseGuards(IdentityGuard)
export class GovernanceController {
  constructor(private readonly service: GovernanceService) {}

  @Get()
  overview(@Req() req: AuthenticatedRequest, @Headers('x-tenant-id') tenantId: string | undefined) {
    return this.service.overview(req.principal, tenantId);
  }

  @Post('delegations')
  createDelegation(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createDelegation(req.principal, tenantId, body);
  }

  @Post('committees')
  createCommittee(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createCommittee(req.principal, tenantId, body);
  }

  @Post('bcp')
  createBcp(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createBcp(req.principal, tenantId, body);
  }
}
