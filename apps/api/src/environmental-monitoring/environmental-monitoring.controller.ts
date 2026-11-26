import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {CreateEnvironmentalMonitoringDto,EnvironmentalMonitoringQuery} from './dto.js';
import {EnvironmentalMonitoringService} from './environmental-monitoring.service.js';
@ApiTags('Suivi environnemental') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) @Controller('environmental-monitoring') @UseGuards(IdentityGuard)
export class EnvironmentalMonitoringController {
 constructor(private readonly records:EnvironmentalMonitoringService){}
 @Get() list(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:EnvironmentalMonitoringQuery){return this.records.list(r.principal,t,q);}
 @Post() create(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() input:CreateEnvironmentalMonitoringDto){return this.records.create(r.principal,t,input);}
 @Get(':id') detail(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.records.detail(r.principal,t,id);}
}
