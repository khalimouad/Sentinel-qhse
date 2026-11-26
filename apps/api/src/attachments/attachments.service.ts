import { ConflictException,ForbiddenException,HttpException,Injectable,NotFoundException,ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Attachment,AttachmentEvent,AttachmentList,AttachmentParent,UploadTicket } from '@sentinelle/contracts';
import { Database,type TenantSession } from '../database.js';
import type { Principal } from '../auth.js';
import { AttachmentParentDto,RemoveAttachmentDto,UploadAttachmentDto } from './dto.js';
import { AttachmentRuleError,finalKey,MAX_FILE_BYTES,MAX_PARENT_FILES,stagingKey,validateFileMetadata } from './rules.mjs';
import { ObjectStorage } from './storage.js';

interface StoredAttachment extends Attachment{siteId:string;documentVersionId:string|null;reportId:string|null;auditId:string|null;controlTestId:string|null;qualificationId:string|null;competencyRecordId:string|null;equipmentEventId:string|null;supplierEvaluationId:string|null;safetyPpeRecordId:string|null;recordCommentId:string|null;actionCommentId:string|null;foodSafetyControlCheckId:string|null;foodSafetyLabResultId:string|null;foodSafetyPrerequisiteRecordId:string|null;foodSafetyRecallEventId:string|null;ethicsConfidentialCaseId:string|null;stagingKey:string;objectKey:string|null;}
const columns=`a.id,CASE WHEN a.ethics_confidential_case_id IS NOT NULL THEN 'ethics_confidential_case' WHEN a.food_safety_control_check_id IS NOT NULL THEN 'food_safety_control_check' WHEN a.food_safety_lab_result_id IS NOT NULL THEN 'food_safety_lab_result' WHEN a.food_safety_recall_event_id IS NOT NULL THEN 'food_safety_recall_event' WHEN a.food_safety_prerequisite_record_id IS NOT NULL THEN 'food_safety_prerequisite_record' WHEN a.action_comment_id IS NOT NULL THEN 'action_comment' WHEN a.record_comment_id IS NOT NULL THEN 'record_comment' WHEN a.safety_ppe_record_id IS NOT NULL THEN 'safety_ppe_record' WHEN a.supplier_evaluation_id IS NOT NULL THEN 'supplier_evaluation' WHEN a.equipment_event_id IS NOT NULL THEN 'equipment_event' WHEN a.competency_record_id IS NOT NULL THEN 'competency_record' WHEN a.auditor_qualification_id IS NOT NULL THEN 'auditor_qualification' WHEN a.audit_id IS NOT NULL THEN 'audit' WHEN a.control_test_id IS NOT NULL THEN 'control_test' WHEN a.document_version_id IS NOT NULL THEN 'document_version' WHEN a.report_id IS NOT NULL THEN 'report' END AS "parentType",coalesce(a.document_version_id,a.report_id,a.audit_id,a.control_test_id,a.auditor_qualification_id,a.competency_record_id,a.equipment_event_id,a.supplier_evaluation_id,a.safety_ppe_record_id,a.record_comment_id,a.action_comment_id,a.food_safety_control_check_id,a.food_safety_lab_result_id,a.food_safety_prerequisite_record_id,a.food_safety_recall_event_id,a.ethics_confidential_case_id) AS "parentId",
  a.filename,a.mime_type AS "mimeType",a.size,a.sha256,a.status,a.revision,a.created_by AS "createdBy",a.created_at AS "createdAt",a.expires_at AS "expiresAt",a.ready_at AS "readyAt",a.rejection_reason AS "rejectionReason",
  (a.status='pending' AND a.created_by=identity.actor_id() AND (app.can_manage_file_parent(a.tenant_id,a.site_id,a.document_version_id,a.report_id,a.audit_id,a.control_test_id,a.auditor_qualification_id,a.competency_record_id,a.equipment_event_id,a.supplier_evaluation_id,a.safety_ppe_record_id,a.record_comment_id,a.action_comment_id,a.food_safety_control_check_id,a.food_safety_lab_result_id,a.food_safety_prerequisite_record_id,a.food_safety_recall_event_id,a.ethics_confidential_case_id) OR app.can_manage_supplier_attachment_lifecycle(a.tenant_id,a.site_id,a.supplier_evaluation_id))) AS "canConfirm",
  (a.status<>'deleted' AND (a.created_by=identity.actor_id() OR identity.can_write_site(a.tenant_id,a.site_id)) AND (app.can_manage_file_parent(a.tenant_id,a.site_id,a.document_version_id,a.report_id,a.audit_id,a.control_test_id,a.auditor_qualification_id,a.competency_record_id,a.equipment_event_id,a.supplier_evaluation_id,a.safety_ppe_record_id,a.record_comment_id,a.action_comment_id,a.food_safety_control_check_id,a.food_safety_lab_result_id,a.food_safety_prerequisite_record_id,a.food_safety_recall_event_id,a.ethics_confidential_case_id) OR app.can_manage_supplier_attachment_lifecycle(a.tenant_id,a.site_id,a.supplier_evaluation_id))) AS "canRemove",
  a.site_id AS "siteId",a.document_version_id AS "documentVersionId",a.report_id AS "reportId",a.audit_id AS "auditId",a.control_test_id AS "controlTestId",a.auditor_qualification_id AS "qualificationId",a.competency_record_id AS "competencyRecordId",a.equipment_event_id AS "equipmentEventId",a.supplier_evaluation_id AS "supplierEvaluationId",a.safety_ppe_record_id AS "safetyPpeRecordId",a.record_comment_id AS "recordCommentId",a.action_comment_id AS "actionCommentId",a.food_safety_control_check_id AS "foodSafetyControlCheckId",a.food_safety_lab_result_id AS "foodSafetyLabResultId",a.food_safety_prerequisite_record_id AS "foodSafetyPrerequisiteRecordId",a.food_safety_recall_event_id AS "foodSafetyRecallEventId",a.ethics_confidential_case_id AS "ethicsConfidentialCaseId",a.staging_key AS "stagingKey",a.object_key AS "objectKey"`;
function visible(row:StoredAttachment):Attachment{
  return {id:row.id,parentType:row.parentType,parentId:row.parentId,filename:row.filename,mimeType:row.mimeType,size:row.size,sha256:row.sha256,status:row.status,revision:row.revision,createdBy:row.createdBy,createdAt:row.createdAt,expiresAt:row.expiresAt,readyAt:row.readyAt,rejectionReason:row.rejectionReason,canConfirm:row.canConfirm,canRemove:row.canRemove};
}
@Injectable()
export class AttachmentsService{
  constructor(private readonly database:Database,private readonly storage:ObjectStorage){}
  private async parent(session:TenantSession,type:AttachmentParent,id:string,manage=false,lock=false,lifecycle=false,uploadWindow=false){
    const version=type==='document_version'?id:null,report=type==='report'?id:null,audit=type==='audit'?id:null,controlTest=type==='control_test'?id:null,qualification=type==='auditor_qualification'?id:null,competency=type==='competency_record'?id:null,equipmentEvent=type==='equipment_event'?id:null,supplierEvaluation=type==='supplier_evaluation'?id:null,safetyPpeRecord=type==='safety_ppe_record'?id:null,recordComment=type==='record_comment'?id:null,actionComment=type==='action_comment'?id:null,foodSafetyControlCheck=type==='food_safety_control_check'?id:null,foodSafetyLabResult=type==='food_safety_lab_result'?id:null,foodSafetyPrerequisiteRecord=type==='food_safety_prerequisite_record'?id:null,foodSafetyRecallEvent=type==='food_safety_recall_event'?id:null,ethicsConfidentialCase=type==='ethics_confidential_case'?id:null;
    const query=type==='ethics_confidential_case'?'SELECT site_id AS "siteId" FROM app.ethics_confidential_cases WHERE tenant_id=$1 AND id=$2':type==='document_version'?'SELECT site_id AS "siteId" FROM app.document_versions WHERE tenant_id=$1 AND id=$2':type==='audit'?'SELECT site_id AS "siteId" FROM app.audits WHERE tenant_id=$1 AND id=$2':type==='control_test'?'SELECT site_id AS "siteId" FROM app.control_tests WHERE tenant_id=$1 AND id=$2':type==='auditor_qualification'?'SELECT site_id AS "siteId" FROM app.auditor_qualifications WHERE tenant_id=$1 AND id=$2':type==='competency_record'?'SELECT site_id AS "siteId" FROM app.competency_records WHERE tenant_id=$1 AND id=$2':type==='equipment_event'?'SELECT site_id AS "siteId",performed_by AS "performedBy",created_at AS "createdAt" FROM app.equipment_events WHERE tenant_id=$1 AND id=$2':type==='supplier_evaluation'?'SELECT site_id AS "siteId",evaluated_by AS "performedBy",created_at AS "createdAt" FROM app.supplier_evaluations WHERE tenant_id=$1 AND id=$2':type==='safety_ppe_record'?'SELECT site_id AS "siteId" FROM app.safety_ppe_records WHERE tenant_id=$1 AND id=$2':type==='record_comment'?'SELECT site_id AS "siteId",author_id AS "performedBy",created_at AS "createdAt" FROM app.record_comments WHERE tenant_id=$1 AND id=$2':type==='action_comment'?'SELECT site_id AS "siteId",author_id AS "performedBy",created_at AS "createdAt" FROM app.action_comments WHERE tenant_id=$1 AND id=$2':type==='food_safety_control_check'?'SELECT site_id AS "siteId" FROM app.food_safety_control_checks WHERE tenant_id=$1 AND id=$2':type==='food_safety_lab_result'?'SELECT site_id AS "siteId" FROM app.food_safety_lab_results WHERE tenant_id=$1 AND id=$2':type==='food_safety_prerequisite_record'?'SELECT site_id AS "siteId" FROM app.food_safety_prerequisite_records WHERE tenant_id=$1 AND id=$2':type==='food_safety_recall_event'?'SELECT site_id AS "siteId" FROM app.food_safety_recall_events WHERE tenant_id=$1 AND id=$2':'SELECT site_id AS "siteId" FROM app.reports WHERE tenant_id=$1 AND id=$2';
    const parent=await session.db.query<{siteId:string;performedBy?:string;createdAt?:string}>(query,[session.tenant.id,id]);
    if(!parent.rows[0])throw new NotFoundException('Le document ou le signalement n’est pas accessible.');
    let allowed=await session.db.query<{allowed:boolean}>(`SELECT app.can_manage_file_parent($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) OR ($19 AND app.can_manage_supplier_attachment_lifecycle($1,$2,$10)) AS allowed`,[session.tenant.id,parent.rows[0].siteId,version,report,audit,controlTest,qualification,competency,equipmentEvent,supplierEvaluation,safetyPpeRecord,recordComment,actionComment,foodSafetyControlCheck,foodSafetyLabResult,foodSafetyPrerequisiteRecord,foodSafetyRecallEvent,ethicsConfidentialCase,lifecycle]);
    if(manage&&!allowed.rows[0].allowed)throw new ForbiddenException('Les fichiers de ce document ou de ce signalement ne sont plus modifiables.');
    if(manage&&(equipmentEvent||recordComment||actionComment)&&(parent.rows[0].performedBy!==session.actor.id||new Date(parent.rows[0].createdAt||0).getTime()<=Date.now()-60*60*1000))throw new ForbiddenException('Les pièces de cet élément peuvent être ajoutées uniquement par son auteur durant la première heure.');
    if(manage&&uploadWindow&&supplierEvaluation&&(parent.rows[0].performedBy!==session.actor.id||new Date(parent.rows[0].createdAt||0).getTime()<=Date.now()-60*60*1000))throw new ForbiddenException('Les pièces de cet élément peuvent être ajoutées uniquement par son auteur durant la première heure.');
    if(lock){
      if(!equipmentEvent&&!recordComment&&!actionComment){
        try{await session.db.query('SELECT app.lock_file_parent($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)',[session.tenant.id,version,report,audit,controlTest,qualification,competency,equipmentEvent,supplierEvaluation,safetyPpeRecord,recordComment,actionComment,foodSafetyControlCheck,foodSafetyLabResult,foodSafetyPrerequisiteRecord,foodSafetyRecallEvent,ethicsConfidentialCase]);}
        catch(e){if((e as {code?:string}).code==='42501')throw new ConflictException('Le document ou le signalement a changé d’état. Actualisez avant de recommencer.');throw e;}
      }
      allowed=await session.db.query<{allowed:boolean}>(`SELECT app.can_manage_file_parent($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) OR ($19 AND app.can_manage_supplier_attachment_lifecycle($1,$2,$10)) AS allowed`,[session.tenant.id,parent.rows[0].siteId,version,report,audit,controlTest,qualification,competency,equipmentEvent,supplierEvaluation,safetyPpeRecord,recordComment,actionComment,foodSafetyControlCheck,foodSafetyLabResult,foodSafetyPrerequisiteRecord,foodSafetyRecallEvent,ethicsConfidentialCase,lifecycle]);
      if(manage&&!allowed.rows[0].allowed)throw new ConflictException('Le document ou le signalement a changé d’état.');
    }
    return {siteId:parent.rows[0].siteId,version,report,audit,controlTest,qualification,competency,equipmentEvent,supplierEvaluation,safetyPpeRecord,recordComment,actionComment,foodSafetyControlCheck,foodSafetyLabResult,foodSafetyPrerequisiteRecord,foodSafetyRecallEvent,ethicsConfidentialCase,canManage:allowed.rows[0].allowed};
  }
  private async get(session:TenantSession,id:string,lock=false){
    const result=await session.db.query<StoredAttachment>(`SELECT ${columns} FROM app.attachments a WHERE a.tenant_id=$1 AND a.id=$2${lock?' FOR UPDATE OF a':''}`,[session.tenant.id,id]);
    if(!result.rows[0])throw new NotFoundException('Pièce jointe introuvable.');
    return result.rows[0];
  }
  private pending(row:StoredAttachment,actor:string){
    if(row.status!=='pending')throw new ConflictException('Cet envoi n’est plus en attente.');
    if(row.createdBy!==actor||!row.canConfirm)throw new ForbiddenException('Seul l’émetteur habilité peut finaliser cet envoi.');
    if(new Date(row.expiresAt).getTime()<=Date.now())throw new ConflictException('L’envoi a expiré. Annulez-le puis recommencez.');
  }
  list(principal:Principal,tenant:string|undefined,input:AttachmentParentDto):Promise<AttachmentList>{
    return this.database.withTenant(principal,tenant,async session=>{
      const parent=await this.parent(session,input.parentType,input.parentId);
      const result=await session.db.query<StoredAttachment>(`SELECT ${columns} FROM app.attachments a WHERE a.tenant_id=$1 AND (a.document_version_id=$2 OR a.report_id=$3 OR a.audit_id=$4 OR a.control_test_id=$5 OR a.auditor_qualification_id=$6 OR a.competency_record_id=$7 OR a.equipment_event_id=$8 OR a.supplier_evaluation_id=$9 OR a.safety_ppe_record_id=$10 OR a.record_comment_id=$11 OR a.action_comment_id=$12 OR a.food_safety_control_check_id=$13 OR a.food_safety_lab_result_id=$14 OR a.food_safety_prerequisite_record_id=$15 OR a.food_safety_recall_event_id=$16 OR a.ethics_confidential_case_id=$17) AND (a.status<>'deleted' OR a.food_safety_recall_event_id IS NOT NULL) ORDER BY a.created_at,a.id`,[session.tenant.id,parent.version,parent.report,parent.audit,parent.controlTest,parent.qualification,parent.competency,parent.equipmentEvent,parent.supplierEvaluation,parent.safetyPpeRecord,parent.recordComment,parent.actionComment,parent.foodSafetyControlCheck,parent.foodSafetyLabResult,parent.foodSafetyPrerequisiteRecord,parent.foodSafetyRecallEvent,parent.ethicsConfidentialCase]);
      return {items:result.rows.map(visible),canUpload:parent.canManage&&this.storage.enabled,uploadEnabled:this.storage.enabled,maxBytes:MAX_FILE_BYTES,maxFiles:MAX_PARENT_FILES};
    });
  }
  async start(principal:Principal,tenant:string|undefined,input:UploadAttachmentDto):Promise<UploadTicket>{
    try{validateFileMetadata(input);}catch(e){if(e instanceof AttachmentRuleError)throw new HttpException(e.message,e.status);throw e;}
    if(!this.storage.enabled)throw new ServiceUnavailableException('Le stockage de fichiers n’est pas disponible.');
    return this.database.withTenant(principal,tenant,async session=>{
      const parent=await this.parent(session,input.parentType,input.parentId,true,true,input.parentType==='supplier_evaluation',input.parentType==='supplier_evaluation');
      const count=await session.db.query('SELECT count(*)::integer AS total FROM app.attachments WHERE tenant_id=$1 AND (document_version_id=$2 OR report_id=$3 OR audit_id=$4 OR control_test_id=$5 OR auditor_qualification_id=$6 OR competency_record_id=$7 OR equipment_event_id=$8 OR supplier_evaluation_id=$9 OR safety_ppe_record_id=$10 OR record_comment_id=$11 OR action_comment_id=$12 OR food_safety_control_check_id=$13 OR food_safety_lab_result_id=$14 OR food_safety_prerequisite_record_id=$15 OR food_safety_recall_event_id=$16 OR ethics_confidential_case_id=$17) AND status IN (\'pending\',\'ready\')',[session.tenant.id,parent.version,parent.report,parent.audit,parent.controlTest,parent.qualification,parent.competency,parent.equipmentEvent,parent.supplierEvaluation,parent.safetyPpeRecord,parent.recordComment,parent.actionComment,parent.foodSafetyControlCheck,parent.foodSafetyLabResult,parent.foodSafetyPrerequisiteRecord,parent.foodSafetyRecallEvent,parent.ethicsConfidentialCase]);
      if(count.rows[0].total>=MAX_PARENT_FILES)throw new ConflictException('Limite de 20 fichiers atteinte pour cet élément.');
      const id=randomUUID(),key=stagingKey(session.tenant.id,id);
      let upload;
      try{upload=await this.storage.upload(key,input.mimeType,input.size);}catch{throw new ServiceUnavailableException('Le service d’envoi de fichiers n’est pas disponible.');}
      await session.db.query(`INSERT INTO app.attachments(id,tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id,supplier_evaluation_id,safety_ppe_record_id,record_comment_id,action_comment_id,food_safety_control_check_id,food_safety_lab_result_id,food_safety_prerequisite_record_id,food_safety_recall_event_id,ethics_confidential_case_id,filename,mime_type,size,sha256,staging_key,created_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25)`,[id,session.tenant.id,parent.siteId,parent.version,parent.report,parent.audit,parent.controlTest,parent.qualification,parent.competency,parent.equipmentEvent,parent.supplierEvaluation,parent.safetyPpeRecord,parent.recordComment,parent.actionComment,parent.foodSafetyControlCheck,parent.foodSafetyLabResult,parent.foodSafetyPrerequisiteRecord,parent.foodSafetyRecallEvent,parent.ethicsConfidentialCase,input.filename,input.mimeType,input.size,input.sha256,key,session.actor.id]);
      return {attachment:visible(await this.get(session,id)),upload};
    });
  }
  async confirm(principal:Principal,tenant:string|undefined,id:string):Promise<Attachment>{
    const snapshot=await this.database.withTenant(principal,tenant,async session=>{const row=await this.get(session,id);if(row.status!=='ready')this.pending(row,session.actor.id);return {...row,tenantId:session.tenant.id};});
    if(snapshot.status==='ready')return visible(snapshot);
    const destination=finalKey(snapshot.tenantId,snapshot.id,randomUUID());
    try{await this.storage.promote(snapshot.stagingKey,destination,{size:snapshot.size,sha256:snapshot.sha256,mimeType:snapshot.mimeType});}
    catch(e){
      await this.storage.cleanup(destination);
      if(e instanceof AttachmentRuleError){
        try{await this.database.withTenant(principal,tenant,async session=>{
          const row=await this.get(session,id);if(row.status!=='pending')return;
          await this.parent(session,row.parentType,row.parentId,true,true,row.parentType==='supplier_evaluation');
          const locked=await this.get(session,id,true);if(locked.status==='pending'&&locked.createdBy===session.actor.id)await session.db.query("UPDATE app.attachments SET status='rejected',rejection_reason=$2 WHERE id=$1",[id,e.message]);
        });}catch{ /* A removed or frozen parent cannot be modified by a failed upload. */ }
        await this.storage.cleanup(snapshot.stagingKey);throw new HttpException(e.message,e.status);
      }
      const status=(e as {$metadata?:{httpStatusCode?:number}}).$metadata?.httpStatusCode;
      if(status===404)throw new ConflictException('Envoyez le fichier avant de finaliser cet envoi.');
      if(status===412)throw new ConflictException('Le fichier envoyé a changé. Recommencez sa vérification.');
      throw new ServiceUnavailableException('La vérification du fichier est temporairement indisponible. Vous pouvez la réessayer.');
    }
    // Never delete a verified final copy on an ambiguous database commit error:
    // it may already be referenced by a committed ready row. Reconcile orphans separately.
    let saved:StoredAttachment;
    try{saved=await this.database.withTenant(principal,tenant,async session=>{
      const current=await this.get(session,id);if(current.status==='ready')return current;
      await this.parent(session,current.parentType,current.parentId,true,true,current.parentType==='supplier_evaluation');
      const locked=await this.get(session,id,true);if(locked.status==='ready')return locked;
      this.pending(locked,session.actor.id);
      await session.db.query("UPDATE app.attachments SET status='ready',object_key=$2,ready_at=clock_timestamp(),rejection_reason=NULL WHERE id=$1",[id,destination]);
      return this.get(session,id);
    });}catch(error){if(error instanceof HttpException)await this.storage.cleanup(destination);throw error;}
    if(saved.objectKey!==destination)await this.storage.cleanup(destination);
    await this.storage.cleanup(snapshot.stagingKey);
    return visible(saved);
  }
  async remove(principal:Principal,tenant:string|undefined,id:string,input:RemoveAttachmentDto){
    const removed=await this.database.withTenant(principal,tenant,async session=>{
      const current=await this.get(session,id);await this.parent(session,current.parentType,current.parentId,true,true,current.parentType==='supplier_evaluation');
      const locked=await this.get(session,id,true);
      if(locked.revision!==input.revision)throw new ConflictException('Ce fichier a changé. Actualisez avant de recommencer.');
      if(!locked.canRemove)throw new ForbiddenException('Vous ne pouvez pas retirer ce fichier.');
      await session.db.query("UPDATE app.attachments SET status='deleted' WHERE id=$1",[id]);return locked;
    });
    await this.storage.cleanup(removed.stagingKey);
    // Final verified objects are retained for audit. Purging requires an explicit
    // retention policy; removing an association is not destruction of evidence.
    return {removed:true};
  }
  download(principal:Principal,tenant:string|undefined,id:string){
    return this.database.withTenant(principal,tenant,async session=>{
      const row=await this.get(session,id);if(row.status!=='ready'||!row.objectKey)throw new ConflictException('Le fichier n’est pas disponible au téléchargement.');
      try{return await this.storage.download(row.objectKey,row.filename);}catch{throw new ServiceUnavailableException('Le téléchargement est temporairement indisponible.');}
    });
  }
  history(principal:Principal,tenant:string|undefined,id:string):Promise<AttachmentEvent[]>{
    return this.database.withTenant(principal,tenant,async session=>{
      await this.get(session,id);
      const result=await session.db.query<AttachmentEvent>(`SELECT e.id,e.actor_id AS "actorId",coalesce(u.name,'Membre désactivé ou indisponible') AS "actorName",e.occurred_at AS "occurredAt",e.operation,e.before_data AS "before",e.after_data AS "after"
        FROM app.attachment_events e LEFT JOIN identity.list_members($1) u ON u.id=e.actor_id WHERE e.tenant_id=$1 AND e.attachment_id=$2 ORDER BY e.occurred_at DESC,e.id LIMIT 100`,[session.tenant.id,id]);
      return result.rows;
    });
  }
}
