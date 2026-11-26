import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import type {Actor,FoodSafetyTeamEvent,FoodSafetyTeamMember} from '@sentinelle/contracts';
import type {Principal} from '../auth.js';
import {Database,type TenantSession} from '../database.js';
import {CreateFoodSafetyTeamMemberDto,FoodSafetyEligibleMembersQuery,FoodSafetyTeamQuery,UpdateFoodSafetyTeamMemberDto} from './team.dto.js';

const columns=`t.id,t.site_id AS "siteId",t.member_id AS "memberId",t.member_name AS "memberName",t.role,t.status,t.expertise,
 t.responsibilities,t.version,t.change_reason AS "changeReason",t.created_by AS "createdBy",t.updated_by AS "updatedBy",
 t.updated_by_name AS "updatedByName",t.created_at AS "createdAt",t.updated_at AS "updatedAt"`;

@Injectable()
export class FoodSafetyTeamService {
  constructor(private readonly database:Database){}
  private writeAccess(session:TenantSession){if(!session.canWrite)throw new ForbiddenException('La composition de l’équipe est réservée aux responsables habilités du site.');}
  private async siteAccess(session:TenantSession,siteId:string){
    const result=await session.db.query('SELECT identity.has_site_access($1,$2) AS allowed',[session.tenant.id,siteId]);
    if(!result.rows[0]?.allowed)throw new ForbiddenException('Ce site n’est pas accessible.');
  }
  list(principal:Principal,tenant:string|undefined,query:FoodSafetyTeamQuery):Promise<FoodSafetyTeamMember[]>{
    return this.database.withTenant(principal,tenant,async session=>{
      await this.siteAccess(session,query.siteId);
      const result=await session.db.query<FoodSafetyTeamMember>(`SELECT ${columns}
        FROM app.food_safety_team_members t
        WHERE t.tenant_id=$1 AND t.site_id=$2 ORDER BY CASE t.status WHEN 'active' THEN 0 ELSE 1 END,t.role,t.member_name,t.id`,
        [session.tenant.id,query.siteId]);
      return result.rows;
    });
  }
  eligible(principal:Principal,tenant:string|undefined,query:FoodSafetyEligibleMembersQuery):Promise<Actor[]>{
    return this.database.withTenant(principal,tenant,async session=>{
      await this.siteAccess(session,query.siteId);
      const result=await session.db.query<Actor>(`SELECT member.id,member.name FROM identity.list_members($1) member
        WHERE identity.can_assign_site($1,$2,member.id)
          AND ($3::text='' OR strpos(lower(member.name),lower($3))>0)
        ORDER BY member.name,member.id`,[session.tenant.id,query.siteId,query.search||'']);
      return result.rows;
    });
  }
  create(principal:Principal,tenant:string|undefined,input:CreateFoodSafetyTeamMemberDto):Promise<FoodSafetyTeamMember>{
    return this.database.withTenant(principal,tenant,async session=>{
      this.writeAccess(session);await this.siteAccess(session,input.siteId);
      const eligible=await session.db.query('SELECT identity.can_assign_site($1,$2,$3) AS allowed',[session.tenant.id,input.siteId,input.memberId]);
      if(!eligible.rows[0]?.allowed)throw new BadRequestException('Le membre doit avoir accès au site sélectionné.');
      const id=randomUUID();
      try{
        await session.db.query(`INSERT INTO app.food_safety_team_members
          (id,tenant_id,site_id,member_id,role,expertise,responsibilities,created_by,updated_by)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$8)`,
          [id,session.tenant.id,input.siteId,input.memberId,input.role,input.expertise||'',input.responsibilities,session.actor.id]);
      }catch(error){
        const code=typeof error==='object'&&error!==null&&'code' in error?(error as {code?:string}).code:undefined;
        if(code==='23505')throw new ConflictException('Cette personne est déjà membre de l’équipe, ou une équipe active possède déjà un responsable.');
        if(code==='23514')throw new BadRequestException('La composition de l’équipe ne respecte pas les règles du site.');
        throw error;
      }
      return this.detailIn(session,id);
    });
  }
  update(principal:Principal,tenant:string|undefined,id:string,input:UpdateFoodSafetyTeamMemberDto):Promise<FoodSafetyTeamMember>{
    return this.database.withTenant(principal,tenant,async session=>{
      this.writeAccess(session);
      const current=await session.db.query<{version:number;siteId:string}>(`SELECT version,site_id AS "siteId" FROM app.food_safety_team_members
        WHERE tenant_id=$1 AND id=$2 FOR UPDATE`,[session.tenant.id,id]);
      if(!current.rows[0])throw new NotFoundException('Membre de l’équipe introuvable.');
      await this.siteAccess(session,current.rows[0].siteId);
      if(current.rows[0].version!==input.expectedVersion)throw new ConflictException('La fiche de l’équipe a changé. Actualisez avant de la modifier.');
      try{
        const result=await session.db.query(`UPDATE app.food_safety_team_members SET role=$4,status=$5,expertise=$6,responsibilities=$7,
          version=version+1,change_reason=$8,updated_by=$9,updated_at=clock_timestamp()
          WHERE tenant_id=$1 AND site_id=$2 AND id=$3 AND version=$10 RETURNING id`,
          [session.tenant.id,current.rows[0].siteId,id,input.role,input.status,input.expertise||'',input.responsibilities,input.changeReason,session.actor.id,input.expectedVersion]);
        if(!result.rowCount)throw new ConflictException('La fiche de l’équipe a changé. Actualisez avant de la modifier.');
      }catch(error){
        if(error instanceof ConflictException)throw error;
        const code=typeof error==='object'&&error!==null&&'code' in error?(error as {code?:string}).code:undefined;
        if(code==='23505')throw new ConflictException('Une équipe active possède déjà un responsable.');
        if(code==='23514')throw new BadRequestException('La révision doit inclure un changement réel et un motif.');
        throw error;
      }
      return this.detailIn(session,id);
    });
  }
  history(principal:Principal,tenant:string|undefined,id:string):Promise<FoodSafetyTeamEvent[]>{
    return this.database.withTenant(principal,tenant,async session=>{
      await this.detailIn(session,id);
      const result=await session.db.query<FoodSafetyTeamEvent>(`SELECT e.id,e.team_member_id AS "teamMemberId",e.actor_id AS "actorId",
        e.actor_name AS "actorName",e.operation,e.occurred_at AS "occurredAt",e.before_data AS "before",e.after_data AS "after"
        FROM app.food_safety_team_events e
        WHERE e.tenant_id=$1 AND e.team_member_id=$2 ORDER BY e.occurred_at,e.id`,[session.tenant.id,id]);
      return result.rows;
    });
  }
  private async detailIn(session:TenantSession,id:string):Promise<FoodSafetyTeamMember>{
    const result=await session.db.query<FoodSafetyTeamMember>(`SELECT ${columns}
      FROM app.food_safety_team_members t
      WHERE t.tenant_id=$1 AND t.id=$2`,[session.tenant.id,id]);
    if(!result.rows[0])throw new NotFoundException('Membre de l’équipe introuvable.');
    return result.rows[0];
  }
}
