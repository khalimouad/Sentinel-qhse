import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {EquipmentService} from './equipment.service.js';
import {CreateEquipmentDto,CreateEquipmentEventDto,EquipmentQuery} from './equipment.dto.js';
@ApiTags('Équipements') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) @Controller('equipment') @UseGuards(IdentityGuard)
export class EquipmentController {
 constructor(private readonly equipment:EquipmentService){}
 @Get() list(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:EquipmentQuery){return this.equipment.list(r.principal,t,q);}
 @Post() create(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:CreateEquipmentDto){return this.equipment.create(r.principal,t,b);}
 @Get(':id/events') events(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.equipment.events(r.principal,t,id);}
 @Post(':id/events') addEvent(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:CreateEquipmentEventDto){return this.equipment.addEvent(r.principal,t,id,b);}
}
