import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {CreateFoodSafetyControlCheckDto,CreateFoodSafetyLabPlanDto,CreateFoodSafetyLabResultDto,CreateFoodSafetyPrerequisiteProgramDto,CreateFoodSafetyPrerequisiteRecordDto,FoodSafetyAssuranceQuery,FoodSafetyLabResultQuery,FoodSafetyRetirementDto} from './assurance.dto.js';
import {FoodSafetyAssuranceService} from './assurance.service.js';
@ApiTags('Vérification et analyses alimentaires') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) @UseGuards(IdentityGuard)
@Controller('food-safety/assurance')
export class FoodSafetyAssuranceController {
 constructor(private readonly assurance:FoodSafetyAssuranceService){}
 @Get() list(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:FoodSafetyAssuranceQuery){return this.assurance.list(r.principal,t,q);}
 @Get('lab-plans/:id') labPlan(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.assurance.labPlan(r.principal,t,id);}
 @Get('lab-results/:id') labResult(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.assurance.labResultDetail(r.principal,t,id);}
 @Get('prerequisite-records/:id') prerequisiteRecord(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.assurance.prerequisiteRecord(r.principal,t,id);}
 @Post('checks') check(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query('siteId',new ParseUUIDPipe()) siteId:string,@Body() b:CreateFoodSafetyControlCheckDto){return this.assurance.createCheck(r.principal,t,siteId,b);}
 @Post('lab-plans') plan(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:CreateFoodSafetyLabPlanDto){return this.assurance.createPlan(r.principal,t,b);}
 @Get('lab-plans/:id/results') results(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Query() q:FoodSafetyLabResultQuery){return this.assurance.labResults(r.principal,t,id,q);}
 @Post('lab-plans/:id/results') result(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:CreateFoodSafetyLabResultDto){return this.assurance.addLabResult(r.principal,t,id,b);}
 @Post('lab-plans/:id/retire') retirePlan(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:FoodSafetyRetirementDto){return this.assurance.retirePlan(r.principal,t,id,b);}
 @Post('prerequisite-programs') program(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:CreateFoodSafetyPrerequisiteProgramDto){return this.assurance.createProgram(r.principal,t,b);}
 @Post('prerequisite-programs/:id/retire') retireProgram(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:FoodSafetyRetirementDto){return this.assurance.retireProgram(r.principal,t,id,b);}
 @Post('prerequisite-records') record(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:CreateFoodSafetyPrerequisiteRecordDto){return this.assurance.addProgramRecord(r.principal,t,b);}
}
