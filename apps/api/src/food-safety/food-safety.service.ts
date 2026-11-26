import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import type {FoodSafetyProduct,FoodSafetyProductList} from '@sentinelle/contracts';
import type {Principal} from '../auth.js';
import {Database,type TenantSession} from '../database.js';
import {CreateFoodSafetyProductDto,FoodSafetyProductQuery} from './dto.js';

const columns=`p.id,p.site_id AS "siteId",s.name AS "siteName",p.code,p.revision,p.name,p.description,
 p.intended_use AS "intendedUse",p.target_consumers AS "targetConsumers",p.allergens,p.packaging,
 p.storage_conditions AS "storageConditions",p.shelf_life_days AS "shelfLifeDays",p.process_steps AS "processSteps",
 p.owner_id AS "ownerId",p.owner_name AS "ownerName",p.supersedes_id AS "supersedesId",
 NOT EXISTS(SELECT 1 FROM app.food_safety_products n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id) AS "isCurrent",
 p.created_by AS "createdBy",p.created_at AS "createdAt"`;

@Injectable()
export class FoodSafetyService {
  constructor(private readonly database:Database){}
  private writeAccess(session:TenantSession){if(!session.canWrite)throw new ForbiddenException('La description des produits est réservée aux responsables habilités du site.');}
  private async owner(session:TenantSession,siteId:string,ownerId:string){
    const result=await session.db.query('SELECT identity.can_review_site($1,$2,$3) AS allowed',[session.tenant.id,siteId,ownerId]);
    if(!result.rows[0]?.allowed)throw new BadRequestException('Le responsable doit être habilité sur ce site.');
  }
  list(principal:Principal,tenant:string|undefined,query:FoodSafetyProductQuery):Promise<FoodSafetyProductList>{
    return this.database.withTenant(principal,tenant,async session=>{
      const args=[session.tenant.id,query.siteId||null,query.search||''];
      const where=`p.tenant_id=$1 AND ($2::uuid IS NULL OR p.site_id=$2)
        AND NOT EXISTS(SELECT 1 FROM app.food_safety_products n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id)
        AND ($3::text='' OR strpos(lower(p.code||' '||p.name||' '||p.intended_use||' '||p.target_consumers),lower($3))>0)`;
      const count=await session.db.query<{total:number}>(`SELECT count(*)::int AS total FROM app.food_safety_products p WHERE ${where}`,args);
      const result=await session.db.query<FoodSafetyProduct>(`SELECT ${columns}
        FROM app.food_safety_products p JOIN app.sites s ON s.tenant_id=p.tenant_id AND s.id=p.site_id
        WHERE ${where}
        ORDER BY p.created_at DESC,p.id LIMIT $4 OFFSET $5`,[...args,query.limit,query.offset]);
      return {items:result.rows,total:count.rows[0]?.total||0};
    });
  }
  detail(principal:Principal,tenant:string|undefined,id:string):Promise<FoodSafetyProduct>{
    return this.database.withTenant(principal,tenant,async session=>{
      const result=await session.db.query<FoodSafetyProduct>(`SELECT ${columns}
        FROM app.food_safety_products p JOIN app.sites s ON s.tenant_id=p.tenant_id AND s.id=p.site_id
        WHERE p.tenant_id=$1 AND p.id=$2`,[session.tenant.id,id]);
      if(!result.rows[0])throw new NotFoundException('Fiche produit introuvable.');
      return result.rows[0];
    });
  }
  history(principal:Principal,tenant:string|undefined,id:string):Promise<FoodSafetyProduct[]>{
    return this.database.withTenant(principal,tenant,async session=>{
      const selected=await session.db.query<{siteId:string;code:string}>(
        'SELECT site_id AS "siteId",code FROM app.food_safety_products WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);
      if(!selected.rows[0])throw new NotFoundException('Fiche produit introuvable.');
      const result=await session.db.query<FoodSafetyProduct>(`SELECT ${columns}
        FROM app.food_safety_products p JOIN app.sites s ON s.tenant_id=p.tenant_id AND s.id=p.site_id
        WHERE p.tenant_id=$1 AND p.site_id=$2 AND lower(p.code)=lower($3) ORDER BY p.revision DESC`,
        [session.tenant.id,selected.rows[0].siteId,selected.rows[0].code]);
      return result.rows;
    });
  }
  create(principal:Principal,tenant:string|undefined,input:CreateFoodSafetyProductDto):Promise<FoodSafetyProduct>{
    return this.database.withTenant(principal,tenant,async session=>{
      this.writeAccess(session);
      const site=await session.db.query('SELECT id FROM app.sites WHERE tenant_id=$1 AND id=$2',[session.tenant.id,input.siteId]);
      if(!site.rowCount)throw new BadRequestException('Site non accessible.');
      await this.owner(session,input.siteId,input.ownerId);
      let revision=1;
      if(input.supersedesId){
        const prior=await session.db.query<{revision:number;code:string}>(`SELECT p.revision,p.code FROM app.food_safety_products p
          WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$3
            AND NOT EXISTS(SELECT 1 FROM app.food_safety_products n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id)
          FOR UPDATE`,[session.tenant.id,input.siteId,input.supersedesId]);
        if(!prior.rows[0]||prior.rows[0].code!==input.code)
          throw new ConflictException('La fiche à réviser a changé ou son code est différent. Actualisez le registre.');
        revision=prior.rows[0].revision+1;
      }
      const id=randomUUID();
      try{
        await session.db.query(`INSERT INTO app.food_safety_products
          (id,tenant_id,site_id,code,revision,name,description,intended_use,target_consumers,allergens,packaging,storage_conditions,shelf_life_days,process_steps,owner_id,supersedes_id,created_by)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15,$16,$17)`,
          [id,session.tenant.id,input.siteId,input.code,revision,input.name,input.description||'',input.intendedUse,input.targetConsumers,
            input.allergens||'',input.packaging||'',input.storageConditions,input.shelfLifeDays??null,JSON.stringify(input.processSteps),input.ownerId,input.supersedesId||null,session.actor.id]);
      }catch(error){
        if(typeof error==='object'&&error!==null&&'code' in error&&(error as {code?:string}).code==='23505')
          throw new ConflictException('Ce code existe déjà ou une révision a été créée simultanément. Actualisez le registre.');
        throw error;
      }
      return this.detailInSession(session,id);
    });
  }
  private async detailInSession(session:TenantSession,id:string){
    const result=await session.db.query<FoodSafetyProduct>(`SELECT ${columns}
      FROM app.food_safety_products p JOIN app.sites s ON s.tenant_id=p.tenant_id AND s.id=p.site_id
      WHERE p.tenant_id=$1 AND p.id=$2`,[session.tenant.id,id]);
    if(!result.rows[0])throw new NotFoundException('Fiche produit introuvable.');
    return result.rows[0];
  }
}
