import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {CreateFoodSafetyLotDto,CreateFoodSafetyLotLinkDto,CreateFoodSafetyLotStatusDto,CreateFoodSafetyRecallDto,CreateFoodSafetyRecallEventDto,FoodSafetyLotQuery,FoodSafetyRecallQuery} from './lots.dto.js';
import {FoodSafetyLotsService} from './lots.service.js';
@ApiTags('Traçabilité alimentaire') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) @UseGuards(IdentityGuard)
@Controller('food-safety')
export class FoodSafetyLotsController {
 constructor(private readonly lots:FoodSafetyLotsService){}
 @Get('lots') list(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:FoodSafetyLotQuery){return this.lots.list(r.principal,t,q);}
 @Post('lots') create(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:CreateFoodSafetyLotDto){return this.lots.create(r.principal,t,b.siteId,b);}
 @Post('lots/:id/status') setStatus(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:CreateFoodSafetyLotStatusDto){return this.lots.setStatus(r.principal,t,id,b);}
 @Get('lots/:id/status-history') statusHistory(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.lots.statusHistory(r.principal,t,id);}
 @Get('lots/:id/revisions') revisions(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.lots.revisions(r.principal,t,id);}
 @Post('lot-links') link(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query('siteId',new ParseUUIDPipe()) siteId:string,@Body() b:CreateFoodSafetyLotLinkDto){return this.lots.createLink(r.principal,t,siteId,b);}
 @Get('lots/:id/trace') trace(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.lots.trace(r.principal,t,id);}
 @Get('recalls') recalls(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:FoodSafetyRecallQuery){return this.lots.recalls(r.principal,t,q);}
 @Get('recalls/:id') recallDetail(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.lots.recallDetail(r.principal,t,id);}
 @Post('recalls') createRecall(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:CreateFoodSafetyRecallDto){return this.lots.createRecall(r.principal,t,b.siteId,b);}
 @Post('recalls/:id/events') addRecallEvent(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:CreateFoodSafetyRecallEventDto){return this.lots.addRecallEvent(r.principal,t,id,b);}
}
