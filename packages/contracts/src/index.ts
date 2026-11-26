export type Role = 'admin' | 'manager' | 'reader';
export type Priority = 'normal' | 'high';
export type ActionStatus = 'open' | 'closed';
export interface TenantSummary { id: string; name: string; region: string; jurisdictions: string[]; role: Role }
export interface Actor { id: string; name: string }
export interface Site { id: string; name: string; countryCode: string }
export interface WorkspaceContext {
  actor: Actor; tenant: TenantSummary; sites: Site[]; members: Actor[]; canWrite: boolean;canExportTenant:boolean;
  documentReviewers: Record<string,Actor[]>;
}
export interface MeResponse { actor: Actor; tenants: TenantSummary[]; authentication: 'oidc' | 'development' }
export interface Action {
  id: string; title: string; origin: string; siteId: string; siteName: string;
  ownerId: string; ownerName: string; priority: Priority; status: ActionStatus;
  dueDate: string | null; version: number; createdAt: string; updatedAt: string;
  reportId: string | null; riskId:string|null; obligationId:string|null; equipmentId:string|null; controlTestId:string|null; ethicsRecordId:string|null; ethicsDueDiligenceId:string|null; hlsDiagnosticClauseId:string|null; hlsDiagnosticClauseRef:string|null; hlsDiagnosticClauseTitle:string|null; hlsDiagnosticStandardTitle:string|null; foodSafetySourceKind:'monitoring_deviation'|'lab_nonconformity'|'prerequisite_deviation'|null; foodSafetySourceId:string|null;
}
export interface ActionList { items: Action[]; total: number }
export interface CreateAction {
  title: string; siteId: string; ownerId: string; priority: Priority; dueDate?: string; origin?: string; foodSafetySourceKind?:'monitoring_deviation'|'lab_nonconformity'|'prerequisite_deviation'; foodSafetySourceId?:string;
}
export interface UpdateAction { version: number; status: ActionStatus }
export interface AuditEvent {
  id: string; actionId: string; actorId: string; operation: 'INSERT' | 'UPDATE';
  occurredAt: string; before: Record<string, unknown> | null; after: Record<string, unknown>;
}
export type DocumentStatus = 'draft' | 'in_review' | 'pending_approval' | 'published' | 'rejected' | 'archived' | 'withdrawn';
export type DocumentCommand = 'submit' | 'verify' | 'approve' | 'reject';
export interface DocumentSummary {
  id: string; code: string; title: string; siteId: string; siteName: string;
  lastVersion: number; status: DocumentStatus; updatedAt: string;
}
export interface DocumentVersion {
  id: string; number: number; content: string; contentSha256: string; status: DocumentStatus;
  authorId: string; reviewerId: string; approverId: string; revision: number;
  reviewedAt: string | null; approvedAt: string | null; decisionNote: string | null;
  acknowledged: boolean; createdAt: string;
  attachmentsSha256: string;
}
export interface DocumentDetail { document: DocumentSummary; versions: DocumentVersion[] }
export interface DocumentList { items: DocumentSummary[]; total: number }
export interface DocumentEvent {
  id: string; versionId: string; actorId: string; occurredAt: string; operation: string;
  before: Record<string, unknown> | null; after: Record<string, unknown>;
}
export type ReportKind = 'incident' | 'near_miss' | 'nonconformity' | 'complaint';
export type ReportSeverity = 'low' | 'medium' | 'high' | 'critical';
export type ReportStatus = 'reported' | 'in_analysis' | 'action_plan' | 'effectiveness_review' | 'closed';
export type ReportCommand = 'start_analysis' | 'plan_actions' | 'request_review' | 'close' | 'return_for_action' | 'reopen';
export type ReportCurrency = 'XOF' | 'XAF' | 'MAD' | 'EUR' | 'USD' | 'GBP';
export type Ishikawa = Partial<Record<'people' | 'methods' | 'machines' | 'materials' | 'environment' | 'measurement', string>>;
export interface CauseTreeNode {id:string;parentId:string|null;cause:string}
export interface Report {
  id: string; title: string; description: string; kind: ReportKind; severity: ReportSeverity;
  supplierPartyId:string|null;supplierName:string|null;
  siteId: string; siteName: string; occurredAt: string; reportedBy: string; status: ReportStatus;
  ownerId: string | null; verifierId: string | null; correction: string; rootCause: string; fiveWhys: string[]; ishikawa: Ishikawa;causeTree:CauseTreeNode[];
  costAmount: string; currency: ReportCurrency; revision: number;
  effectiveness: 'not_evaluated' | 'effective' | 'ineffective'; effectivenessNote: string | null;
  reviewedBy: string | null; reviewedAt: string | null; closedAt: string | null;
  createdAt: string; updatedAt: string;
  attachmentsSha256: string;
  safetyRelated:boolean;safetyWorkUnit:string;safetyOutcome:'not_applicable'|'near_miss'|'first_aid'|'medical_treatment'|'lost_time'|'fatal';lostWorkDays:number;affectedPersons:number;
}
export interface ReportDetail { report: Report; actions: Action[]; auditSource:{auditId:string;title:string;standard:string;clause:string}|null; auditActionSuggestionDecision:'accepted'|'ignored'|null; auditActionSuggestionDetail:{decision:'accepted'|'ignored';actorName:string;occurredAt:string;reason:string|null;actionId:string|null}|null }
export interface ReportList { items: Report[]; total: number }
export interface ReportEvent {
  id: string; actorId: string; actorName?:string; occurredAt: string; operation: string;
  before: Record<string,unknown> | null; after: Record<string,unknown>;
}
export type AttachmentParent = 'document_version' | 'report' | 'audit' | 'control_test' | 'auditor_qualification' | 'competency_record' | 'equipment_event' | 'supplier_evaluation' | 'safety_ppe_record' | 'record_comment' | 'action_comment' | 'food_safety_control_check' | 'food_safety_lab_result' | 'food_safety_prerequisite_record' | 'food_safety_recall_event' | 'ethics_confidential_case';
export type AttachmentStatus = 'pending' | 'ready' | 'rejected' | 'deleted';
export interface Attachment {
  id:string; parentType:AttachmentParent; parentId:string; filename:string; mimeType:string;
  size:number; sha256:string; status:AttachmentStatus; revision:number; createdBy:string;
  createdAt:string; expiresAt:string; readyAt:string|null; rejectionReason:string|null;
  canConfirm:boolean; canRemove:boolean;
}
export interface AttachmentList { items:Attachment[]; canUpload:boolean; uploadEnabled:boolean; maxBytes:number; maxFiles:number }
export interface UploadTicket { attachment:Attachment; upload:{ url:string; fields:Record<string,string>; expiresAt:string } }
export interface AttachmentEvent{id:string;actorId:string;actorName:string;occurredAt:string;operation:string;before:Record<string,unknown>|null;after:Record<string,unknown>}
export type AuditStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';
export type AuditResult = 'pending' | 'conform' | 'nonconform' | 'not_applicable';
export interface AuditChecklistItem { id:string; clause:string; question:string; result:AuditResult; evidence:string }
export interface QualityAudit {
  id:string; title:string; standard:string; scope:string; siteId:string; siteName:string;
  startsOn:string; endsOn:string; leadId:string; auditeeId:string; createdBy:string; status:AuditStatus;
  leadQualificationId:string|null; leadQualificationSnapshot:AuditorQualificationProof|null;
  checklist:AuditChecklistItem[]; conclusion:string; replanReason:string; revision:number; completedAt:string|null;
  reportSnapshot:AuditReportSnapshot|null; teamSnapshot?:Record<string,unknown>[]; attachmentsSha256?:string; createdAt:string; updatedAt:string;
}
export interface AuditFinding { id:string; itemId:string; reportId:string; reportStatus:ReportStatus; createdBy:string; createdAt:string; actions:{id:string;title:string;status:'open'|'closed';ownerName:string;dueDate:string|null}[] }
export interface AuditTeamMember {id:string;userId:string;name:string;role:'co_auditor'|'technical_expert'|'observer'|'translator';status:'active'|'inactive';version:number;changeReason:string;createdBy:string;changedBy:string;createdAt:string;updatedAt:string;qualificationReady:boolean|null}
export interface AuditTeamEvent {id:string;memberId:string;actorId:string;operation:'INSERT'|'UPDATE';occurredAt:string;before:Record<string,unknown>|null;after:Record<string,unknown>}
export interface QualityAuditDetail { audit:QualityAudit; findings:AuditFinding[]; templateUses:AuditTemplateUse[]; leadQualificationReady:boolean;teamMembers:AuditTeamMember[];teamSnapshot:Record<string,unknown>[] }
export interface QualityAuditList { items:QualityAudit[]; total:number }

export interface AuditReportSnapshot {
  schemaVersion?:number; leadQualification?:AuditorQualificationProof|null; templateSources?:AuditTemplateSource[]; auditAttachments?:AuditReportAttachment[]; attachmentsSha256?:string; auditId?:string; tenantName?:string; siteName?:string;
  title:string; standard:string; scope:string; siteId:string; startsOn:string; endsOn:string;
  leadId:string; auditeeId:string; leadName?:string; auditeeName?:string;
  completedBy:string; completedByName?:string; completedAt:string; conclusion:string;
  checklist:AuditChecklistItem[]; findings:{itemId:string;reportId:string}[];
}
export interface AuditReportAttachment {id:string;filename:string;mimeType:string;size:number;sha256:string;readyAt:string}

export interface AuditTemplate {
  id:string; siteId:string; code:string; number:number; title:string; standard:string;
  changeNote:string; checklist:AuditChecklistItem[]; contentSha256:string; createdBy:string; createdAt:string;
  lifecycleStatus?:'active'|'retired'; controlRevision?:number; lifecycleReason?:string|null; sourceSiteId?:string; isShared?:boolean; shareId?:string|null; shares?:AuditTemplateShare[];
}
export interface AuditTemplateControlEvent {id:string;code:string;actorId:string;operation:'RETIRE'|'RESTORE';occurredAt:string;reason:string;before:Record<string,unknown>|null;after:Record<string,unknown>}
export interface AuditTemplateShare {id:string;templateId?:string;targetSiteId:string;targetSiteName:string;status:'active'|'revoked';revision:number;reason:string;changedBy:string;updatedAt:string}
export interface AuditTemplateShareEvent {id:string;shareId:string;actorId:string;operation:'SHARE'|'REVOKE'|'RESTORE';occurredAt:string;reason:string;before:Record<string,unknown>|null;after:Record<string,unknown>}
export interface AuditTemplateList { items:AuditTemplate[]; total:number }
export interface AuditTemplateSource {
  templateId:string; sourceSiteId?:string; sourceSiteName?:string; targetSiteId?:string; targetSiteName?:string; shareId?:string|null; code:string; number:number; title:string; contentSha256:string;
  appliedRevision:number; appliedBy:string; appliedAt:string;
}
export interface AuditTemplateUse extends AuditTemplateSource { id:string }

export interface AuditProgrammeCounts {
  total:number; planned:number; inProgress:number; completed:number; cancelled:number; overdue:number;
}
export interface AuditProgramme {
  year:number; asOf:string; counts:AuditProgrammeCounts;
  months:({month:number}&AuditProgrammeCounts)[];
}
export type AuditProgrammeStatus='draft'|'submitted'|'approved'|'returned';
export interface AuditProgrammeVersion {
  id:string;siteId:string;siteName:string;year:number;revision:number;draftVersion:number;supersedesId:string|null;
  periodStart:string;periodEnd:string;objectives:string;criteria:string;resources:string;budgetAmount:string;budgetCurrency:ReportCurrency;auditIds:string[];
  status:AuditProgrammeStatus;submittedBy:string|null;submittedAt:string|null;decidedBy:string|null;decidedAt:string|null;
  decisionNote:string;createdBy:string;createdAt:string;linkedAudits:{id:string;title:string;standard:string;startsOn:string;endsOn:string;status:AuditStatus}[];
}
export interface AuditProgrammeEvent {id:string;actorId:string;operation:string;occurredAt:string;before:Record<string,unknown>|null;after:Record<string,unknown>}

export interface AuditorQualification {
  id:string; siteId:string; userId:string; standard:string; validFrom:string; validUntil:string;
  evidenceReference:string; assessment:string; assessedBy:string; createdAt:string;
  status:'valid'|'future'|'expired'|'revoked'; revocationReason:string|null; revokedBy:string|null; revokedAt:string|null;
  verificationStatus:'verified'|'inconclusive'|'rejected'|null;verificationMethod:string|null;verificationSource:string|null;verificationNote:string|null;verifiedBy:string|null;verifiedAt:string|null;
}
export interface AuditorQualificationList { items:AuditorQualification[]; total:number }
export interface AuditorQualificationVerificationEvent {id:string;method:string;result:'verified'|'inconclusive'|'rejected';sourceReference:string;note:string;verifiedBy:string;verifierName:string;checkedAt:string}
export interface AuditorQualificationProof {
  id:string; siteId:string; userId:string; standard:string; validFrom:string; validUntil:string;
  evidenceReference:string; assessment:string; assessedBy:string; assessorName?:string; auditorName?:string;
  issuedAt:string; checkedAt:string;
}

export interface ActionComment {
  id:string; actionId:string; authorId:string; authorName:string; body:string; createdAt:string; mentions:Array<{id:string;name:string}>;
}
export interface ActionCommentList { items:ActionComment[]; total:number; mentionCandidates:Array<{id:string;name:string}> }
export type RecordCommentTarget='report'|'risk'|'obligation'|'audit'|'control_test'|'process'|'document'|'context_review'|'context_factor'|'interested_party'|'process_indicator'|'audit_programme'|'audit_template';
export interface RecordComment {id:string;targetType:RecordCommentTarget;targetId:string;authorId:string;authorName:string;body:string;createdAt:string;mentions:Array<{id:string;name:string}>}
export interface RecordCommentList {items:RecordComment[];total:number;mentionCandidates:Array<{id:string;name:string}>}

export interface WorkspaceNotification {
  id:string; kind:'action_assigned'|'action_due_reminder'|'action_comment'|'document_assigned'|'document_reminder'|'audit_report_assigned'|'process_indicator_reminder'|'risk_review_reminder'|'obligation_review_reminder'|'permit_expiry_reminder'|'auditor_qualification_reminder'|'competency_reminder'|'equipment_reminder'|'safety_sds_reminder'|'safety_contractor_insurance_reminder'|'safety_ppe_inspection_reminder'|'food_safety_lab_reminder'|'food_safety_prerequisite_reminder'|'safety_participation_urgent'|'safety_participation_response'|'record_comment_mention'|'food_safety_alert'; actionId:string|null; actionTitle:string|null; documentId:string|null; documentTitle:string|null; auditId:string|null; auditTitle:string|null; processId:string|null; indicatorTitle:string|null; dueOn:string|null; reminderTitle:string|null; reportId:string|null; riskId:string|null; obligationId:string|null; equipmentId:string|null; commentTargetType:RecordCommentTarget|null; commentTargetId:string|null; foodSafetySiteId:string|null; foodSafetyAlertKind:'monitoring_deviation'|'lab_nonconformity'|'prerequisite_deviation'|null; foodSafetyObjectId:string|null; foodSafetyProductId:string|null; foodSafetyHazardId:string|null; foodSafetyPlanId:string|null; foodSafetyPrerequisiteProgramId:string|null;
  actorId:string|null; actorName:string; createdAt:string; readAt:string|null;
}
export interface AuditReportRecipient { id:string; recipientId:string; recipientName:string; assignedBy:string; assignedByName:string; assignedAt:string; readAt:string|null; cancelledAt:string|null; cancelledBy:string|null; cancelledByName:string|null; cancellationReason:string|null }
export interface AuditReportDistribution { items:AuditReportRecipient[]; candidates:Array<{id:string;name:string}> }
export interface NotificationList { items:WorkspaceNotification[]; total:number; unread:number }
export interface NotificationReceipt { id:string; readAt:string }
export interface NotificationPreferences { actionAssigned:boolean; actionComment:boolean; documentAssigned:boolean; auditReportAssigned:boolean; updatedAt:string }

export type RiskCategory='quality'|'safety'|'environment'|'compliance'|'governance'|'corruption'|'other';
export type RiskStatus='active'|'accepted'|'archived';
export interface Risk {
  id:string; siteId:string; siteName:string; title:string; description:string; category:RiskCategory; processName:string; functionName:string; country:string; workUnit:string; jobPosition:string; workSituation:string; exposedPersons:string; ownerId:string; createdBy:string;
  inherentLikelihood:number; inherentSeverity:number; residualLikelihood:number; residualSeverity:number;
  inherentScore:number; residualScore:number; controls:string; nextReviewOn:string; reviewOverdue:boolean;
  status:RiskStatus; acceptanceNote:string|null; acceptedBy:string|null; acceptedAt:string|null;
  lastChangeNote:string; revision:number; createdAt:string; updatedAt:string;
}
export interface RiskDetail {risk:Risk;actions:Action[]}
export interface RiskList {items:Risk[];total:number;scopeTotal:number;overdue:number;matrix:{likelihood:number;severity:number;count:number}[]}

export interface OverviewSummary {
  asOf:string; asOfDate:string; siteCount:number;
  actions:{total:number;open:number;closed:number;overdue:number;dueSoon:number;owners:number};
  documents:{published:number;unread:number;toReview:number;toApprove:number};reports:{open:number;criticalOpen:number;effectivenessReviews:number};
  audits:{planned:number;inProgress:number;completed:number;overdue:number}|null;
  risks:{tracked:number;critical:number;high:number;moderate:number;low:number;reviewOverdue:number;matrix:{likelihood:number;severity:number;count:number}[]}|null;
  compliance:{total:number;unverified:number;notAssessed:number;compliant:number;partial:number;noncompliant:number;notApplicable:number;overdue:number}|null;
  activity:{days:{date:string;created:number;closed:number}[]};
  latestReports:{id:string;title:string;kind:'incident'|'near_miss'|'nonconformity'|'complaint';severity:'low'|'medium'|'high'|'critical';status:'reported'|'in_analysis'|'action_plan'|'effectiveness_review'|'closed';occurredAt:string;siteName:string}[];
  notificationUnread:number;myActions:{open:number;overdue:number;dueSoon:number;items:Action[]};
}

export type GlobalSearchKind='action'|'report'|'audit'|'document';
export interface GlobalSearchItem {kind:GlobalSearchKind;id:string;title:string;detail:string;siteName:string;updatedAt:string}
export interface GlobalSearchResponse {items:GlobalSearchItem[]}

export type ObligationAssessmentStatus='not_assessed'|'compliant'|'partial'|'noncompliant'|'not_applicable';
export interface Obligation {
  id:string;siteId:string;siteName:string;title:string;jurisdiction:string;sourceTitle:string;sourceVersion:string;article:string;sourceUrl:string;excerpt:string;sourceSha256:string;
  ownerId:string;createdBy:string;nextReviewOn:string;reviewOverdue:boolean;lifecycle:'active'|'archived';sourceStatus:'unverified'|'verified';
  verificationNote:string|null;verifiedBy:string|null;verifiedAt:string|null;assessmentStatus:ObligationAssessmentStatus;assessmentNote:string|null;
  evidenceReference:string|null;assessedBy:string|null;assessedAt:string|null;lastChangeNote:string;revision:number;createdAt:string;updatedAt:string;
}
export interface ObligationList {items:Obligation[];total:number;unverified:number;overdue:number}

export type HlsAssessmentStatus='not_assessed'|'compliant'|'partial'|'noncompliant'|'not_applicable';
export interface HlsDiagnosticClause {id:string;clauseRef:string;title:string;assessmentStatus:HlsAssessmentStatus;justification:string;evidenceReference:string;ownerId:string;createdBy:string;createdAt:string}
export interface HlsDiagnostic {id:string;siteId:string;siteName:string;standardTitle:string;standardEdition:string;scope:string;reviewOn:string;revision:number;supersedesId:string|null;hasSuccessor?:boolean;createdBy:string;createdAt:string;clauses:HlsDiagnosticClause[];clauseCount?:number;noncompliantCount?:number;partialCount?:number}
export type HlsDiagnosticSummary=Omit<HlsDiagnostic,'clauses'|'createdBy'>&{clauseCount:number;noncompliantCount:number;partialCount:number};
export interface HlsDiagnosticList {items:HlsDiagnosticSummary[];total:number}
export interface HlsClauseSuggestionEvent {decision:'accepted'|'ignored';actionId:string|null;actionTitle:string|null;actorName:string;reason:string|null;occurredAt:string}
export interface HlsClauseSuggestion {clauseId:string;decision:'accepted'|'ignored'|null;actionId:string|null;actionTitle:string|null;actorName:string|null;reason:string|null;occurredAt:string|null;history:HlsClauseSuggestionEvent[]}
export interface FoodSafetyProduct {
  id:string;siteId:string;siteName:string;code:string;revision:number;name:string;description:string;
  intendedUse:string;targetConsumers:string;allergens:string;packaging:string;storageConditions:string;
  shelfLifeDays:number|null;processSteps:string[];ownerId:string;ownerName:string;supersedesId:string|null;
  isCurrent:boolean;createdBy:string;createdAt:string;
}
export interface FoodSafetyProductList {items:FoodSafetyProduct[];total:number}
export type FoodSafetyTeamRole='team_lead'|'team_member'|'technical_expert'|'alternate';
export type FoodSafetyTeamStatus='active'|'inactive';
export interface FoodSafetyTeamMember {id:string;siteId:string;memberId:string;memberName:string;role:FoodSafetyTeamRole;status:FoodSafetyTeamStatus;expertise:string;responsibilities:string;version:number;changeReason:string;createdBy:string;updatedBy:string;updatedByName:string;createdAt:string;updatedAt:string}
export interface FoodSafetyTeamEvent {id:string;teamMemberId:string;actorId:string;actorName:string;operation:'INSERT'|'UPDATE';occurredAt:string;before:Record<string,unknown>|null;after:Record<string,unknown>}
export type FoodHazardType='biological'|'chemical'|'physical'|'allergen';
export type FoodControlType='prp'|'prpo'|'ccp';
export type FoodHazardDecision='proposed'|'validated'|'returned';
export interface FoodSafetyHazard {
  id:string;siteId:string;productId:string;productCode:string;productName:string;productRevision:number;code:string;revision:number;
  processStepIndex:number;processStep:string;hazardType:FoodHazardType;hazardDescription:string;sourceOrCause:string;
  severity:number;probability:number;riskScore:number;controlType:FoodControlType;controlMeasure:string;decisionRationale:string;
  criticalLimit:string;actionCriterion:string;monitoringMethod:string;monitoringFrequency:string;correctiveAction:string;
  verificationMethod:string;ownerId:string;ownerName:string;supersedesId:string|null;isCurrent:boolean;
  assessmentStatus:FoodHazardDecision;decisionNote:string|null;decidedBy:string|null;decidedByName:string|null;decidedAt:string|null;
  createdBy:string;createdAt:string;
}
export interface FoodSafetyHazardList {items:FoodSafetyHazard[];total:number}
export interface FoodSafetyMonitoringRecord {
 id:string;siteId:string;hazardId:string;measuredValue:number;unit:string;observedAt:string;withinLimit:boolean;
 deviationNote:string;correction:string;recordedBy:string;recordedByName:string;recordedAt:string;
}
export interface FoodSafetyMonitoringRecordList {items:FoodSafetyMonitoringRecord[];total:number;limit:number;offset:number}
export type FoodSafetyLotStatus='active'|'blocked'|'released'|'recalled'|'disposed';
export interface FoodSafetyLot {id:string;siteId:string;productId:string;productCode:string;productName:string;lotCode:string;manufacturedAt:string|null;expiresAt:string|null;quantity:number|null;unit:string;status:FoodSafetyLotStatus;revision:number;supersedesId:string|null;isCurrent:boolean;changeReason:string;createdBy:string;createdByName:string;createdAt:string}
export interface FoodSafetyLotStatusEvent {id:string;lotId:string;revision:number;status:Exclude<FoodSafetyLotStatus,'active'>;reason:string;recallId:string|null;actorId:string;actorName:string;recordedAt:string}
export interface FoodSafetyLotLink {id:string;siteId:string;sourceLotId:string;sourceLotRevision:number;targetLotId:string;targetLotRevision:number;supersedesLinkId:string|null;linkType:'input'|'output'|'transformation'|'shipment'|'customer_return';sourceLotCode:string;targetLotCode:string;quantity:number|null;unit:string;counterparty:string;reference:string;occurredAt:string;recordedByName:string}
export interface FoodSafetyTrace {root:FoodSafetyLot;upstream:FoodSafetyLot[];downstream:FoodSafetyLot[];links:FoodSafetyLotLink[];truncated:boolean}
export type FoodSafetyRecallEventType='identified'|'blocked'|'customer_notified'|'authority_notified'|'recovered'|'disposed'|'note'|'closed';
export interface FoodSafetyRecall {id:string;siteId:string;reference:string;reason:string;status:'exercise'|'active';startedAt:string;closedAt:string|null;durationSeconds:number|null;rootLotId:string;rootLotCode:string;ownerId:string;ownerName:string;affectedLots:Array<FoodSafetyLot&{direction:'root'|'upstream'|'downstream'}>;links:FoodSafetyLotLink[];events:FoodSafetyRecallEvent[]}
export interface FoodSafetyRecallList {items:FoodSafetyRecall[];total:number;limit:number;offset:number}
export interface FoodSafetyEvidenceReference {id:string;filename:string;size:number;sha256:string}
export interface FoodSafetyRemovedEvidenceReference extends FoodSafetyEvidenceReference {removedAt:string}
export interface FoodSafetyRecallEvent {id:string;recallId:string;lotId:string;lotCode:string;lotRevision:number;eventType:FoodSafetyRecallEventType;quantity:number|null;counterparty:string;note:string;occurredAt:string;actorName:string;evidence:FoodSafetyEvidenceReference[];removedEvidence:FoodSafetyRemovedEvidenceReference[]}
export interface FoodSafetyControlCheck {id:string;siteId:string;hazardId:string;hazardCode:string;checkType:'validation'|'verification';method:string;result:'effective'|'ineffective'|'inconclusive';checkedOn:string;note:string;evidenceReference:string;checkedBy:string;checkedByName:string;recordedAt:string}
export interface FoodSafetyLabPlan {id:string;siteId:string;productId:string;productCode:string;productName:string;hazardId:string|null;hazardCode:string|null;lotId:string|null;lotCode:string|null;testName:string;method:string;analyte:string;frequency:string;unit:string;minimumValue:number|null;maximumValue:number|null;ownerId:string;ownerName:string;active:boolean;createdAt:string;resultCount:number;nonconformCount:number;averageValue:number|null;latestTestedAt:string|null;nextDueOn:string|null}
export interface FoodSafetyLabResult {id:string;planId:string;siteId:string;lotId:string|null;lotCode:string|null;sampleReference:string;sampledAt:string;testedAt:string;nextDueOn:string|null;resultValue:number|null;resultText:string;verdict:'conform'|'nonconform'|'inconclusive';deviationNote:string;correctiveAction:string;evidenceReference:string;performedBy:string;performedByName:string;recordedAt:string}
export interface FoodSafetyLabResultList {items:FoodSafetyLabResult[];total:number;limit:number;offset:number}
export type FoodSafetyPrerequisiteType='cleaning'|'pest_control'|'personnel_hygiene'|'allergen_management'|'food_defense'|'food_fraud'|'other';
export interface FoodSafetyPrerequisiteProgram {id:string;siteId:string;programType:FoodSafetyPrerequisiteType;title:string;procedure:string;frequency:string;ownerId:string;ownerName:string;active:boolean;createdAt:string;recordCount:number;nonconformCount:number;latestPerformedAt:string|null;nextDueOn:string|null}
export interface FoodSafetyPrerequisiteRecord {id:string;programId:string;programTitle?:string;programType?:FoodSafetyPrerequisiteType;siteId:string;performedAt:string;nextDueOn:string|null;outcome:'conform'|'nonconform'|'inconclusive';note:string;correctiveAction:string;evidenceReference:string;performedBy:string;performedByName:string;recordedAt:string}
export type CompetencyRecordType='assessment'|'training'|'authorization';
export interface CompetencyRecord {id:string;siteId:string;memberId:string;memberName:string;competency:string;recordType:CompetencyRecordType;trainingRecordId:string|null;trainingCompetency:string|null;trainingCompletedOn:string|null;trainingProvider:string|null;trainingEffectiveness:'effective'|'partial'|'ineffective'|null;level:number|null;outcome:string;provider:string|null;completedOn:string;validUntil:string|null;evidenceReference:string;assessedBy:string;assessorName:string;createdAt:string}
export interface CompetencyRecordList {items:CompetencyRecord[];total:number}
export type SupplierEvaluation={id:string;partyId:string;evaluatedOn:string;qualityScore:number;deliveryScore:number;serviceScore:number;complianceScore:number;sustainabilityScore:number;complaintsCount:number;auditReference:string;auditId:string|null;auditTitle:string|null;evidenceReference:string;conclusion:string;recommendation:'approved'|'conditional'|'suspended';nextReviewOn:string;evaluatedBy:string;evaluatorName:string;createdAt:string;uploadExpiresAt:string};
export type EquipmentEventType='inspection'|'maintenance'|'repair'|'calibration';
export interface EquipmentEvent {id:string;equipmentId:string;eventType:EquipmentEventType;performedOn:string;nextDueOn:string|null;result:'conform'|'nonconform'|'not_applicable';provider:string;evidenceReference:string;conclusion:string;performedBy:string;performerName:string;createdAt:string}
export interface EquipmentRecord {id:string;siteId:string;siteName:string;name:string;assetTag:string;serialNumber:string;manufacturer:string;model:string;location:string;criticality:'low'|'medium'|'high';calibrationIntervalMonths:number|null;ownerId:string;ownerName:string;createdBy:string;createdAt:string;latestEvent?:EquipmentEvent|null;latestEventId?:string|null;latestEventType?:EquipmentEventType|null;latestPerformedOn?:string|null;latestNextDueOn?:string|null;latestResult?:EquipmentEvent['result']|null;status?:'overdue'|'upcoming'|'current'|'no_schedule'}
export interface EquipmentList {items:EquipmentRecord[];total:number}

export interface SafetyHoursRecord {id:string;siteId:string;siteName:string;monthOn:string;hoursWorked:string;methodReference:string;evidenceReference:string;supersedesId:string|null;isCurrent:boolean;createdBy:string;createdAt:string}
export interface SafetyHoursList {items:SafetyHoursRecord[];total:number}
export interface SafetyMetricsSummary {siteId:string|null;from:string;to:string;monthsExpected:number;monthsRecorded:number;hoursWorked:string;hoursComplete:boolean;incidents:number;nearMisses:number;firstAidCases:number;medicalCases:number;lostTimeIncidents:number;fatalities:number;affectedPersons:number;lostWorkDays:number;frequencyRate:string|null;severityRate:string|null}

export type SafetyWorkPermitStatus='draft'|'authorized'|'closed'|'void';
export type SafetyWorkType='hot_work'|'confined_space'|'electrical'|'work_at_height'|'excavation'|'other';
export interface SafetyWorkPermit {id:string;siteId:string;siteName:string;permitNumber:string;workType:SafetyWorkType;workDescription:string;location:string;contractor:string;supervisorId:string;supervisorName:string;workerNames:string;hazards:string;controls:string;emergencyPlan:string;validFrom:string;validUntil:string;status:SafetyWorkPermitStatus;revision:number;supersedesId:string|null;decisionBy:string;decisionName:string;decisionReason:string;createdBy:string;createdAt:string}
export interface SafetyWorkPermitList {items:SafetyWorkPermit[];total:number}
export type SafetyVisitStatus='scheduled'|'checked_in'|'completed'|'cancelled';
export interface SafetyVisit {id:string;siteId:string;siteName:string;visitNumber:string;companyName:string;contractorId:string|null;visitorName:string;hostId:string;hostName:string;purpose:string;emergencyInstructions:string;instructionsAcknowledged:boolean;plannedFrom:string;plannedUntil:string;checkedInAt:string|null;checkedOutAt:string|null;status:SafetyVisitStatus;revision:number;supersedesId:string|null;createdBy:string;createdAt:string;eventBy:string;eventName:string;eventReason:string}
export interface SafetyVisitList {items:SafetyVisit[];total:number}
export type SafetyContractorStatus='pending'|'approved'|'conditional'|'suspended';
export interface SafetyContractor {id:string;siteId:string;siteName:string;contractorCode:string;companyName:string;registrationReference:string;serviceScope:string;riskLevel:'low'|'medium'|'high';insuranceProvider:string;insuranceReference:string;insuranceValidUntil:string;safetyQualification:string;evidenceDocumentId:string;evidenceDocumentCode:string;evidenceDocumentTitle:string;evidenceVersionId:string;evidenceVersion:number;ownerId:string;ownerName:string;reviewOn:string;status:SafetyContractorStatus;revision:number;supersedesId:string|null;decisionReason:string;isCurrent:boolean;createdBy:string;createdAt:string}
export interface SafetyContractorList {items:SafetyContractor[];total:number;current:number;pending:number;expiring:number;expired:number}
export type SafetyFitnessStatus='fit'|'fit_with_restrictions'|'temporarily_unfit'|'unfit';
export interface SafetyHealthProvider {id:string;name:string;authorizationValidUntil:string}
export interface SafetyHealthAppointment {id:string;siteId:string;siteName:string;employeeId:string;employeeName:string;providerId:string;providerName:string;appointmentOn:string;state:'scheduled'|'completed'|'cancelled';fitnessStatus:SafetyFitnessStatus|null;validUntil:string|null;assessmentRevision:number|null;createdAt:string}
export interface SafetyHealthAppointmentList {items:SafetyHealthAppointment[];total:number}
export type SafetyPpeStatus='assigned'|'returned'|'withdrawn';
export type SafetyPpeEventKind='issued'|'inspection'|'returned'|'withdrawn';
export interface SafetyPpeRecord {id:string;siteId:string;siteName:string;assignmentId:string;ppeTag:string;ppeType:string;manufacturer:string;model:string;standardReference:string;holderId:string;holderName:string;issuedOn:string;inspectionDueOn:string|null;status:SafetyPpeStatus;eventKind:SafetyPpeEventKind;inspectionResult:'conform'|'nonconform'|'not_applicable';eventOn:string;evidenceReference:string;revision:number;supersedesId:string|null;isCurrent:boolean;eventBy:string;eventName:string;eventReason:string;createdAt:string}
export interface SafetyPpeList {items:SafetyPpeRecord[];total:number;current:number}
export interface SafetySdsRecord {id:string;siteId:string;siteName:string;productCode:string;productName:string;supplier:string;storageLocation:string;hazardSummary:string;sdsRevision:string;documentId:string;documentCode:string;documentTitle:string;documentVersionId:string;documentVersion:number;issuedOn:string;reviewDueOn:string;ownerId:string;ownerName:string;evidenceReference:string;revision:number;supersedesId:string|null;isCurrent:boolean;reviewStatus:'current'|'due_soon'|'overdue';createdBy:string;createdAt:string}
export interface SafetySdsList {items:SafetySdsRecord[];total:number;current:number;dueSoon:number;overdue:number}
export type SafetyExerciseStatus='planned'|'completed'|'cancelled';
export interface SafetyEmergencyExercise {id:string;siteId:string;siteName:string;exerciseCode:string;title:string;scenario:string;objectives:string;plannedOn:string;status:SafetyExerciseStatus;performedOn:string|null;participants:string;objectivesMet:boolean|null;evacuationSeconds:number|null;findings:string;actionId:string|null;actionTitle:string|null;actionOwnerName:string|null;actionDueDate:string|null;revision:number;supersedesId:string|null;createdBy:string;createdAt:string;eventBy:string;eventName:string;eventReason:string;isCurrent:boolean}
export interface SafetyEmergencyExerciseList {items:SafetyEmergencyExercise[];total:number;planned:number;completed:number;cancelled:number}
export type SafetyParticipationType='hazard'|'improvement';export type SafetyParticipationStatus='submitted'|'acknowledged'|'actioned'|'closed';
export interface SafetyParticipationRecord {id:string;siteId:string;siteName:string;signalCode:string;signalType:SafetyParticipationType;title:string;description:string;workUnit:string;urgency:'routine'|'soon'|'immediate';status:SafetyParticipationStatus;response:string;actionId:string|null;actionTitle:string|null;actionOwnerName:string|null;actionDueDate:string|null;revision:number;supersedesId:string|null;reporterId:string;reporterName:string;createdAt:string;eventBy:string;eventName:string;eventReason:string;isCurrent:boolean}
export interface SafetyParticipationList {items:SafetyParticipationRecord[];total:number;current:number}

export interface EnvironmentalPermit {id:string;siteId:string;siteName:string;permitNumber:string;title:string;jurisdiction:string;issuingAuthority:string;issuedOn:string;validUntil:string;ownerId:string;ownerName:string;evidenceReference:string;notes:string;supersedesId:string|null;isCurrent:boolean;isExpired:boolean;createdBy:string;createdAt:string}
export interface EnvironmentalPermitList {items:EnvironmentalPermit[];total:number;current:number;expiring:number;expired:number}
export type EnvironmentalCondition='normal'|'abnormal'|'emergency';
export interface EnvironmentalAspect {id:string;siteId:string;siteName:string;code:string;activity:string;aspect:string;impact:string;lifecycleStage:string;condition:EnvironmentalCondition;severity:number;frequency:number;score:number;significanceThreshold:number;legalDuty:boolean;significant:boolean;controls:string;ownerId:string;ownerName:string;reviewOn:string;evidenceReference:string;supersedesId:string|null;isCurrent:boolean;createdBy:string;createdAt:string}
export interface EnvironmentalAspectList {items:EnvironmentalAspect[];total:number;current:number;significant:number;overdue:number}
export type EnvironmentalRecordKind='consumption'|'emission'|'waste'|'emergency';
export interface EnvironmentalMonitoringRecord {id:string;siteId:string;siteName:string;recordKind:EnvironmentalRecordKind;title:string;periodStart:string;periodEnd:string;quantity:string|null;unit:string|null;emissionFactor:string|null;emissionFactorSource:string|null;co2eKg:string|null;manifestReference:string|null;description:string;response:string;relatedAspectId:string|null;relatedAspectCode:string|null;ownerId:string;ownerName:string;evidenceReference:string;createdBy:string;createdAt:string}
export interface EnvironmentalMonitoringList {items:EnvironmentalMonitoringRecord[];total:number;filteredTotal:number;consumption:number;emissions:number;waste:number;emergencies:number}

export interface ObligationActionList extends ActionList {open:number}

export interface EthicsSummary {
 asOf:string; asOfDate:string;
 thirdParties:{total:number;withAssessment:number;withoutAssessment:number;highRisk:number};
 assessments:{total:number;awaitingDecision:number;overdueReview:number};
 declarations:{gifts:number;conflicts:number;donations:number;awaitingDecision:number};
 controls:{total:number;plannedTests:number;overdueTests:number;completedTests:number;nonEffectiveTests:number;openActions:number;overdueItems:{id:string;title:string;controlTitle:string;siteName:string;plannedOn:string;testerId:string;testerName:string}[]};
}
