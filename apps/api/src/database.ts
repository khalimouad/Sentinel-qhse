import { BadRequestException, ForbiddenException, Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { isUUID } from 'class-validator';
import pg from 'pg';
import type { Actor, TenantSummary } from '@sentinelle/contracts';
import { CONFIG, type Config, type Principal } from './auth.js';

interface Session { db: pg.PoolClient; actor: Actor }
export interface TenantSession extends Session { tenant: TenantSummary; canWrite: boolean }
@Injectable()
export class Database implements OnModuleInit, OnModuleDestroy {
  private readonly pool: pg.Pool;
  constructor(@Inject(CONFIG) config: Config) {
    // Each Vercel instance has its own pool; keep serverless concurrency from
    // multiplying the number of PostgreSQL connections unnecessarily.
    const ca = process.env.DATABASE_TLS_CA;
    const databaseUrl = new URL(config.databaseUrl);
    if (ca) {
      // pg connection-string SSL options would override the explicit TLS configuration.
      for (const option of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert']) {
        databaseUrl.searchParams.delete(option);
      }
    }
    this.pool = new pg.Pool({ connectionString: ca ? databaseUrl.href : config.databaseUrl,
      ssl: ca ? { ca, rejectUnauthorized: true } : undefined, max: process.env.VERCEL ? 2 : 10, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30000 });
    this.pool.on('error', () => console.error('An idle database connection failed.'));
  }
  async onModuleInit() {
    const { rows } = await this.pool.query(`SELECT current_user AS name, rolsuper, rolbypassrls,
      EXISTS (SELECT 1 FROM pg_namespace n WHERE n.nspname IN ('app','identity') AND pg_has_role(current_user,n.nspowner,'MEMBER')) AS owner_member
      FROM pg_roles WHERE rolname = current_user`);
    if (!rows[0] || rows[0].name !== 'sentinelle_app' || rows[0].rolsuper || rows[0].rolbypassrls || rows[0].owner_member) {
      throw new Error('The API requires the restricted sentinelle_app role without SUPERUSER or BYPASSRLS.');
    }
    const reportHistory = await this.pool.query(`SELECT
      to_regclass('app.report_suggestion_decisions') IS NOT NULL
      AND to_regclass('app.report_suggestion_action_events') IS NOT NULL
      AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='app' AND table_name='report_events' AND column_name='actor_name')
      AND to_regclass('app.action_due_reminder_receipts') IS NOT NULL
      AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='app' AND table_name='actions' AND column_name='food_safety_source_id')
      AND to_regclass('app.ethics_confidential_cases') IS NOT NULL
      AND to_regclass('app.ethics_confidential_case_members') IS NOT NULL
      AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='app' AND table_name='ethics_confidential_case_events' AND column_name='reporter_visible')
      AND to_regprocedure('app.is_ethics_confidential_investigator(uuid,uuid,uuid)') IS NOT NULL
      AND to_regprocedure('app.ethics_confidential_status_transition_allowed(text,text)') IS NOT NULL
      AND to_regclass('app.ethics_confidential_case_single_submission_event') IS NOT NULL
      AND to_regclass('app.ethics_confidential_intake_links') IS NOT NULL
      AND to_regclass('app.ethics_confidential_intake_daily_limits') IS NOT NULL
      AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='app' AND table_name='ethics_confidential_case_events' AND column_name='actor_label')
      AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='app' AND table_name='ethics_confidential_cases' AND column_name='reporter_access_active')
      AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='app' AND table_name='ethics_confidential_cases' AND column_name='closure_conclusion')
      AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='app' AND table_name='ethics_confidential_cases' AND column_name='intake_link_id')
      AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='app' AND table_name='ethics_confidential_cases' AND column_name='reporter_access_code_hash')
      AND to_regclass('app.attachments_ethics_confidential_case_idx') IS NOT NULL
      AND to_regclass('app.actions_ethics_record_idx') IS NOT NULL
      AND to_regclass('app.ethics_due_diligence_assessment_idx') IS NOT NULL
      AND to_regclass('app.actions_ethics_due_diligence_idx') IS NOT NULL
      AND to_regclass('app.ethics_confidential_followup_daily_limits') IS NOT NULL
      AND to_regclass('app.ethics_risk_reviews_party_idx') IS NOT NULL
      AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='app' AND table_name='ethics_due_diligence_entries' AND column_name='match_disposition')
      AND to_regprocedure('app.can_manage_supplier_attachment_lifecycle(uuid,uuid,uuid)') IS NOT NULL
      AND to_regclass('app.hls_clause_suggestion_decisions') IS NOT NULL AS ready`);
    if (!reportHistory.rows[0]?.ready) {
      throw new Error('Report-history migrations 126–128, action-reminder migration 129, food-safety action-link migration 130, and confidential case/action migrations 131–147 are required. Run npm run db:migrate with the migration owner before starting the API.');
    }
  }
  async onModuleDestroy() { await this.pool.end(); }
  async healthy() { await this.pool.query('SELECT 1'); return { status: 'ok' }; }
  async publicSurvey<T extends pg.QueryResultRow>(query:string,values:unknown[]){const db=await this.pool.connect();try{await db.query('BEGIN');await db.query("SET LOCAL statement_timeout='5s'");await db.query("SET LOCAL lock_timeout='2s'");const result=await db.query<T>(query,values);await db.query('COMMIT');return result.rows;}catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}}
  async withConfidentialIntake<T>(tokenHash:string,operation:(db:pg.PoolClient)=>Promise<T>):Promise<T>{const db=await this.pool.connect();try{await db.query('BEGIN');await db.query("SET LOCAL statement_timeout='8s'");await db.query("SET LOCAL lock_timeout='3s'");await db.query("SELECT set_config('app.actor_id','',true),set_config('app.tenant_id','',true),set_config('app.confidential_intake_token_hash',$1,true)",[tokenHash]);const result=await operation(db);await db.query('COMMIT');return result;}catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}}
  async withConfidentialTracking<T>(tokenHash:string,operation:(db:pg.PoolClient)=>Promise<T>):Promise<T>{const db=await this.pool.connect();try{await db.query('BEGIN');await db.query("SET LOCAL statement_timeout='8s'");await db.query("SET LOCAL lock_timeout='3s'");await db.query("SELECT set_config('app.actor_id','',true),set_config('app.tenant_id','',true),set_config('app.confidential_intake_token_hash','',true),set_config('app.confidential_tracking_token_hash',$1,true)",[tokenHash]);const result=await operation(db);await db.query('COMMIT');return result;}catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}}
  async withIdentity<T>(principal: Principal, operation: (session: Session) => Promise<T>, isolation: 'READ COMMITTED' | 'REPEATABLE READ' = 'READ COMMITTED'): Promise<T> {
    const db = await this.pool.connect();
    try {
      await db.query(`BEGIN ISOLATION LEVEL ${isolation}`);
      await db.query("SET LOCAL statement_timeout = '15s'");
      await db.query("SET LOCAL lock_timeout = '5s'");
      await db.query("SELECT set_config('app.actor_id','',true), set_config('app.tenant_id','',true)");
      const { rows } = await db.query<Actor>('SELECT * FROM identity.resolve_actor($1,$2)', [principal.issuer,principal.subject]);
      const actor = rows[0];
      if (!actor) throw new ForbiddenException('This identity has not been provisioned.');
      await db.query("SELECT set_config('app.actor_id',$1,true)", [actor.id]);
      const result = await operation({ db, actor });
      await db.query('COMMIT');
      return result;
    } catch (error) { await db.query('ROLLBACK'); throw error; }
    finally { db.release(); }
  }
  async withTenant<T>(principal: Principal, tenantId: string | undefined, operation: (session: TenantSession) => Promise<T>, isolation: 'READ COMMITTED' | 'REPEATABLE READ' = 'READ COMMITTED') {
    if (!tenantId || !isUUID(tenantId)) throw new BadRequestException('A UUID X-Tenant-Id header is required.');
    return this.withIdentity(principal, async ({ db, actor }) => {
      await db.query("SELECT set_config('app.tenant_id',$1,true)", [tenantId]);
      const { rows } = await db.query<TenantSummary>(
        'SELECT id,name,region,jurisdictions,identity.current_role(id) AS role FROM app.tenants WHERE id=$1', [tenantId]);
      if (!rows[0]) throw new ForbiddenException('This organization is not accessible.');
      return operation({ db, actor, tenant: rows[0], canWrite: ['admin','manager'].includes(rows[0].role) });
    }, isolation);
  }
}
