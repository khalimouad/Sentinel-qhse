import { Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards } from '@nestjs/common';
import { ApiBearerAuth,ApiHeader,ApiTags } from '@nestjs/swagger';
import { IdentityGuard,type AuthenticatedRequest } from '../auth.js';
import { CreateHlsDiagnosticDto,HlsDiagnosticActionDto,HlsDiagnosticQuery,IgnoreHlsSuggestionDto,ReviseHlsDiagnosticDto } from './dto.js';
import { StandardsService } from './standards.service.js';

@ApiTags('Diagnostics HLS') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true})
@Controller('hls-diagnostics') @UseGuards(IdentityGuard)
export class StandardsController {
  constructor(private readonly standards:StandardsService){}
  @Get() list(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Query() query:HlsDiagnosticQuery){return this.standards.list(req.principal,tenant,query);}
  @Post() create(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Body() input:CreateHlsDiagnosticDto){return this.standards.create(req.principal,tenant,input);}
  @Get(':id') detail(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.standards.detail(req.principal,tenant,id);}
  @Get(':id/actions') actions(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.standards.actions(req.principal,tenant,id);}
  @Get('clauses/:clauseId/source') clauseSource(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('clauseId',new ParseUUIDPipe()) clauseId:string){return this.standards.clauseSource(req.principal,tenant,clauseId);}
  @Get(':id/suggestions') suggestions(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.standards.suggestions(req.principal,tenant,id);}
  @Post(':id/clauses/:clauseId/suggestion/ignore') ignoreSuggestion(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Param('clauseId',new ParseUUIDPipe()) clauseId:string,@Body() input:IgnoreHlsSuggestionDto){return this.standards.ignoreSuggestion(req.principal,tenant,id,clauseId,input);}
  @Post(':id/clauses/:clauseId/actions') action(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Param('clauseId',new ParseUUIDPipe()) clauseId:string,@Body() input:HlsDiagnosticActionDto){return this.standards.addAction(req.principal,tenant,id,clauseId,input);}
  @Post(':id/revisions') revise(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:ReviseHlsDiagnosticDto){return this.standards.revise(req.principal,tenant,id,input);}
}
