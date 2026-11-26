import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {ContextAnalysisService} from './context-analysis.service.js';
import {ContextFactorDto,ContextFactorQuery,ContextFactorRevisionDto,ContextReviewActionDto,ContextReviewDto,ContextReviewQuery,ContextReviewRevisionDto,InterestedPartyDto,InterestedPartyQuery,InterestedPartyRevisionDto} from './dto.js';
@ApiTags('Contexte organisationnel') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true})
@Controller('context-analysis') @UseGuards(IdentityGuard)
export class ContextAnalysisController {
 constructor(private readonly service:ContextAnalysisService){}
 @Get('parties') list(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:InterestedPartyQuery){return this.service.list(r.principal,t,q);}
 @Post('parties') create(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:InterestedPartyDto){return this.service.create(r.principal,t,b);}
 @Get('parties/:id/revisions') revisions(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.service.revisions(r.principal,t,id);}
 @Post('parties/:id/revisions') revise(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:InterestedPartyRevisionDto){return this.service.revise(r.principal,t,id,b);}
 @Get('factors') factorList(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:ContextFactorQuery){return this.service.factorList(r.principal,t,q);}
 @Post('factors') factorCreate(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:ContextFactorDto){return this.service.factorCreate(r.principal,t,b);}
 @Get('factors/:id/revisions') factorRevisions(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.service.factorRevisions(r.principal,t,id);}
 @Post('factors/:id/revisions') factorRevise(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:ContextFactorRevisionDto){return this.service.factorRevise(r.principal,t,id,b);}
 @Get('reviews') reviewList(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:ContextReviewQuery){return this.service.reviewList(r.principal,t,q);}
 @Post('reviews') reviewCreate(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:ContextReviewDto){return this.service.reviewCreate(r.principal,t,b);}
 @Get('reviews/:id') reviewDetail(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.service.reviewDetail(r.principal,t,id);}
 @Get('reviews/:id/revisions') reviewRevisions(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.service.reviewRevisions(r.principal,t,id);}
 @Post('reviews/:id/revisions') reviewRevise(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:ContextReviewRevisionDto){return this.service.reviewRevise(r.principal,t,id,b);}
 @Get('reviews/:id/actions') reviewActions(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.service.reviewActions(r.principal,t,id);}
 @Post('reviews/:id/actions') addReviewAction(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:ContextReviewActionDto){return this.service.addReviewAction(r.principal,t,id,b);}
}
