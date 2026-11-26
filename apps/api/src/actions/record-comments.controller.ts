import { Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards } from '@nestjs/common';
import { ApiBearerAuth,ApiHeader,ApiTags } from '@nestjs/swagger';
import { IdentityGuard,type AuthenticatedRequest } from '../auth.js';
import { ActionCommentQuery,CreateRecordCommentDto } from './comments.dto.js';
import { RecordCommentsService } from './record-comments.service.js';

@ApiTags('Record comments') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true})
@Controller('record-comments') @UseGuards(IdentityGuard)
export class RecordCommentsController {
  constructor(private readonly comments:RecordCommentsService){}
  @Get(':targetType/:targetId') list(@Req()req:AuthenticatedRequest,@Headers('x-tenant-id')tenant:string|undefined,@Param('targetType')targetType:string,@Param('targetId',new ParseUUIDPipe())targetId:string,@Query()query:ActionCommentQuery){return this.comments.list(req.principal,tenant,targetType,targetId,query);}
  @Post(':targetType/:targetId') create(@Req()req:AuthenticatedRequest,@Headers('x-tenant-id')tenant:string|undefined,@Param('targetType')targetType:string,@Param('targetId',new ParseUUIDPipe())targetId:string,@Body()input:CreateRecordCommentDto){return this.comments.create(req.principal,tenant,targetType,targetId,input);}
}
