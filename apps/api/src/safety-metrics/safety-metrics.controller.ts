import {Body,Controller,Get,Headers,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {CreateSafetyHoursDto,SafetyHoursQuery,SafetyMetricsQuery} from './dto.js';
import {SafetyMetricsService} from './safety-metrics.service.js';
@ApiTags('Indicateurs santé et sécurité') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) @Controller('safety-metrics') @UseGuards(IdentityGuard)
export class SafetyMetricsController {
 constructor(private readonly metrics:SafetyMetricsService){}
 @Get() summary(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:SafetyMetricsQuery){return this.metrics.summary(r.principal,t,q);}
 @Get('hours') hours(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:SafetyHoursQuery){return this.metrics.hours(r.principal,t,q);}
 @Post('hours') createHours(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() input:CreateSafetyHoursDto){return this.metrics.createHours(r.principal,t,input);}
}
