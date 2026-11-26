import { ConflictException,ForbiddenException,Injectable,InternalServerErrorException } from '@nestjs/common';
import type { Response } from 'express';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createHash } from 'node:crypto';
import QueryStream from 'pg-query-stream';
import { ZipFile } from 'yazl';
import { Database } from '../database.js';
import type { Principal } from '../auth.js';
import { ObjectStorage } from '../attachments/storage.js';

@Injectable()
export class ExportsService {
  constructor(private readonly database:Database,private readonly storage:ObjectStorage){}
  async tenant(principal:Principal,tenantId:string|undefined,response:Response){
    return this.database.withTenant(principal,tenantId,async session=>{
      const {rows:exportPermission}=await session.db.query<{allowed:boolean}>('SELECT identity.can_export_tenant($1) AS allowed',[session.tenant.id]);
      if(!exportPermission[0]?.allowed)throw new ForbiddenException('L’export intégral est réservé à un administrateur de l’organisation ayant accès à tous les sites.');
      await session.db.query('SET LOCAL row_security=off');
      const {rows:tableRows}=await session.db.query<{tableName:string;canRead:boolean}>(`SELECT c.table_name AS "tableName",bool_and(has_table_privilege(current_user,format('%I.%I',c.table_schema,c.table_name),'SELECT')) AS "canRead"
        FROM information_schema.columns c JOIN information_schema.tables t ON t.table_schema=c.table_schema AND t.table_name=c.table_name
        WHERE c.table_schema='app' AND c.column_name='tenant_id' AND t.table_type='BASE TABLE'
        GROUP BY c.table_name ORDER BY c.table_name`);
      if(tableRows.some(row=>!row.canRead))throw new ForbiddenException('Le rôle applicatif ne peut pas lire toutes les tables métier. L’export complet est refusé.');
      const tables=tableRows.map(row=>row.tableName);
      const {rows:tenantRow}=await session.db.query<{id:string;name:string;region:string;jurisdictions:string[];createdAt:string}>(`SELECT id,name,region,jurisdictions,created_at AS "createdAt" FROM app.tenants WHERE id=$1`,[session.tenant.id]);
      const {rows:members}=await session.db.query<{id:string;name:string;role:string;all_sites:boolean;site_ids:string[];enabled:boolean;revision:number}>('SELECT * FROM identity.export_members($1)',[session.tenant.id]);
      const {rows:columnRows}=await session.db.query<{tableName:string;columnName:string;dataType:string;udtName:string;nullable:string;defaultValue:string|null;generated:string;generationExpression:string|null;identity:string;identityGeneration:string|null;ordinal:number}>(`SELECT table_name AS "tableName",column_name AS "columnName",data_type AS "dataType",udt_name AS "udtName",is_nullable AS nullable,column_default AS "defaultValue",is_generated AS generated,generation_expression AS "generationExpression",is_identity AS identity,identity_generation AS "identityGeneration",ordinal_position AS ordinal
        FROM information_schema.columns WHERE table_schema='app' AND table_name=ANY($1::text[]) ORDER BY table_name,ordinal_position`,[tables]);
      const {rows:keyRows}=await session.db.query<{tableName:string;constraintName:string;constraintType:string;columns:string[];foreignSchema:string|null;foreignTable:string|null;foreignColumns:string[]|null;deferrable:string;initiallyDeferred:string}>(`SELECT tc.table_name AS "tableName",tc.constraint_name AS "constraintName",tc.constraint_type AS "constraintType",tc.is_deferrable AS deferrable,tc.initially_deferred AS "initiallyDeferred",
        array_agg(kcu.column_name ORDER BY kcu.ordinal_position) AS columns,ccu.table_schema AS "foreignSchema",ccu.table_name AS "foreignTable",
        array_agg(ccu.column_name ORDER BY kcu.ordinal_position) FILTER(WHERE ccu.column_name IS NOT NULL) AS "foreignColumns"
        FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON kcu.constraint_catalog=tc.constraint_catalog AND kcu.constraint_schema=tc.constraint_schema AND kcu.constraint_name=tc.constraint_name AND kcu.table_name=tc.table_name
        LEFT JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_catalog=tc.constraint_catalog AND ccu.constraint_schema=tc.constraint_schema AND ccu.constraint_name=tc.constraint_name AND ccu.table_name=tc.table_name
        WHERE tc.table_schema='app' AND tc.table_name=ANY($1::text[]) AND tc.constraint_type IN ('PRIMARY KEY','FOREIGN KEY','UNIQUE')
        GROUP BY tc.table_name,tc.constraint_name,tc.constraint_type,tc.is_deferrable,tc.initially_deferred,ccu.table_schema,ccu.table_name ORDER BY tc.table_name,tc.constraint_name`,[tables]);
      const {rows:checkRows}=await session.db.query<{tableName:string;constraintName:string;clause:string;deferrable:boolean;initiallyDeferred:boolean}>(`SELECT table_rel.relname AS "tableName",constraint_row.conname AS "constraintName",pg_get_constraintdef(constraint_row.oid,true) AS clause,constraint_row.condeferrable AS deferrable,constraint_row.condeferred AS "initiallyDeferred"
        FROM pg_catalog.pg_constraint constraint_row JOIN pg_catalog.pg_class table_rel ON table_rel.oid=constraint_row.conrelid JOIN pg_catalog.pg_namespace table_ns ON table_ns.oid=table_rel.relnamespace
        WHERE table_ns.nspname='app' AND table_rel.relname=ANY($1::text[]) AND constraint_row.contype='c' ORDER BY table_rel.relname,constraint_row.conname`,[tables]);
      const {rows:exclusionRows}=await session.db.query<{tableName:string;constraintName:string;clause:string;deferrable:boolean;initiallyDeferred:boolean}>(`SELECT table_rel.relname AS "tableName",constraint_row.conname AS "constraintName",pg_get_constraintdef(constraint_row.oid,true) AS clause,constraint_row.condeferrable AS deferrable,constraint_row.condeferred AS "initiallyDeferred"
        FROM pg_catalog.pg_constraint constraint_row JOIN pg_catalog.pg_class table_rel ON table_rel.oid=constraint_row.conrelid JOIN pg_catalog.pg_namespace table_ns ON table_ns.oid=table_rel.relnamespace
        WHERE table_ns.nspname='app' AND table_rel.relname=ANY($1::text[]) AND constraint_row.contype='x' ORDER BY table_rel.relname,constraint_row.conname`,[tables]);
      const {rows:triggerRows}=await session.db.query<{tableName:string;name:string;definition:string;enabled:string;functionSchema:string;functionName:string;functionSha256:string;functionOwner:string;securityDefiner:boolean}>(`SELECT table_rel.relname AS "tableName",trigger_row.tgname AS name,pg_get_triggerdef(trigger_row.oid,true) AS definition,trigger_row.tgenabled AS enabled,
        function_ns.nspname AS "functionSchema",function_row.proname AS "functionName",
        encode(sha256(convert_to(pg_get_functiondef(function_row.oid),'UTF8')),'hex') AS "functionSha256",
        function_owner.rolname AS "functionOwner",function_row.prosecdef AS "securityDefiner"
        FROM pg_catalog.pg_trigger trigger_row JOIN pg_catalog.pg_class table_rel ON table_rel.oid=trigger_row.tgrelid JOIN pg_catalog.pg_namespace table_ns ON table_ns.oid=table_rel.relnamespace
        JOIN pg_catalog.pg_proc function_row ON function_row.oid=trigger_row.tgfoid JOIN pg_catalog.pg_namespace function_ns ON function_ns.oid=function_row.pronamespace JOIN pg_catalog.pg_roles function_owner ON function_owner.oid=function_row.proowner
        WHERE table_ns.nspname='app' AND table_rel.relname=ANY($1::text[]) AND NOT trigger_row.tgisinternal ORDER BY table_rel.relname,trigger_row.tgname`,[tables]);
      const {rows:policyRows}=await session.db.query<{tableName:string;name:string;permissive:boolean;command:string;roles:string[];usingExpression:string|null;checkExpression:string|null}>(`SELECT table_rel.relname AS "tableName",policy_row.polname AS name,policy_row.polpermissive AS permissive,policy_row.polcmd AS command,
        ARRAY(SELECT CASE WHEN role_id=0 THEN 'PUBLIC' ELSE role_row.rolname END FROM unnest(policy_row.polroles) AS roles(role_id) LEFT JOIN pg_catalog.pg_roles role_row ON role_row.oid=roles.role_id ORDER BY 1) AS roles,
        pg_get_expr(policy_row.polqual,policy_row.polrelid,true) AS "usingExpression",pg_get_expr(policy_row.polwithcheck,policy_row.polrelid,true) AS "checkExpression"
        FROM pg_catalog.pg_policy policy_row JOIN pg_catalog.pg_class table_rel ON table_rel.oid=policy_row.polrelid JOIN pg_catalog.pg_namespace table_ns ON table_ns.oid=table_rel.relnamespace
        WHERE table_ns.nspname='app' AND table_rel.relname=ANY($1::text[]) ORDER BY table_rel.relname,policy_row.polname`,[tables]);
      const {rows:rlsRows}=await session.db.query<{tableName:string;enabled:boolean;forced:boolean}>(`SELECT table_rel.relname AS "tableName",table_rel.relrowsecurity AS enabled,table_rel.relforcerowsecurity AS forced FROM pg_catalog.pg_class table_rel JOIN pg_catalog.pg_namespace table_ns ON table_ns.oid=table_rel.relnamespace WHERE table_ns.nspname='app' AND table_rel.relname=ANY($1::text[]) ORDER BY table_rel.relname`,[tables]);
      const {rows:indexRows}=await session.db.query<{tableName:string;indexName:string;constraintName:string|null;definition:string;predicate:string|null;keyExpressions:string[];nullsNotDistinct:boolean;valid:boolean;ready:boolean}>(`SELECT table_rel.relname AS "tableName",index_rel.relname AS "indexName",constraint_row.conname AS "constraintName",pg_get_indexdef(index_row.indexrelid) AS definition,pg_get_expr(index_row.indpred,index_row.indrelid) AS predicate,
        ARRAY(SELECT pg_get_indexdef(index_row.indexrelid,key_position,true) FROM generate_series(1,index_row.indnkeyatts) AS positions(key_position) ORDER BY key_position) AS "keyExpressions",
        index_row.indnullsnotdistinct AS "nullsNotDistinct",index_row.indisvalid AS valid,index_row.indisready AS ready
        FROM pg_catalog.pg_index index_row JOIN pg_catalog.pg_class table_rel ON table_rel.oid=index_row.indrelid
        JOIN pg_catalog.pg_namespace table_ns ON table_ns.oid=table_rel.relnamespace JOIN pg_catalog.pg_class index_rel ON index_rel.oid=index_row.indexrelid
        LEFT JOIN pg_catalog.pg_constraint constraint_row ON constraint_row.conindid=index_row.indexrelid
        WHERE table_ns.nspname='app' AND table_rel.relname=ANY($1::text[]) AND index_row.indisunique
        ORDER BY table_rel.relname,index_rel.relname`,[tables]);
      const primaryKeys=new Map(tables.map(name=>[name,keyRows.find(key=>key.tableName===name&&key.constraintType==='PRIMARY KEY')?.columns||[]]));
      const tablesWithoutPrimaryKey=[...primaryKeys].filter(([,columns])=>columns.length===0).map(([name])=>name);
      if(tablesWithoutPrimaryKey.length)throw new InternalServerErrorException(`Export complet impossible; clé primaire absente pour : ${tablesWithoutPrimaryKey.join(', ')}.`);
      const dependencies=new Map(tables.map(name=>[name,new Set<string>()]));
      for(const key of keyRows)if(key.constraintType==='FOREIGN KEY'&&key.foreignSchema==='app'&&key.foreignTable&&dependencies.has(key.foreignTable))dependencies.get(key.tableName)?.add(key.foreignTable);
      const remaining=new Set(tables),tableOrder:string[]=[];
      while(remaining.size){const ready=[...remaining].filter(name=>[...(dependencies.get(name)||[])].every(parent=>!remaining.has(parent))).sort();if(!ready.length)break;for(const name of ready){remaining.delete(name);tableOrder.push(name);}}
      tableOrder.push(...[...remaining].sort());
      const definitions=tables.map(name=>({name,columns:columnRows.filter(column=>column.tableName===name).map(({columnName,dataType,udtName,nullable,defaultValue,generated,generationExpression,identity,identityGeneration,ordinal})=>({name:columnName,dataType,udtName,nullable:nullable==='YES',defaultValue,generated,generationExpression,identity:identity==='YES',identityGeneration,ordinal})),keys:keyRows.filter(key=>key.tableName===name).map(({constraintName,constraintType,columns,foreignSchema,foreignTable,foreignColumns,deferrable,initiallyDeferred})=>({name:constraintName,type:constraintType,columns,deferrable:deferrable==='YES',initiallyDeferred:initiallyDeferred==='YES',...(constraintType==='FOREIGN KEY'?{references:{schema:foreignSchema,table:foreignTable,columns:foreignColumns}}:{})})),checks:checkRows.filter(check=>check.tableName===name).map(({constraintName,clause,deferrable,initiallyDeferred})=>({name:constraintName,clause,deferrable,initiallyDeferred})),exclusions:exclusionRows.filter(item=>item.tableName===name).map(({constraintName,clause,deferrable,initiallyDeferred})=>({name:constraintName,clause,deferrable,initiallyDeferred})),indexes:indexRows.filter(index=>index.tableName===name).map(({indexName,constraintName,definition,predicate,keyExpressions,nullsNotDistinct,valid,ready})=>({name:indexName,constraintName,definition,predicate,keyExpressions,nullsNotDistinct,valid,ready})),triggers:triggerRows.filter(trigger=>trigger.tableName===name).map(({name:triggerName,definition,enabled,functionSchema,functionName,functionSha256,functionOwner,securityDefiner})=>({name:triggerName,definition,enabled,function:{schema:functionSchema,name:functionName,sha256:functionSha256,owner:functionOwner,securityDefiner}})),policies:policyRows.filter(policy=>policy.tableName===name).map(({name:policyName,permissive,command,roles,usingExpression,checkExpression})=>({name:policyName,permissive,command,roles,using:usingExpression,check:checkExpression})),rls:rlsRows.find(row=>row.tableName===name)}));
      const {rows:files}=await session.db.query<{id:string;filename:string;objectKey:string;size:number;sha256:string;mimeType:string}>(`SELECT id,filename,object_key AS "objectKey",size,sha256,mime_type AS "mimeType"
        FROM app.attachments WHERE tenant_id=$1 AND status='ready' AND object_key IS NOT NULL ORDER BY id`,[session.tenant.id]);
      const {rows:attachmentState}=await session.db.query<{pending:number;readyWithoutObject:number}>(`SELECT count(*) FILTER(WHERE status='pending')::integer AS pending,count(*) FILTER(WHERE status='ready' AND object_key IS NULL)::integer AS "readyWithoutObject" FROM app.attachments WHERE tenant_id=$1`,[session.tenant.id]);
      if((attachmentState[0]?.pending||0)>0)throw new ConflictException('Export suspendu : terminer ou annuler les envois de pièces jointes en cours.');
      if((attachmentState[0]?.readyWithoutObject||0)>0)throw new InternalServerErrorException('Export complet impossible : une pièce jointe marquée prête ne possède pas de clé de stockage.');
      const zip=new ZipFile();
      const fileIds=new Set(files.map(file=>file.id));
      const safeName=session.tenant.name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'organisation';
      response.status(200).set({ 'Content-Type':'application/zip','Content-Disposition':`attachment; filename="sentinel-${safeName}.zip"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff' });
      zip.addBuffer(Buffer.from(JSON.stringify({format:'sentinel-tenant-export',version:10,createdAt:new Date().toISOString(),tenant:tenantRow[0],sourceMembers:members.map(({id,name,role,all_sites,site_ids,enabled,revision})=>({id,name,role,allSites:all_sites,siteIds:site_ids,enabled,revision})),tables:definitions,files:files.map(({id,filename,size,sha256,mimeType})=>({id,filename,size,sha256,mimeType,path:`files/${id}/${filename}`}))},null,2)+'\n'),'manifest.json');
      for(const table of tableOrder){
        const quoted='"'+table.replaceAll('"','""')+'"';
        zip.addReadStreamLazy(`data/${table}.jsonl`,callback=>{
          const orderBy=(primaryKeys.get(table)||[]).map(column=>'"'+column.replaceAll('"','""')+'"').join(',');
          const source=session.db.query(new QueryStream(`SELECT * FROM app.${quoted} WHERE tenant_id=$1 ORDER BY ${orderBy}`,[session.tenant.id],{batchSize:250}));
          const lines=new Transform({writableObjectMode:true,transform(row:Record<string,unknown>,_encoding,done){
            if(table==='attachments'){
              const {staging_key:_staging,object_key:_object,...metadata}=row;
              const id=String(row.id);(metadata as Record<string,unknown>).archive_path=fileIds.has(id)?`files/${id}/${String(row.filename)}`:null;
              done(null,JSON.stringify(metadata)+'\n');return;
            }
            done(null,JSON.stringify(row)+'\n');
          }});
          source.on('error',error=>lines.destroy(error));
          lines.on('error',error=>source.destroy(error));
          source.pipe(lines);callback(null,lines);
        });
      }
      for(const file of files){
        const name=`files/${file.id}/${file.filename}`;
        zip.addReadStreamLazy(name,callback=>{void this.storage.readObject(file.objectKey).then(stream=>{
          const hash=createHash('sha256');let size=0;
          const verified=new Transform({transform(chunk:Buffer,_encoding,done){size+=chunk.length;hash.update(chunk);done(null,chunk);},flush(done){if(size!==file.size||hash.digest('hex')!==file.sha256){done(new Error(`La pièce jointe ${file.id} ne correspond pas à son empreinte enregistrée.`));return;}done();}});
          stream.on('error',error=>verified.destroy(error));stream.pipe(verified);callback(null,verified);
        },error=>callback(error as Error,null as never));});
      }
      const completed=pipeline(zip.outputStream as NodeJS.ReadableStream,response);
      zip.end({forceZip64Format:true,comment:''});
      await completed;
    },'REPEATABLE READ');
  }
}
