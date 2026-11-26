import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import type {EquipmentEvent,EquipmentList,EquipmentRecord} from '@sentinelle/contracts';
import type {Principal} from '../auth.js';
import {Database,type TenantSession} from '../database.js';
import {CreateEquipmentDto,CreateEquipmentEventDto,EquipmentQuery} from './equipment.dto.js';
const recordColumns=`e.id,e.site_id AS "siteId",s.name AS "siteName",e.name,e.asset_tag AS "assetTag",e.serial_number AS "serialNumber",e.manufacturer,e.model,e.location,e.criticality,e.calibration_interval_months AS "calibrationIntervalMonths",e.owner_id AS "ownerId",o.name AS "ownerName",e.created_by AS "createdBy",e.created_at AS "createdAt"`;
const eventColumns=`v.id,v.equipment_id AS "equipmentId",v.event_type AS "eventType",v.performed_on::text AS "performedOn",v.next_due_on::text AS "nextDueOn",v.result,v.provider,v.evidence_reference AS "evidenceReference",v.conclusion,v.performed_by AS "performedBy",m.name AS "performerName",v.created_at AS "createdAt"`;
@Injectable()
export class EquipmentService {
 constructor(private readonly database:Database){}
 private write(session:TenantSession){if(!session.canWrite)throw new ForbiddenException('Registre réservé aux responsables habilités du site.');}
 list(principal:Principal,tenant:string|undefined,query:EquipmentQuery):Promise<EquipmentList>{return this.database.withTenant(principal,tenant,async session=>{
  this.write(session);const args=[session.tenant.id,query.siteId,(query.search||'').trim()];
  const where=`WHERE e.tenant_id=$1 AND e.site_id=$2 AND ($3::text='' OR e.name ILIKE '%'||$3||'%' OR e.asset_tag ILIKE '%'||$3||'%' OR e.serial_number ILIKE '%'||$3||'%')`;
  const count=await session.db.query(`SELECT count(*)::int AS total FROM app.equipment_register e ${where}`,args);
  const {rows}=await session.db.query<EquipmentRecord>(`SELECT ${recordColumns},latest.id AS "latestEventId",latest.event_type AS "latestEventType",latest.performed_on::text AS "latestPerformedOn",latest.next_due_on::text AS "latestNextDueOn",latest.result AS "latestResult",CASE WHEN latest.id IS NULL OR latest.next_due_on IS NULL THEN 'no_schedule' WHEN latest.next_due_on<(statement_timestamp() AT TIME ZONE 'UTC')::date THEN 'overdue' WHEN latest.next_due_on<=(statement_timestamp() AT TIME ZONE 'UTC')::date+30 THEN 'upcoming' ELSE 'current' END AS status
   FROM app.equipment_register e JOIN app.sites s ON s.tenant_id=e.tenant_id AND s.id=e.site_id JOIN identity.list_members($1) o ON o.id=e.owner_id LEFT JOIN LATERAL(SELECT id,event_type,performed_on,next_due_on,result FROM app.equipment_events v WHERE v.tenant_id=e.tenant_id AND v.equipment_id=e.id ORDER BY v.performed_on DESC,v.created_at DESC,v.id DESC LIMIT 1) latest ON true ${where} ORDER BY e.name,e.asset_tag LIMIT $4 OFFSET $5`,[...args,query.limit,query.offset]);
  return {items:rows,total:count.rows[0].total};
 });}
 create(principal:Principal,tenant:string|undefined,input:CreateEquipmentDto){return this.database.withTenant(principal,tenant,async session=>{
  this.write(session);const eligible=await session.db.query('SELECT identity.can_review_site($1,$2,$3) AS allowed',[session.tenant.id,input.siteId,input.ownerId]);if(!eligible.rows[0]?.allowed)throw new BadRequestException('Le responsable doit être habilité sur le site.');
  const id=randomUUID();try{await session.db.query(`INSERT INTO app.equipment_register(id,tenant_id,site_id,name,asset_tag,serial_number,manufacturer,model,location,criticality,calibration_interval_months,owner_id,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,[id,session.tenant.id,input.siteId,input.name,input.assetTag,input.serialNumber||'',input.manufacturer||'',input.model||'',input.location||'',input.criticality,input.calibrationIntervalMonths||null,input.ownerId,session.actor.id]);}catch(e){if((e as {code?:string}).code==='23505')throw new ConflictException('Cette étiquette d’équipement existe déjà sur le site.');throw e;}
  return {id};
 });}
 events(principal:Principal,tenant:string|undefined,id:string):Promise<EquipmentEvent[]>{return this.database.withTenant(principal,tenant,async session=>{
  this.write(session);const parent=await session.db.query('SELECT id FROM app.equipment_register WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);if(!parent.rowCount)throw new NotFoundException('Équipement introuvable.');
  const {rows}=await session.db.query<EquipmentEvent>(`SELECT ${eventColumns} FROM app.equipment_events v JOIN identity.list_members($1) m ON m.id=v.performed_by WHERE v.tenant_id=$1 AND v.equipment_id=$2 ORDER BY v.performed_on DESC,v.created_at DESC,v.id DESC`,[session.tenant.id,id]);return rows;
 });}
 addEvent(principal:Principal,tenant:string|undefined,id:string,input:CreateEquipmentEventDto){return this.database.withTenant(principal,tenant,async session=>{
  this.write(session);if(input.nextDueOn&&input.nextDueOn<input.performedOn)throw new BadRequestException('La prochaine échéance doit suivre la date du contrôle.');
  const parent=await session.db.query('SELECT site_id AS "siteId",calibration_interval_months AS "interval" FROM app.equipment_register WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);if(!parent.rows[0])throw new NotFoundException('Équipement introuvable.');
  if(input.eventType==='calibration'&&parent.rows[0].interval&&!input.nextDueOn)throw new BadRequestException('Indiquez la prochaine échéance d’étalonnage.');
  const eventId=randomUUID();await session.db.query(`INSERT INTO app.equipment_events(id,tenant_id,site_id,equipment_id,event_type,performed_on,next_due_on,result,provider,evidence_reference,conclusion,performed_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,[eventId,session.tenant.id,parent.rows[0].siteId,id,input.eventType,input.performedOn,input.nextDueOn||null,input.result,input.provider||'',input.evidenceReference,input.conclusion,session.actor.id]);return {id:eventId};
 });}
}
