import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { IdentityGuard, type AuthenticatedRequest } from '../auth.js';
import { AiComplianceService } from './ai-compliance.service.js';

@ApiTags('Agent IA Conformité')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Tenant-Id', required: true })
@Controller('ai-compliance')
@UseGuards(IdentityGuard)
export class AiComplianceController {
  constructor(private readonly service: AiComplianceService) {}

  @Get()
  overview(@Req() req: AuthenticatedRequest, @Headers('x-tenant-id') tenantId: string | undefined) {
    return this.service.overview(req.principal, tenantId);
  }

  @Patch('profile')
  updateProfile(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateProfile(req.principal, tenantId, body);
  }

  @Post('scan')
  scan(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createWatchProposal(req.principal, tenantId, body);
  }

  @Post('proposals/:id')
  decideProposal(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.decideProposal(req.principal, tenantId, id, body);
  }

  @Post('ask')
  recordQa(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.recordQa(req.principal, tenantId, body);
  }

  @Post('due-diligence')
  createDueDiligence(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createDueDiligence(req.principal, tenantId, body);
  }
}
