import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { stat } from 'node:fs/promises';
import { lookup } from 'node:dns/promises';
import pg from 'pg';
import * as yauzl from 'yauzl';

const [archivePath,targetTenantId,...extra]=process.argv.slice(2);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
if(!archivePath||!UUID.test(targetTenantId||'')||extra.length){console.error('Usage: npm run export:plan -- <archive.zip> <target-tenant-uuid>');process.exit(2);}
if(process.env.NODE_ENV!=='development'||process.env.DEV_AUTH_ENABLED!=='true')throw new Error('Le précontrôle de restauration est limité à l’environnement de développement local.');
if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL est requis.');
const url=new URL(process.env.DATABASE_URL);
if(!['localhost','127.0.0.1','::1','[::1]','postgres'].includes(url.hostname)||decodeURIComponent(url.username)!=='sentinelle_app'||url.pathname!=='/sentinelle')throw new Error('La cible doit être la base locale sentinelle avec le rôle restreint sentinelle_app.');
if(url.hostname==='postgres'){
  const addresses=await lookup(url.hostname,{all:true});
  const privateAddress=address=>address.family===4?(/^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address.address)):address.address==='::1'||/^f[cd][0-9a-f]{2}:/i.test(address.address)||/^fe[89ab][0-9a-f]:/i.test(address.address);
  if(!addresses.length||addresses.some(address=>!privateAddress(address)))throw new Error('Le nom du service PostgreSQL ne résout pas uniquement vers un réseau local privé.');
}
const before=await stat(archivePath);
const inspected=execFileSync(process.execPath,['scripts/inspect-tenant-export.mjs',archivePath],{encoding:'utf8',maxBuffer:256*1024*1024});
const plan=JSON.parse(inspected);
if(plan.valid!==true||plan.version!==10||plan.restorePlan.triggerFunctionFingerprintsComplete!==true)throw new Error('L’archive doit réussir la validation intégrale au format 10 avec empreintes des fonctions de triggers.');
if(plan.tenant.id!==targetTenantId)throw new Error('La restauration v1 exige le même identifiant de tenant; le clonage vers un autre tenant n’est pas pris en charge.');
const after=await stat(archivePath);if(before.size!==after.size||before.mtimeMs!==after.mtimeMs||before.ino!==after.ino)throw new Error('L’archive a changé pendant son inspection.');
const quote=value=>'"'+value.replaceAll('"','""')+'"';
const stable=value=>JSON.stringify(value);
const client=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:4000,application_name:'sentinelle-restore-readonly-plan'});
const conflicts=[];let conflictCount=0,alreadyPresentCount=0;
const probeExpression=index=>index.predicate!==null||index.keyExpressions.some(column=>!/^[a-z_][a-z0-9_]*$/i.test(column));
const omittedStorageKey=index=>/\bobject_key\b/i.test([index.definition,index.predicate,...index.keyExpressions].filter(Boolean).join(' '));
const probeIndexesByTable=new Map(plan.schema.map(table=>[table.name,table.indexes.filter(index=>index.valid&&index.ready&&probeExpression(index)&&!omittedStorageKey(index))]).filter(([,indexes])=>indexes.length));
const probeTables=plan.schema.filter(table=>probeIndexesByTable.has(table.name));
const probeTableName=table=>`sentinel_restore_probe_${table}`;
function restoreProbeRow(table,row){
  if(table!=='attachments')return row;
  return {...row,staging_key:`staging/${row.tenant_id}/${row.id}`,object_key:row.status==='ready'?`tenants/${row.tenant_id}/objects/${row.id}/00000000-0000-4000-8000-000000000000`:null};
}
async function prepareIndexProbes(){
  for(const table of probeTables){
    const name=probeTableName(table.name);
    await client.query(`CREATE TEMP TABLE ${quote(name)} (LIKE app.${quote(table.name)} INCLUDING INDEXES)`);
  }
}
try{
  await client.connect();await prepareIndexProbes();await client.query('BEGIN READ ONLY');await client.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
  await client.query("SET LOCAL statement_timeout='15s'");await client.query("SET LOCAL lock_timeout='3s'");await client.query('SET LOCAL row_security=off');
  const {rows:roleRows}=await client.query(`SELECT current_user AS name,r.rolsuper,r.rolbypassrls FROM pg_roles r WHERE r.rolname=current_user`);
  if(roleRows[0]?.name!=='sentinelle_app'||roleRows[0].rolsuper||roleRows[0].rolbypassrls)throw new Error('La cible n’utilise pas le rôle applicatif restreint.');
  const actor=await client.query("SELECT id FROM identity.resolve_actor('urn:sentinelle:development','jean-dupont')");
  if(!actor.rows[0])throw new Error('L’identité locale de développement n’est pas provisionnée dans cette cible.');
  await client.query("SELECT set_config('app.actor_id',$1,true)",[actor.rows[0].id]);await client.query("SELECT set_config('app.tenant_id',$1,true)",[targetTenantId]);
  const permission=await client.query('SELECT identity.can_export_tenant($1) AS allowed',[targetTenantId]);
  if(!permission.rows[0]?.allowed)throw new Error('Le tenant cible est absent, la migration 069 manque, ou l’identité locale n’est pas administratrice globale.');
  const tenant=await client.query('SELECT id,name,region,jurisdictions,created_at AS "createdAt" FROM app.tenants WHERE id=$1',[targetTenantId]);
  if(!tenant.rows[0])throw new Error('Tenant cible inaccessible sous RLS.');
  const tenantMismatches=[];for(const field of ['name','region','jurisdictions','createdAt'])if(stable(plan.tenant[field])!==stable(tenant.rows[0][field]))tenantMismatches.push(field);
  const targetMembers=await client.query('SELECT id,name,role,all_sites AS "allSites",site_ids AS "siteIds",enabled,revision FROM identity.export_members($1)',[targetTenantId]);
  const targetMemberById=new Map(targetMembers.rows.map(member=>[member.id,member]));
  const missingMembers=plan.restorePlan.memberMappings.filter(member=>!targetMemberById.has(member.sourceId)).map(member=>({sourceId:member.sourceId,name:member.name}));
  const sortedIds=ids=>[...ids].sort();
  const memberMismatches=plan.restorePlan.memberMappings.flatMap(member=>{const target=targetMemberById.get(member.sourceId);if(!target)return[];const differences=[];if(member.name!==target.name)differences.push('name');if(member.role!==target.role)differences.push('role');if(member.allSites!==target.allSites)differences.push('allSites');if(stable(sortedIds(member.siteIds))!==stable(sortedIds(target.siteIds||[])))differences.push('siteIds');if(member.enabled!==target.enabled)differences.push('enabled');if(member.revision!==target.revision)differences.push('revision');return differences.length?[{sourceId:member.sourceId,name:member.name,differences}]:[];});
  const memberMismatchIds=new Set(memberMismatches.map(member=>member.sourceId));
  const identityReferenceMappings=plan.restorePlan.identityReferenceMappings.map(reference=>{const target=targetMemberById.get(reference.sourceId);return {...reference,targetId:target?.id||null,targetName:target?.name||null,targetRole:target?.role||null,status:!target?'missing':memberMismatchIds.has(reference.sourceId)?'mismatch':'matched'};});
  const identityReferenceBlockers=identityReferenceMappings.filter(reference=>reference.status!=='matched');
  const targetSites=await client.query('SELECT id,name,country_code AS "countryCode" FROM app.sites WHERE tenant_id=$1 ORDER BY id',[targetTenantId]);
  const targetSiteById=new Map(targetSites.rows.map(site=>[site.id,site]));
  const missingSites=plan.restorePlan.siteMappings.filter(site=>!targetSiteById.has(site.id));
  const siteMismatches=plan.restorePlan.siteMappings.flatMap(site=>{const target=targetSiteById.get(site.id);if(!target)return[];const differences=[];if(site.name!==target.name)differences.push('name');if(site.countryCode!==target.countryCode)differences.push('countryCode');return differences.length?[{id:site.id,source:{name:site.name,countryCode:site.countryCode},target:{name:target.name,countryCode:target.countryCode},differences}]:[];});
  const siteMismatchIds=new Set(siteMismatches.map(site=>site.id));
  const siteReferenceMappings=plan.restorePlan.siteReferenceMappings.map(reference=>{const target=targetSiteById.get(reference.sourceId);return {...reference,targetId:target?.id||null,targetName:target?.name||null,targetCountryCode:target?.countryCode||null,status:!target?'missing':siteMismatchIds.has(reference.sourceId)?'mismatch':'matched'};});
  const siteReferenceBlockers=siteReferenceMappings.filter(reference=>reference.status!=='matched');
  const siteMappings=plan.restorePlan.siteMappings.map(site=>{const target=targetSiteById.get(site.id);return {sourceId:site.id,targetId:target?.id||null,name:site.name,countryCode:site.countryCode,targetName:target?.name||null,targetCountryCode:target?.countryCode||null,status:!target?'missing':siteMismatchIds.has(site.id)?'mismatch':'matched'};});

  const tableNames=plan.schema.map(table=>table.name);
  const {rows:columnRows}=await client.query(`SELECT table_name AS "tableName",column_name AS "columnName",data_type AS "dataType",udt_name AS "udtName",is_nullable AS nullable,column_default AS "defaultValue",is_generated AS generated,generation_expression AS "generationExpression",is_identity AS identity,identity_generation AS "identityGeneration",ordinal_position AS ordinal FROM information_schema.columns WHERE table_schema='app' AND table_name=ANY($1::text[]) ORDER BY table_name,ordinal_position`,[tableNames]);
  const {rows:keyRows}=await client.query(`SELECT tc.table_name AS "tableName",tc.constraint_name AS "constraintName",tc.constraint_type AS "constraintType",tc.is_deferrable AS deferrable,tc.initially_deferred AS "initiallyDeferred",array_agg(kcu.column_name ORDER BY kcu.ordinal_position) AS columns,ccu.table_schema AS "foreignSchema",ccu.table_name AS "foreignTable",array_agg(ccu.column_name ORDER BY kcu.ordinal_position) FILTER(WHERE ccu.column_name IS NOT NULL) AS "foreignColumns"
    FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON kcu.constraint_catalog=tc.constraint_catalog AND kcu.constraint_schema=tc.constraint_schema AND kcu.constraint_name=tc.constraint_name AND kcu.table_name=tc.table_name
    LEFT JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_catalog=tc.constraint_catalog AND ccu.constraint_schema=tc.constraint_schema AND ccu.constraint_name=tc.constraint_name AND ccu.table_name=tc.table_name
    WHERE tc.table_schema='app' AND tc.table_name=ANY($1::text[]) AND tc.constraint_type IN ('PRIMARY KEY','FOREIGN KEY','UNIQUE') GROUP BY tc.table_name,tc.constraint_name,tc.constraint_type,tc.is_deferrable,tc.initially_deferred,ccu.table_schema,ccu.table_name ORDER BY tc.table_name,tc.constraint_name`,[tableNames]);
  const {rows:checkRows}=await client.query(`SELECT table_rel.relname AS "tableName",constraint_row.conname AS "constraintName",pg_get_constraintdef(constraint_row.oid,true) AS clause,constraint_row.condeferrable AS deferrable,constraint_row.condeferred AS "initiallyDeferred" FROM pg_catalog.pg_constraint constraint_row JOIN pg_catalog.pg_class table_rel ON table_rel.oid=constraint_row.conrelid JOIN pg_catalog.pg_namespace table_ns ON table_ns.oid=table_rel.relnamespace WHERE table_ns.nspname='app' AND table_rel.relname=ANY($1::text[]) AND constraint_row.contype='c' ORDER BY table_rel.relname,constraint_row.conname`,[tableNames]);
  const {rows:exclusionRows}=await client.query(`SELECT table_rel.relname AS "tableName",constraint_row.conname AS "constraintName",pg_get_constraintdef(constraint_row.oid,true) AS clause,constraint_row.condeferrable AS deferrable,constraint_row.condeferred AS "initiallyDeferred" FROM pg_catalog.pg_constraint constraint_row JOIN pg_catalog.pg_class table_rel ON table_rel.oid=constraint_row.conrelid JOIN pg_catalog.pg_namespace table_ns ON table_ns.oid=table_rel.relnamespace WHERE table_ns.nspname='app' AND table_rel.relname=ANY($1::text[]) AND constraint_row.contype='x' ORDER BY table_rel.relname,constraint_row.conname`,[tableNames]);
  const {rows:triggerRows}=await client.query(`SELECT table_rel.relname AS "tableName",trigger_row.tgname AS name,pg_get_triggerdef(trigger_row.oid,true) AS definition,trigger_row.tgenabled AS enabled,
    function_ns.nspname AS "functionSchema",function_row.proname AS "functionName",encode(sha256(convert_to(pg_get_functiondef(function_row.oid),'UTF8')),'hex') AS "functionSha256",
    function_owner.rolname AS "functionOwner",function_row.prosecdef AS "securityDefiner"
    FROM pg_catalog.pg_trigger trigger_row JOIN pg_catalog.pg_class table_rel ON table_rel.oid=trigger_row.tgrelid JOIN pg_catalog.pg_namespace table_ns ON table_ns.oid=table_rel.relnamespace
    JOIN pg_catalog.pg_proc function_row ON function_row.oid=trigger_row.tgfoid JOIN pg_catalog.pg_namespace function_ns ON function_ns.oid=function_row.pronamespace JOIN pg_catalog.pg_roles function_owner ON function_owner.oid=function_row.proowner
    WHERE table_ns.nspname='app' AND table_rel.relname=ANY($1::text[]) AND NOT trigger_row.tgisinternal ORDER BY table_rel.relname,trigger_row.tgname`,[tableNames]);
  const {rows:policyRows}=await client.query(`SELECT table_rel.relname AS "tableName",policy_row.polname AS name,policy_row.polpermissive AS permissive,policy_row.polcmd AS command,ARRAY(SELECT CASE WHEN role_id=0 THEN 'PUBLIC' ELSE role_row.rolname END FROM unnest(policy_row.polroles) AS roles(role_id) LEFT JOIN pg_catalog.pg_roles role_row ON role_row.oid=roles.role_id ORDER BY 1) AS roles,pg_get_expr(policy_row.polqual,policy_row.polrelid,true) AS "usingExpression",pg_get_expr(policy_row.polwithcheck,policy_row.polrelid,true) AS "checkExpression" FROM pg_catalog.pg_policy policy_row JOIN pg_catalog.pg_class table_rel ON table_rel.oid=policy_row.polrelid JOIN pg_catalog.pg_namespace table_ns ON table_ns.oid=table_rel.relnamespace WHERE table_ns.nspname='app' AND table_rel.relname=ANY($1::text[]) ORDER BY table_rel.relname,policy_row.polname`,[tableNames]);
  const {rows:rlsRows}=await client.query(`SELECT table_rel.relname AS "tableName",table_rel.relrowsecurity AS enabled,table_rel.relforcerowsecurity AS forced FROM pg_catalog.pg_class table_rel JOIN pg_catalog.pg_namespace table_ns ON table_ns.oid=table_rel.relnamespace WHERE table_ns.nspname='app' AND table_rel.relname=ANY($1::text[]) ORDER BY table_rel.relname`,[tableNames]);
  const {rows:indexRows}=await client.query(`SELECT table_rel.relname AS "tableName",index_rel.relname AS "indexName",constraint_row.conname AS "constraintName",pg_get_indexdef(index_row.indexrelid) AS definition,pg_get_expr(index_row.indpred,index_row.indrelid) AS predicate,ARRAY(SELECT pg_get_indexdef(index_row.indexrelid,key_position,true) FROM generate_series(1,index_row.indnkeyatts) AS positions(key_position) ORDER BY key_position) AS "keyExpressions",index_row.indnullsnotdistinct AS "nullsNotDistinct",index_row.indisvalid AS valid,index_row.indisready AS ready FROM pg_catalog.pg_index index_row JOIN pg_catalog.pg_class table_rel ON table_rel.oid=index_row.indrelid JOIN pg_catalog.pg_namespace table_ns ON table_ns.oid=table_rel.relnamespace JOIN pg_catalog.pg_class index_rel ON index_rel.oid=index_row.indexrelid LEFT JOIN pg_catalog.pg_constraint constraint_row ON constraint_row.conindid=index_row.indexrelid WHERE table_ns.nspname='app' AND table_rel.relname=ANY($1::text[]) AND index_row.indisunique AND NOT index_row.indisprimary ORDER BY table_rel.relname,index_rel.relname`,[tableNames]);
  const schemaMismatches=[];
  for(const source of plan.schema){
    const targetColumns=columnRows.filter(column=>column.tableName===source.name).map(({columnName,dataType,udtName,nullable,defaultValue,generated,generationExpression,identity,identityGeneration,ordinal})=>({name:columnName,dataType,udtName,nullable:nullable==='YES',defaultValue,generated,generationExpression,identity:identity==='YES',identityGeneration,ordinal}));
    const targetKeys=keyRows.filter(key=>key.tableName===source.name).map(({constraintName,constraintType,columns,foreignSchema,foreignTable,foreignColumns,deferrable,initiallyDeferred})=>({name:constraintName,type:constraintType,columns,deferrable,initiallyDeferred,...(constraintType==='FOREIGN KEY'?{references:{schema:foreignSchema,table:foreignTable,columns:foreignColumns}}:{})}));
    const targetChecks=checkRows.filter(check=>check.tableName===source.name).map(({constraintName,clause,deferrable,initiallyDeferred})=>({name:constraintName,clause,deferrable,initiallyDeferred}));
    const targetExclusions=exclusionRows.filter(item=>item.tableName===source.name).map(({constraintName,clause,deferrable,initiallyDeferred})=>({name:constraintName,clause,deferrable,initiallyDeferred}));
    const targetIndexes=indexRows.filter(index=>index.tableName===source.name).map(({indexName,constraintName,definition,predicate,keyExpressions,nullsNotDistinct,valid,ready})=>({name:indexName,constraintName,definition,predicate,keyExpressions,nullsNotDistinct,valid,ready}));
    const targetTriggers=triggerRows.filter(item=>item.tableName===source.name).map(({name,definition,enabled,functionSchema,functionName,functionSha256,functionOwner,securityDefiner})=>({name,definition,enabled,function:{schema:functionSchema,name:functionName,sha256:functionSha256,owner:functionOwner,securityDefiner}}));
    const targetPolicies=policyRows.filter(item=>item.tableName===source.name).map(({name,permissive,command,roles,usingExpression,checkExpression})=>({name,permissive,command,roles,using:usingExpression,check:checkExpression}));
    const targetRls=rlsRows.find(item=>item.tableName===source.name);
    if(stable(source.columns)!==stable(targetColumns)||stable(source.keys)!==stable(targetKeys)||stable(source.checks)!==stable(targetChecks)||stable(source.exclusions)!==stable(targetExclusions)||stable(source.indexes)!==stable(targetIndexes)||stable(source.triggers)!==stable(targetTriggers)||stable(source.policies)!==stable(targetPolicies)||stable(source.rls)!==stable(targetRls))schemaMismatches.push(source.name);
  }
  const unverifiedUniqueIndexes=plan.schema.flatMap(table=>table.indexes.filter(index=>!index.valid||!index.ready||omittedStorageKey(index)).map(({name,predicate,keyExpressions,nullsNotDistinct,valid,ready})=>({table:table.name,name,predicate,keyExpressions,nullsNotDistinct,valid,ready})));
  const mismatchedSet=new Set(schemaMismatches);
  const foreignKeyMappings=new Map();
  for(const table of plan.schema)for(const key of table.keys){if(key.type!=='FOREIGN KEY'||key.references?.schema!=='app'||!plan.schema.some(parent=>parent.name===key.references.table))continue;const mapKey=`${table.name}:${key.name}`;foreignKeyMappings.set(mapKey,{table:table.name,name:key.name,columns:key.columns,referencedTable:key.references.table,referencedColumns:key.references.columns,total:0,targetPresent:0,schemaMismatch:mismatchedSet.has(table.name)||mismatchedSet.has(key.references.table)});}
  for(const table of probeTables){
    if(mismatchedSet.has(table.name))continue;
    const writableColumns=table.columns.filter(column=>column.generated!=='ALWAYS').map(column=>column.name);
    const columns=writableColumns.map(quote).join(',');
    const systemValue=table.columns.some(column=>column.identity==='YES'&&column.identityGeneration==='ALWAYS')?' OVERRIDING SYSTEM VALUE':'';
    await client.query(`INSERT INTO pg_temp.${quote(probeTableName(table.name))} (${columns})${systemValue} SELECT ${columns} FROM app.${quote(table.name)} source_row WHERE source_row.tenant_id=$1`,[targetTenantId]);
  }
  const zip=await new Promise((resolve,reject)=>yauzl.open(archivePath,{lazyEntries:true,autoClose:false,decodeStrings:true,validateEntrySizes:true,strictFileNames:true},(error,file)=>error?reject(error):resolve(file)));
  function nextEntry(){return new Promise((resolve,reject)=>{const onEntry=entry=>{cleanup();resolve(entry);},onEnd=()=>{cleanup();resolve(null);},onError=error=>{cleanup();reject(error);},cleanup=()=>{zip.off('entry',onEntry);zip.off('end',onEnd);zip.off('error',onError);};zip.once('entry',onEntry);zip.once('end',onEnd);zip.once('error',onError);zip.readEntry();});}
  function readStream(entry){return new Promise((resolve,reject)=>zip.openReadStream(entry,(error,stream)=>error?reject(error):resolve(stream)));}
  async function checkBatch(table,columns,keys,uniqueConstraints,foreignKeys){
    if(!keys.length)return;
    const columnsForTable=new Set(plan.schema.find(item=>item.name===table)?.columns.map(column=>column.name)||[]);
    const source=quote('app')+'.'+quote(table),typed=`NULL::${source}`;
    const predicate=columns.map(column=>`t.${quote(column)}=(jsonb_populate_record(${typed},source.doc)).${quote(column)}`).join(' AND ');
    const ignored=table==='attachments'?` - 'staging_key' - 'object_key' - 'archive_path'`:'';
    const uniqueChecks=uniqueConstraints.map((constraint,index)=>{
      if(!constraint.columns.length||constraint.columns.some(column=>!columnsForTable.has(column)))return null;
      const operator=constraint.nullsNotDistinct?' IS NOT DISTINCT FROM ':'=';
      const valuesMatch=constraint.columns.map(column=>`uq${index}.${quote(column)}${operator}(jsonb_populate_record(${typed},source.doc)).${quote(column)}`).join(' AND ');
      const samePrimaryKey=columns.map(column=>`uq${index}.${quote(column)}=(jsonb_populate_record(${typed},source.doc)).${quote(column)}`).join(' AND ');
      return `EXISTS(SELECT 1 FROM ${source} uq${index} WHERE uq${index}.tenant_id=$1 AND ${valuesMatch} AND NOT (${samePrimaryKey})) AS ${quote(`unique_${index}`)}`;
    }).filter(Boolean);
    const sql=`WITH source AS (SELECT ordinality::integer AS ord,value AS doc FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY)
      SELECT source.ord,target.row_json IS NOT NULL AS "foundRow",
        (target.row_json${ignored}) IS NOT DISTINCT FROM (to_jsonb(jsonb_populate_record(${typed},source.doc))${ignored}) AS identical${uniqueChecks.length?`,${uniqueChecks.join(',')}`:''}
      FROM source LEFT JOIN LATERAL (SELECT to_jsonb(t) AS row_json FROM ${source} t WHERE t.tenant_id=$1 AND ${predicate}) target ON true ORDER BY source.ord`;
    const found=await client.query(sql,[targetTenantId,JSON.stringify(keys)]);
    const probeCandidates=[];
    for(let i=0;i<found.rows.length;i++){
      const result=found.rows[i],sourceRow=keys[Number(result.ord)-1];if(result.foundRow&&result.identical){alreadyPresentCount++;continue;}
      if(result.foundRow){conflictCount++;if(conflicts.length<100)conflicts.push({table,key:Object.fromEntries(columns.map(column=>[column,sourceRow?.[column]])),type:'primary_key'});continue;}
      let simpleConflict=false;
      for(let index=0;index<uniqueConstraints.length;index++)if(result[`unique_${index}`]){simpleConflict=true;conflictCount++;if(conflicts.length<100)conflicts.push({table,constraint:uniqueConstraints[index].name,type:'unique_key'});}
      if(!simpleConflict&&probeIndexesByTable.has(table))probeCandidates.push(restoreProbeRow(table,sourceRow));
    }
    for(const foreignKey of foreignKeys){
      const mapping=foreignKeyMappings.get(`${table}:${foreignKey.name}`);if(!mapping)continue;
      const tuples=keys.map(row=>foreignKey.columns.map(column=>row[column])).filter(values=>values.every(value=>value!==null&&value!==undefined));
      mapping.total+=tuples.length;if(!tuples.length||mapping.schemaMismatch)continue;
      const parent=`app.${quote(foreignKey.references.table)}`;
      const documents=tuples.map(values=>Object.fromEntries(foreignKey.references.columns.map((column,index)=>[column,values[index]])));
      const matches=foreignKey.references.columns.map(column=>`target.${quote(column)}=fk_refs.${quote(column)}`).join(' AND ');
      const result=await client.query(`WITH fk_refs AS (SELECT * FROM jsonb_populate_recordset(NULL::${parent},$2::jsonb))
        SELECT count(*)::integer AS total,count(*) FILTER(WHERE EXISTS(SELECT 1 FROM ${parent} target WHERE target.tenant_id=$1 AND ${matches}))::integer AS present FROM fk_refs`,[targetTenantId,JSON.stringify(documents)]);
      mapping.targetPresent+=result.rows[0].present;
    }
    if(probeCandidates.length){
      const probe=`pg_temp.${quote(probeTableName(table))}`;
      const definition=plan.schema.find(item=>item.name===table);
      const writableColumns=definition.columns.filter(column=>column.generated!=='ALWAYS').map(column=>column.name);
      const insertColumns=writableColumns.map(quote).join(',');
      const selectColumns=writableColumns.map(column=>`probe_row.${quote(column)}`).join(',');
      const systemValue=definition.columns.some(column=>column.identity==='YES'&&column.identityGeneration==='ALWAYS')?' OVERRIDING SYSTEM VALUE':'';
      const staged=await client.query(`INSERT INTO ${probe} (${insertColumns})${systemValue} SELECT ${selectColumns} FROM jsonb_populate_recordset(NULL::app.${quote(table)},$1::jsonb) AS probe_row ON CONFLICT DO NOTHING RETURNING 1`,[JSON.stringify(probeCandidates)]);
      const rejected=probeCandidates.length-staged.rowCount;
      if(rejected){conflictCount+=rejected;if(conflicts.length<100)conflicts.push({table,type:'unique_index_conflict',count:rejected,indexes:probeIndexesByTable.get(table).map(index=>index.name)});}
    }
  }
  try{
    for(let entry=await nextEntry();entry;entry=await nextEntry()){
      const match=entry.fileName.match(/^data\/([a-z][a-z0-9_]*)\.jsonl$/);if(!match||mismatchedSet.has(match[1]))continue;
      const table=match[1],definition=plan.schema.find(item=>item.name===table),pk=definition?.keys.find(key=>key.type==='PRIMARY KEY')?.columns,uniqueConstraints=[...(definition?.keys.filter(key=>key.type==='UNIQUE').map(key=>({name:key.name,columns:key.columns,nullsNotDistinct:definition.indexes.find(index=>index.constraintName===key.name)?.nullsNotDistinct||false}))||[]),...(definition?.indexes.filter(index=>!index.constraintName&&!index.predicate&&index.keyExpressions.every(column=>/^[a-z_][a-z0-9_]*$/i.test(column))).map(index=>({name:index.name,columns:index.keyExpressions,nullsNotDistinct:index.nullsNotDistinct}))||[])],foreignKeys=definition?.keys.filter(key=>key.type==='FOREIGN KEY'&&key.references?.schema==='app'&&plan.schema.some(parent=>parent.name===key.references.table))||[];
      if(!pk?.length){schemaMismatches.push(table);continue;}
      const stream=await readStream(entry),lines=createInterface({input:stream,crlfDelay:Infinity});let batch=[],batchBytes=0;
      for await(const line of lines){if(!line)continue;const row=restoreProbeRow(table,JSON.parse(line));batch.push(row);batchBytes+=Buffer.byteLength(line);if(batch.length>=200||batchBytes>=1024*1024){await checkBatch(table,pk,batch,uniqueConstraints,foreignKeys);batch=[];batchBytes=0;}}
      if(batch.length)await checkBatch(table,pk,batch,uniqueConstraints,foreignKeys);
    }
  }finally{zip.close();}
  const preflightPassed=plan.restorePlan.triggerFunctionFingerprintsComplete===true&&schemaMismatches.length===0&&tenantMismatches.length===0&&missingMembers.length===0&&memberMismatches.length===0&&identityReferenceBlockers.length===0&&siteReferenceBlockers.length===0&&missingSites.length===0&&siteMismatches.length===0&&conflictCount===0&&unverifiedUniqueIndexes.length===0&&plan.restorePlan.nonDeferrableDependencyConstraints.length===0;
  const foreignKeyMappingResults=[...foreignKeyMappings.values()].map(mapping=>({...mapping,plannedFromArchive:mapping.total-mapping.targetPresent,status:mapping.schemaMismatch?'schema_mismatch':mapping.targetPresent===mapping.total?'target_present':'planned_from_archive'}));
  const restorePlan={...plan.restorePlan,memberMappings:plan.restorePlan.memberMappings.map(member=>{const target=targetMemberById.get(member.sourceId);return {sourceId:member.sourceId,targetId:target?.id||null,name:member.name,targetName:target?.name||null,role:member.role,targetRole:target?.role||null,allSites:member.allSites,targetAllSites:target?.allSites??null,siteIds:member.siteIds,targetSiteIds:target?.siteIds||null,enabled:member.enabled,targetEnabled:target?.enabled??null,revision:member.revision,targetRevision:target?.revision??null,status:!target?'missing':memberMismatchIds.has(member.sourceId)?'mismatch':'matched'};}),identityReferenceMappings,siteMappings,siteReferenceMappings,foreignKeyMappings:foreignKeyMappingResults};
  const triggerReplayBlockers=restorePlan.triggerInventory.map(trigger=>({...trigger,reason:'Le rejeu fidèle de cet effet de trigger n’est pas implémenté.'}));
  const restoreBlockers=['Restauration en base non implémentée.',...(triggerReplayBlockers.length?[`${triggerReplayBlockers.length} trigger(s) actif(s) doivent avoir une stratégie de rejeu vérifiée; voir triggerReplayBlockers.`]:[]),...(restorePlan.deferConstraintsRequired?['Le chargement exige SET CONSTRAINTS ALL DEFERRED pour le cycle de clés étrangères constaté.']:[]),...(unverifiedUniqueIndexes.length?['Des index uniques invalides/non prêts ou dépendant de object_key ne peuvent pas être vérifiés fidèlement.']:[])];
  const report={readOnly:true,target:{id:targetTenantId,name:tenant.rows[0].name},tenantMismatches,schemaCoverage:['columns','primary_keys','foreign_keys','unique_constraints','check_constraints','exclusion_constraints','unique_index_definitions','trigger_definitions_and_function_fingerprints','row_level_security_policies'],schemaMismatches:[...new Set(schemaMismatches)],unverifiedUniqueIndexes,triggerReplayBlockers,foreignKeyMappings:foreignKeyMappingResults,missingMembers,memberMismatches,identityReferenceBlockers,siteReferenceBlockers,missingSites,siteMismatches,alreadyPresentCount,conflictCount,conflictSamples:conflicts,restorePlan,preflightPassed,restoreReady:false,restoreBlockers};
  console.log(JSON.stringify(report,null,2));
  await client.query('ROLLBACK');
}catch(error){try{await client.query('ROLLBACK');}catch{}throw error;}finally{await client.end();}
