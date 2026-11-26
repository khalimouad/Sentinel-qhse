import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {CreateEnvironmentalAspectDto,EnvironmentalAspectQuery} from './dto.js';
import {EnvironmentalAspectsService} from './environmental-aspects.service.js';
@ApiTags('Aspects environnementaux') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) @Controller('environmental-aspects') @UseGuards(IdentityGuard)
export class EnvironmentalAspectsController {
 constructor(private readonly aspects:EnvironmentalAspectsService){}
 @Get() list(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:EnvironmentalAspectQuery){return this.aspects.list(r.principal,t,q);}
 @Post() create(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() input:CreateEnvironmentalAspectDto){return this.aspects.create(r.principal,t,input);}
 @Get(':id') detail(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.aspects.detail(r.principal,t,id);}
}
