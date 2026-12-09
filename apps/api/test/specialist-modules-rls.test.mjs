import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

if (!process.env.DATABASE_URL) {
  throw new Error('Set DATABASE_URL to the local restricted runtime role, migrate and seed before running RLS tests.');
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
const tenantA = '10000000-0000-4000-8000-000000000001';
const tenantB = '10000000-0000-4000-8000-000000000002';
const admin = '20000000-0000-4000-8000-000000000001';
const reader = '20000000-0000-4000-8000-000000000002';
const siteA1 = '30000000-0000-4000-8000-000000000001';
const siteA2 = '30000000-0000-4000-8000-000000000002';

async function asActor(actor, tenant, operation, commit = false) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query("SELECT set_config('app.actor_id',$1,true),set_config('app.tenant_id',$2,true)", [actor, tenant]);
    const res = await operation(db);
    await db.query(commit ? 'COMMIT' : 'ROLLBACK');
    return res;
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  } finally {
    db.release();
  }
}

test.after(async () => {
  await pool.end();
});

test('management_reviews and management_review_decisions enforce site-level RLS', async () => {
  const revSite1 = randomUUID();
  const revSite2 = randomUUID();
  const decSite1 = randomUUID();
  const decSite2 = randomUUID();

  // Admin (all sites in tenantA) inserts reviews & decisions on siteA1 and siteA2
  await asActor(
    admin,
    tenantA,
    async (db) => {
      await db.query(
        `INSERT INTO app.management_reviews (id, tenant_id, site_id, title, review_date, created_by)
         VALUES ($1,$2,$3,'Revue Site 1',current_date,$4), ($5,$2,$6,'Revue Site 2',current_date,$4)`,
        [revSite1, tenantA, siteA1, admin, revSite2, siteA2],
      );
      await db.query(
        `INSERT INTO app.management_review_decisions (id, tenant_id, review_id, title, owner_id, due_date)
         VALUES ($1,$2,$3,'Décision Site 1',$4,current_date), ($5,$2,$6,'Décision Site 2',$4,current_date)`,
        [decSite1, tenantA, revSite1, admin, decSite2, revSite2],
      );

      // Verify site-scoped reader (assigned ONLY to siteA1) sees ONLY siteA1 review & decision
      await db.query("SELECT set_config('app.actor_id',$1,true)", [reader]);
      const visibleReviews = await db.query('SELECT id, site_id FROM app.management_reviews WHERE id IN ($1,$2)', [
        revSite1,
        revSite2,
      ]);
      assert.deepEqual(
        visibleReviews.rows.map((r) => r.id),
        [revSite1],
        'Site-scoped reader must only see siteA1 review',
      );

      const visibleDecisions = await db.query(
        'SELECT id FROM app.management_review_decisions WHERE id IN ($1,$2)',
        [decSite1, decSite2],
      );
      assert.deepEqual(
        visibleDecisions.rows.map((r) => r.id),
        [decSite1],
        'Site-scoped reader must only see decisions of accessible siteA1 review',
      );
    },
  );
});

test('reader cannot insert into management_reviews or specialist tables', async () => {
  await assert.rejects(
    asActor(reader, tenantA, (db) =>
      db.query(
        `INSERT INTO app.management_reviews (id, tenant_id, site_id, title, review_date, created_by)
         VALUES ($1,$2,$3,'Unauthorized',current_date,$4)`,
        [randomUUID(), tenantA, siteA1, reader],
      ),
    ),
    { code: '42501' },
  );

  await assert.rejects(
    asActor(reader, tenantA, (db) =>
      db.query(
        `INSERT INTO app.rse_indicators (id, tenant_id, domain, label, value)
         VALUES ($1,$2,'Social','Unauthorized','10%')`,
        [randomUUID(), tenantA],
      ),
    ),
    { code: '42501' },
  );
});

test('ai_compliance_audit_log is strictly append-only (no UPDATE, no DELETE, no actor spoofing)', async () => {
  const logId = randomUUID();

  // Admin can append under their own actor_id
  await asActor(admin, tenantA, async (db) => {
    await db.query(
      `INSERT INTO app.ai_compliance_audit_log (id, tenant_id, action, actor_id, actor_name, detail)
       VALUES ($1,$2,'QA_RECORDED',$3,'Admin','Test append-only entry')`,
      [logId, tenantA, admin],
    );

    // Spoofing another actor_id must fail RLS
    await db.query('SAVEPOINT sp_spoof');
    await assert.rejects(
      db.query(
        `INSERT INTO app.ai_compliance_audit_log (id, tenant_id, action, actor_id, actor_name, detail)
         VALUES ($1,$2,'QA_RECORDED',$3,'Spoofed','Should fail')`,
        [randomUUID(), tenantA, reader],
      ),
      { code: '42501' },
    );
    await db.query('ROLLBACK TO SAVEPOINT sp_spoof');

    // UPDATE must be rejected (permission denied 42501 or trigger 23514)
    await db.query('SAVEPOINT sp_update');
    await assert.rejects(
      db.query(`UPDATE app.ai_compliance_audit_log SET detail='Tampered' WHERE id=$1`, [logId]),
      (err) => ['42501', '23514'].includes(err.code),
    );
    await db.query('ROLLBACK TO SAVEPOINT sp_update');

    // DELETE must be rejected (permission denied 42501 or trigger 23514)
    await db.query('SAVEPOINT sp_delete');
    await assert.rejects(
      db.query(`DELETE FROM app.ai_compliance_audit_log WHERE id=$1`, [logId]),
      (err) => ['42501', '23514'].includes(err.code),
    );
    await db.query('ROLLBACK TO SAVEPOINT sp_delete');
  });
});

test('cross-tenant isolation holds on specialist tables', async () => {
  await asActor(admin, tenantB, async (db) => {
    assert.equal((await db.query('SELECT * FROM app.management_reviews')).rowCount, 0);
    assert.equal((await db.query('SELECT * FROM app.ai_compliance_audit_log')).rowCount, 0);
    assert.equal((await db.query('SELECT * FROM app.rse_indicators')).rowCount, 0);
    assert.equal((await db.query('SELECT * FROM app.cosmetics_batches')).rowCount, 0);
  });
});
