import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {EnvironmentalPermitsService} from './environmental-permits.service.js';
import {CreateEnvironmentalPermitDto,EnvironmentalPermitQuery} from './dto.js';
@ApiTags('Permis environnementaux') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) @Controller('environmental-permits') @UseGuards(IdentityGuard)
export class EnvironmentalPermitsController {
  constructor(private readonly permits:EnvironmentalPermitsService){}
  @Get() list(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:EnvironmentalPermitQuery){return this.permits.list(r.principal,t,q);}
  @Post() create(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() input:CreateEnvironmentalPermitDto){return this.permits.create(r.principal,t,input);}
  @Get(':id') detail(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.permits.detail(r.principal,t,id);}
}
