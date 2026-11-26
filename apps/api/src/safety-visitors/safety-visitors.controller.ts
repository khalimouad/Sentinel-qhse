import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {SafetyVisitorsService} from './safety-visitors.service.js';
import {CreateSafetyVisitDto,SafetyVisitEventDto,SafetyVisitQueryDto} from './dto.js';
@ApiTags('Visites SST') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) @Controller('safety-visits') @UseGuards(IdentityGuard)
export class SafetyVisitorsController{
 constructor(private readonly visits:SafetyVisitorsService){}
 @Get() list(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:SafetyVisitQueryDto){return this.visits.list(r.principal,t,q);}
 @Post() create(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:CreateSafetyVisitDto){return this.visits.create(r.principal,t,b);}
 @Post(':id/check-in') checkIn(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:SafetyVisitEventDto){return this.visits.event(r.principal,t,id,'checked_in',b);}
 @Post(':id/check-out') checkOut(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:SafetyVisitEventDto){return this.visits.event(r.principal,t,id,'completed',b);}
 @Post(':id/cancel') cancel(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:SafetyVisitEventDto){return this.visits.event(r.principal,t,id,'cancelled',b);}
}
