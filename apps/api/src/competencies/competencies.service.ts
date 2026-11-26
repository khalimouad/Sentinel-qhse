import {BadRequestException,ForbiddenException,Injectable} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import type {CompetencyRecord,CompetencyRecordList} from '@sentinelle/contracts';
import type {Principal} from '../auth.js';
import {Database,type TenantSession} from '../database.js';
import {CompetencyQuery,CompetencyRecordDto} from './competencies.dto.js';

const columns=`c.id,c.site_id AS "siteId",c.member_id AS "memberId",m.name AS "memberName",c.competency,c.record_type AS "recordType",c.assessed_training_id AS "trainingRecordId",t.competency AS "trainingCompetency",t.completed_on::text AS "trainingCompletedOn",t.provider AS "trainingProvider",c.training_effectiveness AS "trainingEffectiveness",c.level,c.outcome,c.provider,c.completed_on::text AS "completedOn",c.valid_until::text AS "validUntil",c.evidence_reference AS "evidenceReference",c.assessed_by AS "assessedBy",a.name AS "assessorName",c.created_at AS "createdAt"`;
@Injectable()
export class CompetenciesService {
 constructor(private readonly database:Database){}
 private write(session:TenantSession){if(!session.canWrite)throw new ForbiddenException('Le registre des compétences est réservé aux responsables habilités du site.');}
 list(principal:Principal,tenant:string|undefined,query:CompetencyQuery):Promise<CompetencyRecordList>{return this.database.withTenant(principal,tenant,async session=>{
  const args=[session.tenant.id,query.siteId,query.memberId||null,query.recordType||null,(query.search||'').trim()];
  const where=`WHERE c.tenant_id=$1 AND c.site_id=$2 AND ($3::uuid IS NULL OR c.member_id=$3) AND ($4::text IS NULL OR c.record_type=$4) AND ($5::text='' OR c.competency ILIKE '%'||$5||'%' OR c.outcome ILIKE '%'||$5||'%' OR coalesce(c.provider,'') ILIKE '%'||$5||'%') AND (identity.can_write_site(c.tenant_id,c.site_id) OR c.member_id=identity.actor_id())`;
  const count=await session.db.query(`SELECT count(*)::int AS total FROM app.competency_records c ${where}`,args);
  const {rows}=await session.db.query<CompetencyRecord>(`SELECT ${columns} FROM app.competency_records c JOIN identity.list_members($1) m ON m.id=c.member_id JOIN identity.list_members($1) a ON a.id=c.assessed_by LEFT JOIN app.competency_records t ON t.tenant_id=c.tenant_id AND t.id=c.assessed_training_id ${where} ORDER BY c.completed_on DESC,c.created_at DESC,c.id LIMIT $6 OFFSET $7`,[...args,query.limit,query.offset]);
  return {items:rows,total:count.rows[0].total};
 });}
 create(principal:Principal,tenant:string|undefined,input:CompetencyRecordDto):Promise<CompetencyRecord>{return this.database.withTenant(principal,tenant,async session=>{
  this.write(session);
  if(input.memberId===session.actor.id)throw new BadRequestException('Une autre personne habilitée doit évaluer ou enregistrer votre formation.');
  if(input.validUntil&&input.validUntil<input.completedOn)throw new BadRequestException('La validité doit se terminer après la date de réalisation.');
  if(input.recordType==='training'&&!input.provider?.trim())throw new BadRequestException('Indiquez l’organisme ou le formateur de la formation.');
  if(input.trainingRecordId&&input.recordType!=='assessment')throw new BadRequestException('Seule une évaluation peut mesurer l’efficacité d’une formation.');
  if(Boolean(input.trainingRecordId)!==Boolean(input.trainingEffectiveness))throw new BadRequestException('Indiquez un résultat d’efficacité lorsque vous évaluez une formation.');
  const eligible=await session.db.query('SELECT identity.can_review_site($1,$2,$3) AS allowed',[session.tenant.id,input.siteId,input.memberId]);
  if(!eligible.rows[0]?.allowed)throw new BadRequestException('Le membre doit être habilité sur ce site.');
  if(input.trainingRecordId){const training=await session.db.query("SELECT id FROM app.competency_records WHERE tenant_id=$1 AND site_id=$2 AND member_id=$3 AND id=$4 AND record_type='training' AND competency=$5 AND completed_on<=$6",[session.tenant.id,input.siteId,input.memberId,input.trainingRecordId,input.competency,input.completedOn]);if(!training.rowCount)throw new BadRequestException('La formation doit correspondre à la compétence, au membre et au site, et précéder l’évaluation.');}
  const id=randomUUID();
  try{await session.db.query(`INSERT INTO app.competency_records(id,tenant_id,site_id,member_id,competency,record_type,level,outcome,provider,completed_on,valid_until,evidence_reference,assessed_by,assessed_training_id,training_effectiveness)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,[id,session.tenant.id,input.siteId,input.memberId,input.competency,input.recordType,input.level??null,input.outcome,input.provider||null,input.completedOn,input.validUntil||null,input.evidenceReference,session.actor.id,input.trainingRecordId||null,input.trainingEffectiveness||null]);}
  catch(error){if((error as {code?:string}).code==='23505'&&input.trainingRecordId)throw new BadRequestException('Une évaluation d’efficacité existe déjà pour cette formation.');throw error;}
  const {rows}=await session.db.query<CompetencyRecord>(`SELECT ${columns} FROM app.competency_records c JOIN identity.list_members($1) m ON m.id=c.member_id JOIN identity.list_members($1) a ON a.id=c.assessed_by LEFT JOIN app.competency_records t ON t.tenant_id=c.tenant_id AND t.id=c.assessed_training_id WHERE c.tenant_id=$1 AND c.id=$2`,[session.tenant.id,id]);
  return rows[0];
 });}
}
