import {Body,Controller,Get,Headers,Param,ParseUUIDPipe,Patch,Post,Query,Req,UseGuards} from '@nestjs/common';
import {ApiBearerAuth,ApiHeader,ApiTags} from '@nestjs/swagger';
import {IdentityGuard,type AuthenticatedRequest} from '../auth.js';
import {CreateEthicsDto,EthicsQuery,EthicsExportQuery,UpdateEthicsDto,EthicsDecisionDto,EthicsSummaryQuery,PartyRelationsQuery,SupplierEvaluationDto,SupplierEvaluationActionDto,SupplierEvaluationsQuery,CreateEthicsDueDiligenceDto,ReviewThirdPartyRiskDto,RiskReviewsQuery,EthicsHistoryQuery} from './dto.js';
import {CreateThresholdDto,ThresholdQuery} from './threshold.dto.js';
import {ControlTestQuery,CreateControlTestDto,CompleteControlTestDto,ControlTestActionDto} from './control-tests.dto.js';
import {EthicsService} from './ethics.service.js';
@ApiTags('Anticorruption') @ApiBearerAuth() @ApiHeader({name:'X-Tenant-Id',required:true}) @Controller('ethics') @UseGuards(IdentityGuard)
export class EthicsController {
 constructor(private readonly service:EthicsService){}
 @Get() list(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:EthicsQuery){return this.service.list(r.principal,t,q);}
 @Get('export') export(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:EthicsExportQuery){return this.service.export(r.principal,t,q);}
 @Get('summary') summary(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:EthicsSummaryQuery){return this.service.summary(r.principal,t,q);}
 @Get('thresholds') thresholds(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Query() q:ThresholdQuery){return this.service.thresholds(r.principal,t,q);}
 @Post('thresholds') createThreshold(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:CreateThresholdDto){return this.service.createThreshold(r.principal,t,b);}
 @Get('due-diligence/:entryId') dueDiligenceSource(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('entryId',new ParseUUIDPipe()) id:string){return this.service.dueDiligenceSource(r.principal,t,id);}
 @Post() create(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Body() b:CreateEthicsDto){return this.service.create(r.principal,t,b);}
 @Patch(':id') update(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:UpdateEthicsDto){return this.service.update(r.principal,t,id,b);}
 @Get(':id/risk-reviews/export') exportRiskReviews(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.service.exportRiskReviews(r.principal,t,id);}
 @Get(':id/risk-reviews') riskReviews(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Query() q:RiskReviewsQuery){return this.service.riskReviews(r.principal,t,id,q);}
 @Post(':id/risk-reviews') reviewThirdPartyRisk(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:ReviewThirdPartyRiskDto){return this.service.reviewThirdPartyRisk(r.principal,t,id,b);}
 @Post(':id/decision') decide(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:EthicsDecisionDto){return this.service.decide(r.principal,t,id,b);}
 @Get(':id/due-diligence') dueDiligence(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.service.dueDiligence(r.principal,t,id);}
 @Post(':id/due-diligence') addDueDiligence(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:CreateEthicsDueDiligenceDto){return this.service.addDueDiligence(r.principal,t,id,b);}
 @Post(':id/due-diligence/:entryId/actions') addDueDiligenceAction(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Param('entryId',new ParseUUIDPipe()) entryId:string,@Body() b:SupplierEvaluationActionDto){return this.service.addDueDiligenceAction(r.principal,t,id,entryId,b);}
 @Get(':id/tests') tests(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Query() q:ControlTestQuery){return this.service.tests(r.principal,t,id,q);}
 @Post(':id/tests') planTest(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:CreateControlTestDto){return this.service.planTest(r.principal,t,id,b);}
 @Post(':id/tests/:testId/complete') completeTest(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Param('testId',new ParseUUIDPipe()) testId:string,@Body() b:CompleteControlTestDto){return this.service.completeTest(r.principal,t,id,testId,b);}
 @Get(':id/tests/:testId/actions') testActions(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Param('testId',new ParseUUIDPipe()) testId:string,@Query() q:ControlTestQuery){return this.service.testActions(r.principal,t,id,testId,q);}
 @Post(':id/tests/:testId/actions') addTestAction(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Param('testId',new ParseUUIDPipe()) testId:string,@Body() b:ControlTestActionDto){return this.service.addTestAction(r.principal,t,id,testId,b);}
 @Get(':id/relations') relations(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Query() q:PartyRelationsQuery){return this.service.relations(r.principal,t,id,q);}
 @Get(':id/actions') thirdPartyActions(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.service.thirdPartyActions(r.principal,t,id);}
 @Post(':id/actions') addThirdPartyAction(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:SupplierEvaluationActionDto){return this.service.addThirdPartyAction(r.principal,t,id,b);}
 @Get(':id/supplier-evaluations/export') exportSupplierEvaluations(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.service.exportSupplierEvaluations(r.principal,t,id);}
 @Get(':id/supplier-evaluations') supplierEvaluations(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Query() q:SupplierEvaluationsQuery){return this.service.supplierEvaluations(r.principal,t,id,q);}
 @Post(':id/supplier-evaluations') createSupplierEvaluation(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:SupplierEvaluationDto){return this.service.createSupplierEvaluation(r.principal,t,id,b);}
 @Get('supplier-evaluations/:id/actions') supplierEvaluationActions(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.service.supplierEvaluationActions(r.principal,t,id);}
 @Post('supplier-evaluations/:id/actions') addSupplierEvaluationAction(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Body() b:SupplierEvaluationActionDto){return this.service.addSupplierEvaluationAction(r.principal,t,id,b);}
 @Get(':id/history/export') exportHistory(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string){return this.service.exportHistory(r.principal,t,id);}
 @Get(':id/history') history(@Req() r:AuthenticatedRequest,@Headers('x-tenant-id') t:string|undefined,@Param('id',new ParseUUIDPipe()) id:string,@Query() q:EthicsHistoryQuery){return this.service.history(r.principal,t,id,q);}
}
