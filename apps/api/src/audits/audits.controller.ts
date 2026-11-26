import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { IdentityGuard, type AuthenticatedRequest } from '../auth.js';
import { ApplyAuditTemplateDto } from './templates.dto.js';
import { AuditsService } from './audits.service.js';
import { AuditFindingDto, AuditProgrammeDecisionDto, AuditProgrammeDraftDto, AuditProgrammeDto, AuditProgrammeQuery, AuditProgrammeRevisionDto, AuditQuery, AuditReportCancellationDto, AuditReportDistributionDto, AuditTeamMemberDto, AuditTeamMemberUpdateDto, CreateAuditDto, DecideAuditDto, SaveChecklistDto, UpdateAuditPlanDto } from './dto.js';
@ApiTags('Audits') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true})
@Controller('audits') @UseGuards(IdentityGuard)
export class AuditsController {
  constructor(private readonly audits:AuditsService) {}
  @Get() list(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Query() query:AuditQuery) { return this.audits.list(req.principal,tenant,query); }
  @Post() create(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Body() input:CreateAuditDto) { return this.audits.create(req.principal,tenant,input); }
  @Get('programme') programme(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Query() query:AuditProgrammeQuery) {return this.audits.programme(req.principal,tenant,query);}
  @Get('programmes') programmes(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Query('siteId',new ParseUUIDPipe()) siteId:string,@Query('year') year:string){return this.audits.programmes(req.principal,tenant,siteId,Number(year));}
  @Post('programmes') createProgramme(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Body() input:AuditProgrammeDto){return this.audits.createProgramme(req.principal,tenant,input);}
  @Patch('programmes/:id') updateProgrammeDraft(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:AuditProgrammeDraftDto){return this.audits.updateProgrammeDraft(req.principal,tenant,id,input);}
  @Get('programmes/:id') programmeDetail(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.audits.programmeDetail(req.principal,tenant,id);}
  @Post('programmes/:id/revisions') reviseProgramme(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:AuditProgrammeRevisionDto){return this.audits.reviseProgramme(req.principal,tenant,id,input);}
  @Post('programmes/:id/submit') submitProgramme(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.audits.submitProgramme(req.principal,tenant,id);}
  @Post('programmes/:id/decision') decideProgramme(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:AuditProgrammeDecisionDto){return this.audits.decideProgramme(req.principal,tenant,id,input);}
  @Get('programmes/:id/history') programmeHistory(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.audits.programmeHistory(req.principal,tenant,id);}
  @Get(':id') detail(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string) { return this.audits.detail(req.principal,tenant,id); }
  @Get(':id/team/history') teamHistory(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.audits.teamHistory(req.principal,tenant,id);}
  @Get(':id/report-distribution') reportDistribution(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.audits.reportDistribution(req.principal,tenant,id);}
  @Post(':id/report-distribution') distributeReport(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:AuditReportDistributionDto){return this.audits.distributeReport(req.principal,tenant,id,input);}
  @Post(':id/report-distribution/:recipientId/cancel') cancelReportDistribution(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Param('recipientId',new ParseUUIDPipe()) recipientId:string,@Body() input:AuditReportCancellationDto){return this.audits.cancelReportDistribution(req.principal,tenant,id,recipientId,input);}
  @Post(':id/team') addTeamMember(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:AuditTeamMemberDto){return this.audits.addTeamMember(req.principal,tenant,id,input);}
  @Patch(':id/team/:memberId') updateTeamMember(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Param('memberId',new ParseUUIDPipe()) memberId:string,@Body() input:AuditTeamMemberUpdateDto){return this.audits.updateTeamMember(req.principal,tenant,id,memberId,input);}
  @Patch(':id/plan') replan(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:UpdateAuditPlanDto) { return this.audits.replan(req.principal,tenant,id,input); }
  @Patch(':id/checklist') checklist(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:SaveChecklistDto) { return this.audits.checklist(req.principal,tenant,id,input); }
  @Post(':id/template') applyTemplate(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:ApplyAuditTemplateDto) {return this.audits.applyTemplate(req.principal,tenant,id,input);}
  @Post(':id/decisions') decide(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:DecideAuditDto) { return this.audits.decide(req.principal,tenant,id,input); }
  @Post(':id/findings') finding(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:AuditFindingDto) { return this.audits.finding(req.principal,tenant,id,input); }
  @Get(':id/history') history(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string) { return this.audits.history(req.principal,tenant,id); }
}
