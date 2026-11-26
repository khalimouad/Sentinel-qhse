import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {SafetyWorkPermitsService} from './safety-work-permits.service.js';
import {CreateSafetyWorkPermitDto,SafetyWorkPermitDecisionDto,SafetyWorkPermitQuery} from './dto.js';
@ApiTags('Permis de travail SST') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) @Controller('safety-work-permits') @UseGuards(IdentityGuard)
export class SafetyWorkPermitsController {
 constructor(private readonly permits:SafetyWorkPermitsService){}
 @Get() list(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:SafetyWorkPermitQuery){return this.permits.list(r.principal,t,q);}
 @Post() create(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:CreateSafetyWorkPermitDto){return this.permits.create(r.principal,t,b);}
 @Post(':id/decisions') decide(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:SafetyWorkPermitDecisionDto){return this.permits.decide(r.principal,t,id,b);}
}
