import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Patch,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {CreateFoodSafetyTeamMemberDto,FoodSafetyEligibleMembersQuery,FoodSafetyTeamQuery,UpdateFoodSafetyTeamMemberDto} from './team.dto.js';
import {FoodSafetyTeamService} from './team.service.js';

@ApiTags('Équipe de sécurité des aliments') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true})
@Controller('food-safety/team') @UseGuards(IdentityGuard)
export class FoodSafetyTeamController {
  constructor(private readonly team:FoodSafetyTeamService){}
  @Get() list(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Query() query:FoodSafetyTeamQuery){
    return this.team.list(request.principal,tenant,query);
  }
  @Get('eligible') eligible(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Query() query:FoodSafetyEligibleMembersQuery){
    return this.team.eligible(request.principal,tenant,query);
  }
  @Post() create(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Body() input:CreateFoodSafetyTeamMemberDto){
    return this.team.create(request.principal,tenant,input);
  }
  @Patch(':id') update(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() input:UpdateFoodSafetyTeamMemberDto){
    return this.team.update(request.principal,tenant,id,input);
  }
  @Get(':id/history') history(@Req() request:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){
    return this.team.history(request.principal,tenant,id);
  }
}
