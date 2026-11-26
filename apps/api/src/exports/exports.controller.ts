import { Controller,Get,Headers,Req,Res,UseGuards } from '@nestjs/common';
import { ApiBearerAuth,ApiHeader,ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { IdentityGuard,type AuthenticatedRequest } from '../auth.js';
import { ExportsService } from './exports.service.js';

@ApiTags('Exports') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true})
@Controller('exports') @UseGuards(IdentityGuard)
export class ExportsController {
  constructor(private readonly exports:ExportsService){}
  @Get('tenant') tenant(@Req()request:AuthenticatedRequest,@Headers('x-tenant-id')tenant:string|undefined,@Res()response:Response){return this.exports.tenant(request.principal,tenant,response);}
}
