import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';import {SatisfactionService} from './satisfaction.service.js';import {CreateSatisfactionDto,IssueTokensDto,PublicResponseDto,SatisfactionQuery} from './satisfaction.dto.js';
@ApiTags('Satisfaction') @Controller('satisfaction') export class SatisfactionController{
 constructor(private readonly service:SatisfactionService){}
 @Get('respond/:token') form(@Param('token')token:string){return this.service.form(token);}
 @Get() @UseGuards(IdentityGuard) @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) list(@Req()r:AuthenticatedRequest,@Headers('x-tenant-id')t:string|undefined,@Query()q:SatisfactionQuery){return this.service.list(r.principal,t,q);}
 @Post() @UseGuards(IdentityGuard) @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) create(@Req()r:AuthenticatedRequest,@Headers('x-tenant-id')t:string|undefined,@Body()b:CreateSatisfactionDto){return this.service.create(r.principal,t,b);}
 @Post(':id/invitations') @UseGuards(IdentityGuard) @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) issue(@Req()r:AuthenticatedRequest,@Headers('x-tenant-id')t:string|undefined,@Param('id',new ParseUUIDPipe())id:string,@Body()b:IssueTokensDto){return this.service.issue(r.principal,t,id,b);}
 @Get(':id/summary') @UseGuards(IdentityGuard) @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) summary(@Req()r:AuthenticatedRequest,@Headers('x-tenant-id')t:string|undefined,@Param('id',new ParseUUIDPipe())id:string){return this.service.summary(r.principal,t,id);}
 @Post(':id/close') @UseGuards(IdentityGuard) @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) close(@Req()r:AuthenticatedRequest,@Headers('x-tenant-id')t:string|undefined,@Param('id',new ParseUUIDPipe())id:string){return this.service.close(r.principal,t,id);}
 @Post('respond') respond(@Body()b:PublicResponseDto){return this.service.respond(b.token,b.answers);}
}
