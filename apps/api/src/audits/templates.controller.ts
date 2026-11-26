import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { IdentityGuard, type AuthenticatedRequest } from '../auth.js';
import { AuditTemplateLifecycleDto, AuditTemplateQuery, AuditTemplateShareDecisionDto, AuditTemplateShareDto, PublishAuditTemplateDto } from './templates.dto.js';
import { AuditTemplatesService } from './templates.service.js';
@ApiTags('Audit templates') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true})
@Controller('audit-templates') @UseGuards(IdentityGuard)
export class AuditTemplatesController {
  constructor(private readonly templates:AuditTemplatesService) {}
  @Get() list(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Query() query:AuditTemplateQuery) {return this.templates.list(req.principal,tenant,query);}
  @Post() publish(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Body() input:PublishAuditTemplateDto) {return this.templates.publish(req.principal,tenant,input);}
  @Get(':id/versions') versions(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string) {return this.templates.versions(req.principal,tenant,id);}
  @Patch(':id/lifecycle') lifecycle(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:AuditTemplateLifecycleDto){return this.templates.lifecycle(req.principal,tenant,id,input);}
  @Get(':id/lifecycle/history') lifecycleHistory(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.templates.lifecycleHistory(req.principal,tenant,id);}
  @Get(':id/shares') shares(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.templates.shares(req.principal,tenant,id);}
  @Post(':id/shares') share(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:AuditTemplateShareDto){return this.templates.share(req.principal,tenant,id,input);}
  @Patch('shares/:shareId') decideShare(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('shareId',new ParseUUIDPipe()) id:string,@Body() input:AuditTemplateShareDecisionDto){return this.templates.decideShare(req.principal,tenant,id,input);}
  @Get('shares/:shareId/history') shareHistory(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('shareId',new ParseUUIDPipe()) id:string){return this.templates.shareHistory(req.principal,tenant,id);}
}
