import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {CreateFoodSafetyProductDto,FoodSafetyProductQuery} from './dto.js';
import {FoodSafetyService} from './food-safety.service.js';

@ApiTags('Sécurité alimentaire') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true})
@Controller('food-safety/products') @UseGuards(IdentityGuard)
export class FoodSafetyController {
  constructor(private readonly foodSafety:FoodSafetyService){}
  @Get() list(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Query() query:FoodSafetyProductQuery){
    return this.foodSafety.list(request.principal,tenant,query);
  }
  @Post() create(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Body() input:CreateFoodSafetyProductDto){
    return this.foodSafety.create(request.principal,tenant,input);
  }
  @Get(':id/history') history(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){
    return this.foodSafety.history(request.principal,tenant,id);
  }
  @Get(':id') detail(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){
    return this.foodSafety.detail(request.principal,tenant,id);
  }
}
