import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {IssueSafetyPpeDto,ReturnSafetyPpeDto,SafetyPpeEventDto,SafetyPpeQuery} from './dto.js';
import {SafetyPpeService} from './safety-ppe.service.js';
@ApiTags('Équipements de protection individuelle') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) @Controller('safety-ppe') @UseGuards(IdentityGuard)
export class SafetyPpeController{
 constructor(private readonly ppe:SafetyPpeService){}
 @Get() list(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:SafetyPpeQuery){return this.ppe.list(r.principal,t,q);}
 @Post() issue(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:IssueSafetyPpeDto){return this.ppe.issue(r.principal,t,b);}
 @Post(':id/inspections') inspect(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:SafetyPpeEventDto){return this.ppe.inspect(r.principal,t,id,b);}
 @Post(':id/return') returnItem(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:ReturnSafetyPpeDto){return this.ppe.returnItem(r.principal,t,id,b);}
}
