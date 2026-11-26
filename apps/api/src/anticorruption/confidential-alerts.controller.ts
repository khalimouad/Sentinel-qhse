import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Patch,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {AssignConfidentialAlertInvestigatorDto,ConfidentialAlertQuery,CreateConfidentialAlertDto,CreateConfidentialAlertNoteDto,RevokeConfidentialAlertReporterDto,UpdateConfidentialAlertDto,CreateConfidentialIntakeLinkDto,RevokeConfidentialIntakeLinkDto,SubmitAnonymousConfidentialAlertDto,AnonymousConfidentialFollowupDto,AnonymousConfidentialReplyDto} from './confidential-alerts.dto.js';
import {ConfidentialAlertsService} from './confidential-alerts.service.js';
@ApiTags('Alertes anticorruption confidentielles') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) @Controller('ethics/confidential-alerts') @UseGuards(IdentityGuard)
export class ConfidentialAlertsController {
 constructor(private readonly service:ConfidentialAlertsService){}
 @Get() list(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:ConfidentialAlertQuery){return this.service.list(r.principal,t,q);}
 @Post() create(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:CreateConfidentialAlertDto){return this.service.create(r.principal,t,b);}
 @Get('intake-links') listIntakeLinks(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query('siteId',new ParseUUIDPipe()) siteId:string){return this.service.listIntakeLinks(r.principal,t,siteId);}
 @Post('intake-links') createIntakeLink(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:CreateConfidentialIntakeLinkDto){return this.service.createIntakeLink(r.principal,t,b);}
 @Post('intake-links/:id/revoke') revokeIntakeLink(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:RevokeConfidentialIntakeLinkDto){return this.service.revokeIntakeLink(r.principal,t,id,b);}
 @Get(':id') detail(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.service.detail(r.principal,t,id);}
 @Patch(':id') update(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:UpdateConfidentialAlertDto){return this.service.update(r.principal,t,id,b);}
 @Post(':id/notes') addNote(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:CreateConfidentialAlertNoteDto){return this.service.addNote(r.principal,t,id,b);}
 @Post(':id/investigators') assignInvestigator(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:AssignConfidentialAlertInvestigatorDto){return this.service.assignInvestigator(r.principal,t,id,b);}
 @Post(':id/reporter-access/revoke') revokeReporterAccess(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:RevokeConfidentialAlertReporterDto){return this.service.revokeReporterAccess(r.principal,t,id,b);}
}

@ApiTags('Signalement anticorruption anonyme') @Controller('ethics/confidential-intake')
export class PublicConfidentialIntakeController {
 constructor(private readonly service:ConfidentialAlertsService){}
 @Post() submit(@Body() b:SubmitAnonymousConfidentialAlertDto){return this.service.submitAnonymous(b);}
 @Post('follow-up/read') readFollowup(@Body() b:AnonymousConfidentialFollowupDto){return this.service.readAnonymousFollowup(b);}
 @Post('follow-up/reply') replyFollowup(@Body() b:AnonymousConfidentialReplyDto){return this.service.replyAnonymousFollowup(b);}
}
