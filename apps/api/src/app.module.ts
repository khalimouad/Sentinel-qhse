import { InvitationGatewayService } from './platform/invitation-gateway.service.js';
import { PlatformController } from './platform/platform.controller.js';
import { PlatformService } from './platform/platform.service.js';
import { Controller, Get, Module } from '@nestjs/common';
import { readConfig } from './config.mjs';
import { CONFIG, IdentityGuard } from './auth.js';
import { Database } from './database.js';
import { WorkspaceController } from './workspace.controller.js';
import { ActionCommentsController } from './actions/comments.controller.js';
import { ActionCommentsService } from './actions/comments.service.js';
import { RecordCommentsController } from './actions/record-comments.controller.js';
import { RecordCommentsService } from './actions/record-comments.service.js';
import { ActionsController } from './actions/actions.controller.js';
import { ActionsService } from './actions/actions.service.js';
import { DocumentsController } from './documents/documents.controller.js';
import { DocumentsService } from './documents/documents.service.js';
import { ReportsController } from './reports/reports.controller.js';
import { ReportsService } from './reports/reports.service.js';
import { AttachmentsController } from './attachments/attachments.controller.js';
import { AttachmentsService } from './attachments/attachments.service.js';
import { AuditsController } from './audits/audits.controller.js';
import { AuditsService } from './audits/audits.service.js';
import { AuditTemplatesController } from './audits/templates.controller.js';
import { AuditTemplatesService } from './audits/templates.service.js';
import { AuditorQualificationsController } from './audits/qualifications.controller.js';
import { AuditorQualificationsService } from './audits/qualifications.service.js';
import { NotificationsController } from './notifications/notifications.controller.js';
import { NotificationsService } from './notifications/notifications.service.js';
import { RisksController } from './risks/risks.controller.js';
import { RisksService } from './risks/risks.service.js';
import { OverviewController } from './overview/overview.controller.js';
import { OverviewService } from './overview/overview.service.js';
import { GlobalSearchController } from './search/search.controller.js';
import { GlobalSearchService } from './search/search.service.js';
import { ObligationsController } from './obligations/obligations.controller.js';
import { ObligationsService } from './obligations/obligations.service.js';
import { EthicsController } from './anticorruption/ethics.controller.js';
import { EthicsService } from './anticorruption/ethics.service.js';
import { ConfidentialAlertsController, PublicConfidentialIntakeController } from './anticorruption/confidential-alerts.controller.js';
import { ConfidentialAlertsService } from './anticorruption/confidential-alerts.service.js';
import { ProcessesController } from './processes/processes.controller.js';
import { ProcessesService } from './processes/processes.service.js';
import { ContextAnalysisController } from './context-analysis/context-analysis.controller.js';
import { ContextAnalysisService } from './context-analysis/context-analysis.service.js';
import { ObjectStorage } from './attachments/storage.js';
import { ExportsController } from './exports/exports.controller.js';
import { ExportsService } from './exports/exports.service.js';
import { StandardsController } from './standards/standards.controller.js';
import { StandardsService } from './standards/standards.service.js';
import { CompetenciesController } from './competencies/competencies.controller.js';
import { CompetenciesService } from './competencies/competencies.service.js';
import { EquipmentController } from './equipment/equipment.controller.js';
import { EquipmentService } from './equipment/equipment.service.js';
import { SatisfactionController } from './satisfaction/satisfaction.controller.js';
import { SatisfactionService } from './satisfaction/satisfaction.service.js';
import { EnvironmentalPermitsController } from './environmental-permits/environmental-permits.controller.js';
import { EnvironmentalPermitsService } from './environmental-permits/environmental-permits.service.js';
import { EnvironmentalAspectsController } from './environmental-aspects/environmental-aspects.controller.js';
import { EnvironmentalAspectsService } from './environmental-aspects/environmental-aspects.service.js';
import { EnvironmentalMonitoringController } from './environmental-monitoring/environmental-monitoring.controller.js';
import { EnvironmentalMonitoringService } from './environmental-monitoring/environmental-monitoring.service.js';
import { SafetyMetricsController } from './safety-metrics/safety-metrics.controller.js';
import { SafetyMetricsService } from './safety-metrics/safety-metrics.service.js';
import { SafetyWorkPermitsController } from './safety-work-permits/safety-work-permits.controller.js';
import { SafetyWorkPermitsService } from './safety-work-permits/safety-work-permits.service.js';
import { SafetyVisitorsController } from './safety-visitors/safety-visitors.controller.js';
import { SafetyVisitorsService } from './safety-visitors/safety-visitors.service.js';
import { SafetyPpeController } from './safety-ppe/safety-ppe.controller.js';
import { SafetyPpeService } from './safety-ppe/safety-ppe.service.js';
import { SafetySdsController } from './safety-sds/safety-sds.controller.js';
import { SafetySdsService } from './safety-sds/safety-sds.service.js';
import { SafetyExercisesController } from './safety-exercises/safety-exercises.controller.js';
import { SafetyExercisesService } from './safety-exercises/safety-exercises.service.js';
import { SafetyParticipationController } from './safety-participation/safety-participation.controller.js';
import { SafetyParticipationService } from './safety-participation/safety-participation.service.js';
import { SafetyContractorsController } from './safety-contractors/safety-contractors.controller.js';
import { SafetyContractorsService } from './safety-contractors/safety-contractors.service.js';
import { SafetyHealthController } from './safety-health/safety-health.controller.js';
import { SafetyHealthService } from './safety-health/safety-health.service.js';
import { FoodSafetyController } from './food-safety/food-safety.controller.js';
import { FoodSafetyService } from './food-safety/food-safety.service.js';
import { FoodSafetyTeamController } from './food-safety/team.controller.js';
import { FoodSafetyTeamService } from './food-safety/team.service.js';
import { FoodSafetyHazardsController } from './food-safety/hazards.controller.js';
import { FoodSafetyHazardsService } from './food-safety/hazards.service.js';
import { FoodSafetyLotsController } from './food-safety/lots.controller.js';
import { FoodSafetyLotsService } from './food-safety/lots.service.js';
import { FoodSafetyAssuranceController } from './food-safety/assurance.controller.js';
import { FoodSafetyAssuranceService } from './food-safety/assurance.service.js';
import { ManagementReviewsController } from './specialist-modules/management-reviews.controller.js';
import { ManagementReviewsService } from './specialist-modules/management-reviews.service.js';
import { AiComplianceController } from './specialist-modules/ai-compliance.controller.js';
import { AiComplianceService } from './specialist-modules/ai-compliance.service.js';
import { RseController } from './specialist-modules/rse.controller.js';
import { RseService } from './specialist-modules/rse.service.js';
import { GovernanceController } from './specialist-modules/governance.controller.js';
import { GovernanceService } from './specialist-modules/governance.service.js';
import { MedicalDevicesController } from './specialist-modules/medical-devices.controller.js';
import { MedicalDevicesService } from './specialist-modules/medical-devices.service.js';
import { CosmeticsController } from './specialist-modules/cosmetics.controller.js';
import { CosmeticsService } from './specialist-modules/cosmetics.service.js';

@Controller('health')
class HealthController {
  constructor(private readonly database: Database) {}
  @Get() healthy() { return this.database.healthy(); }
}
@Module({
  controllers: [ManagementReviewsController,AiComplianceController,RseController,GovernanceController,MedicalDevicesController,CosmeticsController,ConfidentialAlertsController,PublicConfidentialIntakeController,FoodSafetyAssuranceController,FoodSafetyLotsController,FoodSafetyHazardsController,FoodSafetyController,FoodSafetyTeamController,SafetyHealthController,SafetyContractorsController,SafetyParticipationController,SafetyExercisesController,SafetySdsController,SafetyPpeController,SafetyVisitorsController,SafetyWorkPermitsController,SafetyMetricsController,EnvironmentalMonitoringController,EnvironmentalAspectsController,EnvironmentalPermitsController,ExportsController,EquipmentController,SatisfactionController,CompetenciesController,StandardsController,RecordCommentsController,ContextAnalysisController,ProcessesController,EthicsController,PlatformController,HealthController,WorkspaceController,ActionsController,ActionCommentsController,DocumentsController,ReportsController,AttachmentsController,AuditsController,AuditTemplatesController,AuditorQualificationsController,NotificationsController,RisksController,OverviewController,GlobalSearchController,ObligationsController],
  providers: [{ provide: CONFIG, useFactory: () => readConfig() },ManagementReviewsService,AiComplianceService,RseService,GovernanceService,MedicalDevicesService,CosmeticsService,ConfidentialAlertsService,FoodSafetyAssuranceService,FoodSafetyLotsService,FoodSafetyHazardsService,FoodSafetyService,FoodSafetyTeamService,SafetyHealthService,SafetyContractorsService,SafetyParticipationService,SafetyExercisesService,SafetySdsService,SafetyPpeService,SafetyVisitorsService,SafetyWorkPermitsService,SafetyMetricsService,EnvironmentalMonitoringService,EnvironmentalAspectsService,EnvironmentalPermitsService,SatisfactionService,EquipmentService,CompetenciesService,StandardsService,ExportsService,RecordCommentsService,ContextAnalysisService,ProcessesService,EthicsService,PlatformService,InvitationGatewayService,Database,IdentityGuard,ActionsService,ActionCommentsService,DocumentsService,ReportsService,AttachmentsService,ObjectStorage,AuditsService,AuditTemplatesService,AuditorQualificationsService,NotificationsService,RisksService,OverviewService,GlobalSearchService,ObligationsService],
})
export class AppModule {}
