import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {CreateFoodSafetyHazardDto,CreateFoodSafetyMonitoringDto,FoodSafetyHazardDecisionDto,FoodSafetyHazardQuery,FoodSafetyMonitoringQuery} from './hazards.dto.js';
import {FoodSafetyHazardsService} from './hazards.service.js';

@ApiTags('Dangers alimentaires') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true})
@Controller('food-safety/hazards') @UseGuards(IdentityGuard)
export class FoodSafetyHazardsController {
  constructor(private readonly hazards:FoodSafetyHazardsService){}
  @Get() list(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Query() query:FoodSafetyHazardQuery){
    return this.hazards.list(request.principal,tenant,query);
  }
  @Get(':id') detail(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){
    return this.hazards.detail(request.principal,tenant,id);
  }
  @Post() create(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Body() input:CreateFoodSafetyHazardDto){
    return this.hazards.create(request.principal,tenant,input);
  }
  @Get(':id/history') history(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){
    return this.hazards.history(request.principal,tenant,id);
  }
  @Post(':id/decision') decide(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:FoodSafetyHazardDecisionDto){
    return this.hazards.decide(request.principal,tenant,id,input);
  }
  @Get(':id/monitoring') monitoring(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Query() query:FoodSafetyMonitoringQuery){
    return this.hazards.monitoring(request.principal,tenant,id,query);
  }
  @Post(':id/monitoring') recordMonitoring(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:CreateFoodSafetyMonitoringDto){
    return this.hazards.recordMonitoring(request.principal,tenant,id,input);
  }
}
