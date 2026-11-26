import {Body,Controller,Get,Headers,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {CompetenciesService} from './competencies.service.js';
import {CompetencyQuery,CompetencyRecordDto} from './competencies.dto.js';
@ApiTags('Compétences et formations') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true})
@Controller('competencies') @UseGuards(IdentityGuard)
export class CompetenciesController {
 constructor(private readonly competencies:CompetenciesService){}
 @Get() list(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Query() query:CompetencyQuery){return this.competencies.list(req.principal,tenant,query);}
 @Post() create(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Body() input:CompetencyRecordDto){return this.competencies.create(req.principal,tenant,input);}
}
