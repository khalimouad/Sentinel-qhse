import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Client} from 'pg';
import {startTestApi,tenant} from './support/api-server.mjs';

let api,db;
before(async()=>{
  if(!process.env.DATABASE_ADMIN_URL)throw new Error('Set DATABASE_ADMIN_URL to the owner of a disposable database.');
  api=await startTestApi();db=new Client({connectionString:process.env.DATABASE_ADMIN_URL});await db.connect();
});
after(async()=>{if(db)await db.end();if(api)await api.close();});

test('supplier evaluation and complaint exports refuse more than 10,000 rows',async()=>{
  const admin=await api.token(),prefix=`LIMIT-${randomUUID()}`;
  const created=await api.request('ethics',admin,{method:'POST',body:JSON.stringify({kind:'third_party',siteId:'30000000-0000-4000-8000-000000000001',ownerId:'20000000-0000-4000-8000-000000000001',title:`${prefix}-supplier`,description:'Temporary export-limit fixture',country:'CI',risk:'unassessed',partyType:'supplier'})});
  assert.equal(created.status,201);const party=await created.json();
  await db.query(`INSERT INTO app.supplier_evaluations(tenant_id,site_id,party_id,evaluated_on,quality_score,delivery_score,service_score,compliance_score,sustainability_score,evidence_reference,conclusion,recommendation,next_review_on,evaluated_by)
    SELECT $1,$2,$3,current_date,4,4,4,4,4,'temporary test evidence','Temporary export-limit fixture','approved',current_date+30,'20000000-0000-4000-8000-000000000003'::uuid FROM generate_series(1,10001)`,[tenant,'30000000-0000-4000-8000-000000000001',party.id]);
  let response=await api.request(`ethics/${party.id}/supplier-evaluations/export`,admin);assert.equal(response.status,400);assert.match((await response.json()).message,/10 000/);

  await db.query(`BEGIN`);await db.query(`SET LOCAL session_replication_role='replica'`);
  try{
    await db.query(`INSERT INTO app.reports(tenant_id,site_id,title,description,kind,severity,occurred_at,reported_by,supplier_party_id)
      SELECT $1,$2,$3||'-'||n,'Temporary export-limit fixture','complaint','low',clock_timestamp(),'20000000-0000-4000-8000-000000000001'::uuid,$4 FROM generate_series(1,10001) n`,[tenant,'30000000-0000-4000-8000-000000000001',prefix,party.id]);
    await db.query('COMMIT');
  }catch(error){await db.query('ROLLBACK');throw error;}
  response=await api.request(`reports/export?siteId=30000000-0000-4000-8000-000000000001&supplierPartyId=${party.id}&search=${prefix}`,admin);assert.equal(response.status,400);assert.match((await response.json()).message,/10 000/);
});
