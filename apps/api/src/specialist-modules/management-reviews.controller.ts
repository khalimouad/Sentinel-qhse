import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { IdentityGuard, type AuthenticatedRequest } from '../auth.js';
import { ManagementReviewsService } from './management-reviews.service.js';

@ApiTags('Revue de direction')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Tenant-Id', required: true })
@Controller('management-reviews')
@UseGuards(IdentityGuard)
export class ManagementReviewsController {
  constructor(private readonly service: ManagementReviewsService) {}

  @Get()
  list(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Query('siteId') siteId?: string,
  ) {
    return this.service.list(req.principal, tenantId, siteId);
  }

  @Post()
  create(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.create(req.principal, tenantId, body);
  }

  @Post(':id/decisions')
  addDecision(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.addDecision(req.principal, tenantId, id, body);
  }

  @Post(':id/decisions/:decisionId/action')
  promoteDecision(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('decisionId', new ParseUUIDPipe()) decisionId: string,
  ) {
    return this.service.promoteDecisionToAction(req.principal, tenantId, id, decisionId);
  }

  @Post(':id/finalize')
  finalize(
    @Req() req: AuthenticatedRequest,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.finalize(req.principal, tenantId, id, body);
  }
}
