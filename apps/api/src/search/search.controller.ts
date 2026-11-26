import { Controller,Get,Headers,Query,Req,UseGuards } from '@nestjs/common';
import { ApiBearerAuth,ApiHeader,ApiTags } from '@nestjs/swagger';
import { IdentityGuard,type AuthenticatedRequest } from '../auth.js';
import { GlobalSearchQuery } from './dto.js';
import { GlobalSearchService } from './search.service.js';

@ApiTags('Global Search') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true})
@Controller('search') @UseGuards(IdentityGuard)
export class GlobalSearchController {
  constructor(private readonly search:GlobalSearchService){}
  @Get() query(@Req() req:AuthenticatedRequest,@Headers('x-tenant-id') tenant:string|undefined,@Query() query:GlobalSearchQuery){
    return this.search.query(req.principal,tenant,query);
  }
}
