import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import type {FoodSafetyHazard,FoodSafetyHazardList,FoodSafetyMonitoringRecord,FoodSafetyMonitoringRecordList} from '@sentinelle/contracts';
import type {Principal} from '../auth.js';
import {Database,type TenantSession} from '../database.js';
import {CreateFoodSafetyHazardDto,CreateFoodSafetyMonitoringDto,FoodSafetyHazardDecisionDto,FoodSafetyHazardQuery,FoodSafetyMonitoringQuery} from './hazards.dto.js';

const columns=`h.id,h.site_id AS "siteId",h.product_id AS "productId",p.code AS "productCode",p.name AS "productName",p.revision AS "productRevision",
 h.code,h.revision,h.process_step_index AS "processStepIndex",h.process_step AS "processStep",h.hazard_type AS "hazardType",
 h.hazard_description AS "hazardDescription",h.source_or_cause AS "sourceOrCause",h.severity,h.probability,h.risk_score AS "riskScore",
 h.control_type AS "controlType",h.control_measure AS "controlMeasure",h.decision_rationale AS "decisionRationale",
 h.critical_limit AS "criticalLimit",h.action_criterion AS "actionCriterion",h.monitoring_method AS "monitoringMethod",
 h.monitoring_frequency AS "monitoringFrequency",h.corrective_action AS "correctiveAction",h.verification_method AS "verificationMethod",
 h.owner_id AS "ownerId",h.owner_name AS "ownerName",h.supersedes_id AS "supersedesId",
 NOT EXISTS(SELECT 1 FROM app.food_safety_hazards n WHERE n.tenant_id=h.tenant_id AND n.supersedes_id=h.id) AS "isCurrent",
 coalesce(d.decision,'proposed') AS "assessmentStatus",d.note AS "decisionNote",d.decided_by AS "decidedBy",d.decided_by_name AS "decidedByName",d.decided_at AS "decidedAt",
 h.created_by AS "createdBy",h.created_at AS "createdAt"`;
const joins=`FROM app.food_safety_hazards h JOIN app.food_safety_products p ON p.tenant_id=h.tenant_id AND p.site_id=h.site_id AND p.id=h.product_id

 LEFT JOIN app.food_safety_hazard_decisions d ON d.tenant_id=h.tenant_id AND d.site_id=h.site_id AND d.hazard_id=h.id
`;

@Injectable()
export class FoodSafetyHazardsService {
  constructor(private readonly database:Database){}
  private writeAccess(session:TenantSession){if(!session.canWrite)throw new ForbiddenException('L’analyse des dangers est réservée aux responsables habilités du site.');}
  private async product(session:TenantSession,id:string){
    const result=await session.db.query<{siteId:string;steps:string[];current:boolean}>(`SELECT p.site_id AS "siteId",p.process_steps AS steps,
      NOT EXISTS(SELECT 1 FROM app.food_safety_products n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id) AS current
      FROM app.food_safety_products p WHERE p.tenant_id=$1 AND p.id=$2`,[session.tenant.id,id]);
    if(!result.rows[0])throw new NotFoundException('Fiche produit introuvable.');
    return result.rows[0];
  }
  private async owner(session:TenantSession,siteId:string,ownerId:string){
    const result=await session.db.query('SELECT identity.can_review_site($1,$2,$3) AS allowed',[session.tenant.id,siteId,ownerId]);
    if(!result.rows[0]?.allowed)throw new BadRequestException('Le responsable doit être habilité sur ce site.');
  }
  list(principal:Principal,tenant:string|undefined,query:FoodSafetyHazardQuery):Promise<FoodSafetyHazardList>{
    return this.database.withTenant(principal,tenant,async session=>{
      await this.product(session,query.productId);
      const count=await session.db.query<{total:number}>(`SELECT count(*)::int AS total FROM app.food_safety_hazards h
        WHERE h.tenant_id=$1 AND h.product_id=$2 AND NOT EXISTS(SELECT 1 FROM app.food_safety_hazards n WHERE n.tenant_id=h.tenant_id AND n.supersedes_id=h.id)
        AND ($3='' OR strpos(lower(h.code||' '||h.hazard_description||' '||h.source_or_cause),lower($3))>0)`,[session.tenant.id,query.productId,query.search||'']);
      const result=await session.db.query<FoodSafetyHazard>(`SELECT ${columns} ${joins}
        WHERE h.tenant_id=$1 AND h.product_id=$2 AND NOT EXISTS(SELECT 1 FROM app.food_safety_hazards n WHERE n.tenant_id=h.tenant_id AND n.supersedes_id=h.id)
        AND ($3='' OR strpos(lower(h.code||' '||h.hazard_description||' '||h.source_or_cause),lower($3))>0)
        ORDER BY h.process_step_index,h.hazard_type,h.code,h.id LIMIT $4 OFFSET $5`,[session.tenant.id,query.productId,query.search||'',query.limit,query.offset]);
      return {items:result.rows,total:count.rows[0]?.total||0};
    },'REPEATABLE READ');
  }
  detail(principal:Principal,tenant:string|undefined,id:string):Promise<FoodSafetyHazard>{
    return this.database.withTenant(principal,tenant,session=>this.detailIn(session,id));
  }
  history(principal:Principal,tenant:string|undefined,id:string):Promise<FoodSafetyHazard[]>{
    return this.database.withTenant(principal,tenant,async session=>{
      const selected=await session.db.query<{productId:string;code:string;siteId:string}>(`SELECT product_id AS "productId",code,site_id AS "siteId"
        FROM app.food_safety_hazards WHERE tenant_id=$1 AND id=$2`,[session.tenant.id,id]);
      if(!selected.rows[0])throw new NotFoundException('Danger alimentaire introuvable.');
      const result=await session.db.query<FoodSafetyHazard>(`SELECT ${columns} ${joins}
        WHERE h.tenant_id=$1 AND h.site_id=$2 AND h.product_id=$3 AND lower(h.code)=lower($4) ORDER BY h.revision DESC`,
        [session.tenant.id,selected.rows[0].siteId,selected.rows[0].productId,selected.rows[0].code]);
      return result.rows;
    });
  }
  create(principal:Principal,tenant:string|undefined,input:CreateFoodSafetyHazardDto):Promise<FoodSafetyHazard>{
    return this.database.withTenant(principal,tenant,async session=>{
      this.writeAccess(session);
      const product=await this.product(session,input.productId);
      if(!product.current&&!input.supersedesId)throw new ConflictException('Créez les nouveaux dangers sur la version courante du produit.');
      if(input.processStepIndex>=product.steps.length)throw new BadRequestException('Choisissez une étape présente dans le diagramme de fabrication.');
      await this.owner(session,product.siteId,input.ownerId);
      let revision=1;
      if(input.supersedesId){
        const prior=await session.db.query<{revision:number;code:string;productId:string}>(`SELECT h.revision,h.code,h.product_id AS "productId"
          FROM app.food_safety_hazards h WHERE h.tenant_id=$1 AND h.site_id=$2 AND h.product_id=$3 AND h.id=$4
            AND NOT EXISTS(SELECT 1 FROM app.food_safety_hazards n WHERE n.tenant_id=h.tenant_id AND n.supersedes_id=h.id)`,
          [session.tenant.id,product.siteId,input.productId,input.supersedesId]);
        if(!prior.rows[0]||prior.rows[0].productId!==input.productId||prior.rows[0].code!==input.code)
          throw new ConflictException('Le danger à réviser a changé ou son code est différent. Actualisez le registre.');
        revision=prior.rows[0].revision+1;
      }
      const id=randomUUID();
      try{
        await session.db.query(`INSERT INTO app.food_safety_hazards
          (id,tenant_id,site_id,product_id,code,revision,process_step_index,hazard_type,hazard_description,source_or_cause,severity,probability,
           control_type,control_measure,decision_rationale,critical_limit,action_criterion,monitoring_method,monitoring_frequency,corrective_action,verification_method,owner_id,supersedes_id,created_by)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)`,
          [id,session.tenant.id,product.siteId,input.productId,input.code,revision,input.processStepIndex,input.hazardType,input.hazardDescription,
            input.sourceOrCause,input.severity,input.probability,input.controlType,input.controlMeasure,input.decisionRationale,input.criticalLimit||'',
            input.actionCriterion||'',input.monitoringMethod||'',input.monitoringFrequency||'',input.correctiveAction||'',input.verificationMethod||'',
            input.ownerId,input.supersedesId||null,session.actor.id]);
      }catch(error){
        const code=typeof error==='object'&&error!==null&&'code' in error?(error as {code?:string}).code:undefined;
        if(code==='23505')throw new ConflictException('Ce code existe déjà ou une révision concurrente a été enregistrée. Actualisez le registre.');
        if(code==='23514')throw new BadRequestException('Les champs de maîtrise ne satisfont pas les exigences du type de contrôle.');
        throw error;
      }
      return this.detailIn(session,id);
    });
  }
  decide(principal:Principal,tenant:string|undefined,id:string,input:FoodSafetyHazardDecisionDto):Promise<FoodSafetyHazard>{
    return this.database.withTenant(principal,tenant,async session=>{
      this.writeAccess(session);
      const hazard=await session.db.query<{siteId:string;createdBy:string;current:boolean;decision:string|null}>(`SELECT h.site_id AS "siteId",h.created_by AS "createdBy",
        NOT EXISTS(SELECT 1 FROM app.food_safety_hazards n WHERE n.tenant_id=h.tenant_id AND n.supersedes_id=h.id) AS current,
        d.decision FROM app.food_safety_hazards h LEFT JOIN app.food_safety_hazard_decisions d ON d.tenant_id=h.tenant_id AND d.hazard_id=h.id
        WHERE h.tenant_id=$1 AND h.id=$2`,[session.tenant.id,id]);
      if(!hazard.rows[0])throw new NotFoundException('Danger alimentaire introuvable.');
      if(!hazard.rows[0].current||hazard.rows[0].decision)throw new ConflictException('Cette version a déjà été révisée ou décidée. Actualisez le registre.');
      await this.owner(session,hazard.rows[0].siteId,session.actor.id);
      if(hazard.rows[0].createdBy===session.actor.id)throw new ForbiddenException('Une autre personne habilitée doit valider ou retourner cette analyse.');
      try{
        await session.db.query(`INSERT INTO app.food_safety_hazard_decisions(id,tenant_id,site_id,hazard_id,decision,note,decided_by)
          VALUES($1,$2,$3,$4,$5,$6,$7)`,[randomUUID(),session.tenant.id,hazard.rows[0].siteId,id,input.decision,input.note,session.actor.id]);
      }catch(error){
        const code=typeof error==='object'&&error!==null&&'code' in error?(error as {code?:string}).code:undefined;
        if(code==='23505')throw new ConflictException('Cette analyse a déjà reçu une décision. Actualisez le registre.');
        if(code==='23514')throw new ForbiddenException('La décision doit être indépendante et concerner une analyse en cours.');
        throw error;
      }
      return this.detailIn(session,id);
    });
  }
  monitoring(principal:Principal,tenant:string|undefined,id:string,q:FoodSafetyMonitoringQuery):Promise<FoodSafetyMonitoringRecordList>{
    return this.database.withTenant(principal,tenant,async session=>{
      const hazard=await session.db.query('SELECT id FROM app.food_safety_hazards WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);
      if(!hazard.rowCount)throw new NotFoundException('Danger alimentaire introuvable.');
      const count=await session.db.query<{total:number}>('SELECT count(*)::int total FROM app.food_safety_monitoring_records WHERE tenant_id=$1 AND hazard_id=$2',[session.tenant.id,id]);
      const result=await session.db.query<FoodSafetyMonitoringRecord>(`SELECT r.id,r.site_id AS "siteId",r.hazard_id AS "hazardId",r.measured_value AS "measuredValue",
        r.unit,r.observed_at AS "observedAt",r.within_limit AS "withinLimit",r.deviation_note AS "deviationNote",r.correction,
        r.recorded_by AS "recordedBy",r.recorded_by_name AS "recordedByName",r.recorded_at AS "recordedAt"
        FROM app.food_safety_monitoring_records r
        WHERE r.tenant_id=$1 AND r.hazard_id=$2 ORDER BY r.observed_at DESC,r.id DESC LIMIT $3 OFFSET $4`,[session.tenant.id,id,q.limit,q.offset]);
      return {items:result.rows,total:count.rows[0]?.total||0,limit:q.limit,offset:q.offset};
    },'REPEATABLE READ');
  }
  recordMonitoring(principal:Principal,tenant:string|undefined,id:string,input:CreateFoodSafetyMonitoringDto):Promise<FoodSafetyMonitoringRecord>{
    return this.database.withTenant(principal,tenant,async session=>{
      this.writeAccess(session);
      const row=await session.db.query<{siteId:string;controlType:string;limit:string;action:string;decision:string|null;current:boolean}>(`SELECT h.site_id AS "siteId",h.control_type AS "controlType",h.critical_limit AS "limit",
        h.action_criterion AS action,d.decision,NOT EXISTS(SELECT 1 FROM app.food_safety_hazards n WHERE n.tenant_id=h.tenant_id AND n.supersedes_id=h.id) AS current
        FROM app.food_safety_hazards h LEFT JOIN app.food_safety_hazard_decisions d ON d.tenant_id=h.tenant_id AND d.hazard_id=h.id
        WHERE h.tenant_id=$1 AND h.id=$2`,[session.tenant.id,id]);
      const hazard=row.rows[0];
      if(!hazard)throw new NotFoundException('Danger alimentaire introuvable.');
      if(!hazard.current||hazard.decision!=='validated'||!['ccp','prpo'].includes(hazard.controlType))
        throw new ConflictException('La surveillance nécessite un PRPo/CCP courant et validé.');
      let bounds:{minimum:number;maximum:number;unit:string};
      try{bounds=JSON.parse(hazard.limit||hazard.action||'') as {minimum:number;maximum:number;unit:string};}
      catch{throw new BadRequestException('Configurez une plage numérique minimum/maximum dans la limite ou le critère d’action avant la surveillance.');}
      if(typeof bounds.minimum!=='number'||typeof bounds.maximum!=='number'||typeof bounds.unit!=='string'||!bounds.unit.trim()||bounds.minimum>=bounds.maximum)
        throw new BadRequestException('La limite doit contenir une plage JSON avec minimum, maximum et unité.');
      if(bounds.unit.trim().toLocaleLowerCase()!==input.unit.trim().toLocaleLowerCase())
        throw new BadRequestException(`L’unité attendue est ${bounds.unit}.`);
      const within=input.measuredValue>=bounds.minimum&&input.measuredValue<=bounds.maximum;
      const note=(input.deviationNote||'').trim(),correction=(input.correction||'').trim();
      if(!within&&(!note||!correction))throw new BadRequestException('Un dépassement exige son constat et la correction appliquée.');
      const result=await session.db.query<FoodSafetyMonitoringRecord>(`INSERT INTO app.food_safety_monitoring_records
        (id,tenant_id,site_id,hazard_id,measured_value,unit,observed_at,within_limit,deviation_note,correction,recorded_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        RETURNING id,site_id AS "siteId",hazard_id AS "hazardId",measured_value AS "measuredValue",unit,observed_at AS "observedAt",
          within_limit AS "withinLimit",deviation_note AS "deviationNote",correction,recorded_by AS "recordedBy",recorded_by_name AS "recordedByName",recorded_at AS "recordedAt"`,
        [randomUUID(),session.tenant.id,hazard.siteId,id,input.measuredValue,input.unit,input.observedAt,within,note,correction,session.actor.id]);
      const record=result.rows[0];
      if(!record)throw new NotFoundException('Enregistrement de surveillance introuvable après insertion.');
      return record;
    });
  }
  private async detailIn(session:TenantSession,id:string):Promise<FoodSafetyHazard>{
    const result=await session.db.query<FoodSafetyHazard>(`SELECT ${columns} ${joins} WHERE h.tenant_id=$1 AND h.id=$2`,[session.tenant.id,id]);
    if(!result.rows[0])throw new NotFoundException('Danger alimentaire introuvable.');
    return result.rows[0];
  }
}
