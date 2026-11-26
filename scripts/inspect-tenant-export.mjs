import { createHash } from 'node:crypto';
import { stat } from 'node:fs/promises';
import * as yauzl from 'yauzl';
import { validateFileMetadata } from '../apps/api/src/attachments/rules.mjs';

const archivePath=process.argv[2];
if(!archivePath||process.argv.length!==3){console.error('Usage: node scripts/inspect-tenant-export.mjs <tenant-export.zip>');process.exit(2);}
const MAX_ARCHIVE_BYTES=50*1024*1024*1024;
const MAX_ENTRY_BYTES=5*1024*1024*1024;
const MAX_FILE_BYTES=10*1024*1024;
const MAX_MANIFEST_BYTES=16*1024*1024;
const MAX_JSON_LINE_BYTES=16*1024*1024;
const MAX_ENTRIES=500_000;
const MAX_REFERENCE_TUPLES=1_000_000;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const info=await stat(archivePath);
if(!info.isFile()||info.size===0||info.size>MAX_ARCHIVE_BYTES)throw new Error('Archive absente, vide ou supérieure à la limite de 50 Gio.');
const zip=await new Promise((resolve,reject)=>yauzl.open(archivePath,{lazyEntries:true,autoClose:false,decodeStrings:true,validateEntrySizes:true,strictFileNames:true},(error,file)=>error?reject(error):resolve(file)));
const names=new Set(),tableCounts=new Map(),tableTenantIds=new Map(),tablesMissingTenantIds=new Set(),fileDigests=new Map(),attachmentPaths=new Map(),identityReferences=new Map(),identityReferenceColumns=new Map(),siteReferences=new Map(),siteReferenceColumns=new Map(),sourceSites=[],sourceKeys=new Map(),sourceForeignKeys=[],sourceForeignKeysByTable=new Map(),sourceColumns=new Map();
let manifestBuffer=null,manifest=null,entryCount=0,totalUncompressed=0,referenceTuples=0;

function nextEntry(){return new Promise((resolve,reject)=>{
  const onEntry=entry=>{cleanup();resolve(entry);};const onEnd=()=>{cleanup();resolve(null);};const onError=error=>{cleanup();reject(error);};
  const cleanup=()=>{zip.off('entry',onEntry);zip.off('end',onEnd);zip.off('error',onError);};
  zip.once('entry',onEntry);zip.once('end',onEnd);zip.once('error',onError);zip.readEntry();
});}
function openEntry(entry){return new Promise((resolve,reject)=>zip.openReadStream(entry,(error,stream)=>error?reject(error):resolve(stream)));}
function validateName(name){
  if(typeof name!=='string'||name.length===0||name.startsWith('/')||name.includes('\\')||name.split('/').some(part=>part==='..'||part==='.'||part===''))throw new Error(`Chemin ZIP interdit: ${String(name).slice(0,160)}`);
  const fileMatch=name.match(/^files\/[0-9a-f-]{36}\/([^/]{1,180})$/u);
  if(name!=='manifest.json'&&!/^data\/[a-z][a-z0-9_]*\.jsonl$/.test(name)&&(!fileMatch||/[\x00-\x1f\x7f]/.test(fileMatch[1])))throw new Error(`Entrée inattendue dans l’archive: ${name.slice(0,160)}`);
}
async function consume(entry){
  const name=entry.fileName;validateName(name);
  if(names.has(name))throw new Error(`Entrée ZIP en double: ${name}`);names.add(name);
  if(name!=='manifest.json'&&!manifest)throw new Error('manifest.json doit précéder les données dans l’archive.');
  if(entry.isEncrypted())throw new Error(`Entrée chiffrée non prise en charge: ${name}`);
  if(entry.compressionMethod!==0&&entry.compressionMethod!==8)throw new Error(`Compression non prise en charge: ${name}`);
  const mode=(entry.externalFileAttributes>>>16)&0xffff;const fileType=mode&0o170000;
  if(fileType!==0&&fileType!==0o100000)throw new Error(`Entrée non régulière interdite: ${name}`);
  const perEntryLimit=name==='manifest.json'?MAX_MANIFEST_BYTES:name.startsWith('files/')?MAX_FILE_BYTES:MAX_ENTRY_BYTES;
  if(entry.uncompressedSize>perEntryLimit)throw new Error(`Entrée supérieure à la limite autorisée: ${name}`);
  totalUncompressed+=entry.uncompressedSize;if(totalUncompressed>MAX_ARCHIVE_BYTES)throw new Error('Contenu décompressé supérieur à 50 Gio.');

  const stream=await openEntry(entry);let bytes=0,text='',hash=createHash('sha256');const decoder=name.startsWith('files/')?null:new TextDecoder('utf-8',{fatal:true});
  const tableMatch=name.match(/^data\/([a-z][a-z0-9_]*)\.jsonl$/);const isManifest=name==='manifest.json';
  const consumeLine=line=>{
    if(!line)return;
    if(Buffer.byteLength(line)>MAX_JSON_LINE_BYTES)throw new Error(`Enregistrement JSON supérieur à 16 Mio dans ${name}.`);
    if(isManifest){throw new Error('Le manifeste doit être un document JSON unique.');}
    let row;try{row=JSON.parse(line);}catch{throw new Error(`Ligne JSON invalide dans ${name}, ligne ${(tableCounts.get(tableMatch[1])||0)+1}.`);}
    if(!row||Array.isArray(row)||typeof row!=='object')throw new Error(`Enregistrement JSON invalide dans ${name}.`);
    const table=tableMatch[1],expectedColumns=sourceColumns.get(table);
    if(!expectedColumns)throw new Error(`Table absente du manifeste ou sans colonnes déclarées: ${table}.`);
    const actualColumns=Object.keys(row).sort();
    if(actualColumns.length!==expectedColumns.length||actualColumns.some((column,index)=>column!==expectedColumns[index]))throw new Error(`Les colonnes de la ligne ${(tableCounts.get(table)||0)+1} dans ${table} ne correspondent pas au manifeste.`);
    tableCounts.set(table,(tableCounts.get(table)||0)+1);
    if(row.tenant_id===undefined)tablesMissingTenantIds.add(table);else{const tenantIds=tableTenantIds.get(table)||new Set();tenantIds.add(String(row.tenant_id));tableTenantIds.set(table,tenantIds);}
    for(const column of identityReferenceColumns.get(table)||[]){const value=row[column];if(value!==null&&value!==undefined){const references=identityReferences.get(table)||new Map();const values=references.get(column)||new Map();const id=String(value);if(!values.has(id)&&++referenceTuples>MAX_REFERENCE_TUPLES)throw new Error('Validation des références dépassant 1 000 000 de tuples; précontrôle requis sur une machine dédiée.');values.set(id,(values.get(id)||0)+1);references.set(column,values);identityReferences.set(table,references);}}
    for(const column of siteReferenceColumns.get(table)||[]){const value=row[column];if(value!==null&&value!==undefined){const references=siteReferences.get(table)||new Map();const values=references.get(column)||new Map();const id=String(value);if(!values.has(id)&&++referenceTuples>MAX_REFERENCE_TUPLES)throw new Error('Validation des références dépassant 1 000 000 de tuples; précontrôle requis sur une machine dédiée.');values.set(id,(values.get(id)||0)+1);references.set(column,values);siteReferences.set(table,references);}}
    for(const key of sourceKeys.get(table)||[]){const values=key.columns.map(column=>row[column]);if(values.some(value=>value===undefined))throw new Error(`Clé ${key.name} incomplète dans ${table}.`);if(key.type==='PRIMARY KEY'&&values.some(value=>value===null))throw new Error(`Clé primaire ${key.name} nulle dans ${table}.`);if(key.type!=='PRIMARY KEY'&&!key.nullsNotDistinct&&values.some(value=>value===null))continue;const signature=JSON.stringify(values),seen=key.values;if(seen.has(signature))throw new Error(`Clé ${key.name} dupliquée dans ${table}.`);seen.add(signature);if(++referenceTuples>MAX_REFERENCE_TUPLES)throw new Error('Validation des références dépassant 1 000 000 de tuples; précontrôle requis sur une machine dédiée.');}
    for(const foreignKey of sourceForeignKeysByTable.get(table)||[]){const values=foreignKey.columns.map(column=>row[column]);if(values.some(value=>value===undefined))throw new Error(`Clé étrangère ${foreignKey.name} incomplète dans ${table}.`);if(values.some(value=>value===null))continue;foreignKey.values.push(values);if(++referenceTuples>MAX_REFERENCE_TUPLES)throw new Error('Validation des références dépassant 1 000 000 de tuples; précontrôle requis sur une machine dédiée.');}
    if(table==='attachments'){
      const id=String(row.id),path=row.archive_path??null;
      if(!UUID.test(id)||!['pending','ready','rejected','deleted'].includes(row.status))throw new Error(`Identifiant ou statut de pièce jointe invalide: ${id}.`);
      if(attachmentPaths.has(id))throw new Error(`Pièce jointe dupliquée: ${id}.`);
      if(row.status==='ready'&&(typeof path!=='string'||path.length===0))throw new Error(`Fichier manquant pour la pièce jointe prête ${id}.`);
      if(row.status!=='ready'&&path!==null)throw new Error(`Une pièce jointe non prête référence un fichier : ${id}.`);
      attachmentPaths.set(id,path);
    }
    if(table==='sites')sourceSites.push({id:String(row.id),name:String(row.name),countryCode:String(row.country_code)});
  };
  for await(const chunk of stream){
    const part=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);bytes+=part.length;if(bytes>perEntryLimit)throw new Error(`Entrée décompressée au-delà de sa limite: ${name}`);
    if(name.startsWith('files/'))hash.update(part);
    else if(isManifest){if(bytes>MAX_MANIFEST_BYTES)throw new Error('Manifeste supérieur à 16 Mio.');text+=decoder.decode(part,{stream:true});}
    else if(tableMatch){text+=decoder.decode(part,{stream:true});let newline;while((newline=text.indexOf('\n'))>=0){consumeLine(text.slice(0,newline).replace(/\r$/,''));text=text.slice(newline+1);}}
    else throw new Error(`Entrée non reconnue: ${name}`);
  }
  if(decoder)text+=decoder.decode();
  if(tableMatch&&text.trim())consumeLine(text.replace(/\r$/,''));
  if(bytes!==entry.uncompressedSize)throw new Error(`Taille incohérente pour ${name}.`);
  if(isManifest){
    manifestBuffer=Buffer.from(text,'utf8');
    try{manifest=JSON.parse(text);}catch{throw new Error('manifest.json invalide.');}
    if(manifest.format!=='sentinel-tenant-export'||![9,10].includes(manifest.version)||!Array.isArray(manifest.tables))throw new Error('Format de manifeste non pris en charge (versions 9 ou 10 requises).');
    const exportedTables=new Set(manifest.tables.map(table=>table.name));
    for(const table of manifest.tables){
      if(!Array.isArray(table.columns)||!table.columns.length||table.columns.some(column=>!column||typeof column.name!=='string'||!/^[a-z][a-z0-9_]*$/.test(column.name))||new Set(table.columns.map(column=>column.name)).size!==table.columns.length)throw new Error(`Colonnes invalides ou dupliquées pour ${table.name}.`);
      const serializedColumns=table.columns.map(column=>column.name).filter(column=>table.name!=='attachments'||!['staging_key','object_key'].includes(column));
      if(table.name==='attachments')serializedColumns.push('archive_path');
      sourceColumns.set(table.name,serializedColumns.sort());
      const candidates=[...(table.keys||[]).filter(key=>key.type==='PRIMARY KEY'||key.type==='UNIQUE').map(key=>({name:key.name,type:key.type,columns:key.columns,nullsNotDistinct:table.indexes?.find(index=>index.constraintName===key.name)?.nullsNotDistinct||false})),...(table.indexes||[]).filter(index=>!index.predicate&&index.valid&&index.ready&&index.keyExpressions.every(column=>/^[a-z_][a-z0-9_]*$/i.test(column))&&(!index.constraintName||!(table.keys||[]).some(key=>key.name===index.constraintName))).map(index=>({name:index.name,type:'UNIQUE INDEX',columns:index.keyExpressions,nullsNotDistinct:index.nullsNotDistinct}))];
      sourceKeys.set(table.name,candidates.map(key=>({...key,values:new Set()})));
      for(const key of table.keys||[]){
        const reference=key.references;if(key.type!=='FOREIGN KEY')continue;
        if(reference?.schema==='identity'&&['users','memberships'].includes(reference.table)){const referenced=reference.columns||[];const source=key.columns||[];const indexes=referenced.map((column,index)=>['id','user_id'].includes(column)?index:-1).filter(index=>index>=0);identityReferenceColumns.set(table.name,[...new Set([...(identityReferenceColumns.get(table.name)||[]),...indexes.map(index=>source[index]).filter(Boolean)])]);}
        if(reference?.schema==='app'&&reference.table==='sites'){const referenced=reference.columns||[],source=key.columns||[],position=referenced.indexOf('id');if(position>=0&&source[position])siteReferenceColumns.set(table.name,[...new Set([...(siteReferenceColumns.get(table.name)||[]),source[position]])]);}
        if(reference?.schema==='app'&&exportedTables.has(reference.table)){const foreignKey={name:key.name,table:table.name,columns:key.columns||[],referencedTable:reference.table,referencedColumns:reference.columns||[],values:[]};sourceForeignKeys.push(foreignKey);sourceForeignKeysByTable.set(table.name,[...(sourceForeignKeysByTable.get(table.name)||[]),foreignKey]);}
      }
    }
    for(const foreignKey of sourceForeignKeys){const targetKeys=sourceKeys.get(foreignKey.referencedTable)||[];if(!targetKeys.some(key=>JSON.stringify(key.columns)===JSON.stringify(foreignKey.referencedColumns)))throw new Error(`Clé de référence non vérifiable: ${foreignKey.table}.${foreignKey.name} → ${foreignKey.referencedTable}.`);}
  }
  if(name.startsWith('files/'))fileDigests.set(name,{size:bytes,sha256:hash.digest('hex')});
}

try{
  for(let entry=await nextEntry();entry;entry=await nextEntry()){
    if(++entryCount>MAX_ENTRIES)throw new Error('L’archive contient plus de 500 000 entrées.');
    await consume(entry);
  }
}finally{zip.close();}
if(!manifestBuffer||!manifest)throw new Error('manifest.json absent.');
if(!UUID.test(manifest.tenant?.id)||!Array.isArray(manifest.tables)||!Array.isArray(manifest.sourceMembers)||!Array.isArray(manifest.files))throw new Error('Structure du manifeste invalide.');
const tableNames=new Set();
for(const table of manifest.tables){
  if(!table||typeof table.name!=='string'||!/^[a-z][a-z0-9_]*$/.test(table.name)||tableNames.has(table.name))throw new Error('Définition de table invalide ou dupliquée.');
  tableNames.add(table.name);
  if(!Array.isArray(table.columns)||table.columns.some(column=>typeof column.generated!=='string'||typeof column.identity!=='boolean')||!Array.isArray(table.keys)||!Array.isArray(table.checks)||!Array.isArray(table.exclusions)||!Array.isArray(table.indexes)||!Array.isArray(table.triggers)||!Array.isArray(table.policies)||typeof table.rls?.enabled!=='boolean'||typeof table.rls?.forced!=='boolean')throw new Error(`Schéma incomplet pour ${table.name}.`);
  if(manifest.version===10&&table.triggers.some(trigger=>typeof trigger.function?.schema!=='string'||typeof trigger.function?.name!=='string'||! /^[a-f0-9]{64}$/.test(trigger.function?.sha256||'')||typeof trigger.function?.owner!=='string'||typeof trigger.function?.securityDefiner!=='boolean'))throw new Error(`Empreinte de fonction de trigger absente ou invalide pour ${table.name}.`);
  if(!names.has(`data/${table.name}.jsonl`))throw new Error(`Données absentes pour la table ${table.name}.`);
  const tenants=tableTenantIds.get(table.name)||new Set();if([...tenants].some(id=>id!==manifest.tenant.id))throw new Error(`Données d’un autre tenant détectées dans ${table.name}.`);
}
for(const name of names){const match=name.match(/^data\/([a-z][a-z0-9_]*)\.jsonl$/);if(match&&!tableNames.has(match[1]))throw new Error(`Table non déclarée dans le manifeste: ${match[1]}.`);}
const dependencies=new Map([...tableNames].map(name=>[name,new Set()]));
for(const table of manifest.tables)for(const key of table.keys){const reference=key.references;if(key.type==='FOREIGN KEY'&&reference?.schema==='app'&&tableNames.has(reference.table))dependencies.get(table.name).add(reference.table);}
const remaining=new Set(tableNames),insertOrder=[];
while(remaining.size){const ready=[...remaining].filter(name=>[...dependencies.get(name)].every(parent=>!remaining.has(parent))).sort();if(!ready.length)break;for(const name of ready){remaining.delete(name);insertOrder.push(name);}}
const dependencyCycleConstraints=manifest.tables.flatMap(table=>table.keys.filter(key=>key.type==='FOREIGN KEY'&&key.references?.schema==='app'&&remaining.has(table.name)&&remaining.has(key.references.table)).map(key=>({table:table.name,name:key.name,deferrable:key.deferrable,initiallyDeferred:key.initiallyDeferred,references:key.references.table})));
const nonDeferrableDependencyConstraints=dependencyCycleConstraints.filter(constraint=>!constraint.deferrable);
const triggerInventory=manifest.tables.flatMap(table=>table.triggers.filter(trigger=>trigger.enabled!=='D').map(({name,definition,enabled,function:triggerFunction})=>({table:table.name,name,definition,enabled,function:triggerFunction||null})));
const triggerFunctionFingerprintsComplete=manifest.version===10;
const columnReplayPlan=manifest.tables.map(table=>({table:table.name,insertColumns:table.columns.filter(column=>column.generated==='NEVER').map(column=>column.name),generatedColumns:table.columns.filter(column=>column.generated!=='NEVER').map(column=>({name:column.name,expression:column.generationExpression})),identityColumns:table.columns.filter(column=>column.identity).map(column=>({name:column.name,generation:column.identityGeneration,requiresOverrideSystemValue:column.identityGeneration==='ALWAYS'})),...(table.name==='attachments'?{attachmentStorage:{stagingKey:'staging/<tenant-id>/<attachment-id>',objectKey:'tenants/<tenant-id>/objects/<attachment-id>/<new-attempt-uuid>',archivePathColumn:'archive_path'}}:{})}));
const memberIds=new Set();
for(const member of manifest.sourceMembers){if(!UUID.test(member.id)||memberIds.has(member.id)||!['admin','manager','reader'].includes(member.role)||typeof member.allSites!=='boolean'||typeof member.enabled!=='boolean'||!Number.isInteger(member.revision)||member.revision<1||!Array.isArray(member.siteIds)||member.siteIds.some(id=>!UUID.test(id))||new Set(member.siteIds).size!==member.siteIds.length)throw new Error('Métadonnées de membre invalides ou dupliquées.');memberIds.add(member.id);}
const sourceSiteIds=new Set(sourceSites.map(site=>site.id));if(sourceSiteIds.size!==sourceSites.length||manifest.sourceMembers.some(member=>member.siteIds.some(id=>!sourceSiteIds.has(id))))throw new Error('Périmètre de site d’un membre non résolu.');
for(const [table,columns] of identityReferences)for(const [column,ids] of columns)for(const id of ids.keys())if(!memberIds.has(id))throw new Error(`Référence d’identité non résolue: ${table}.${column} → ${id}.`);
const identityReferenceInventory=[...identityReferences].flatMap(([table,columns])=>[...columns].flatMap(([column,ids])=>[...ids].map(([sourceId,referenceCount])=>({table,column,sourceId,referenceCount})))).sort((left,right)=>left.table.localeCompare(right.table)||left.column.localeCompare(right.column)||left.sourceId.localeCompare(right.sourceId));
for(const [table,columns] of siteReferences)for(const [column,ids] of columns)for(const id of ids.keys())if(!sourceSiteIds.has(id))throw new Error(`Référence de site non résolue: ${table}.${column} → ${id}.`);
const siteReferenceInventory=[...siteReferences].flatMap(([table,columns])=>[...columns].flatMap(([column,ids])=>[...ids].map(([sourceId,referenceCount])=>({table,column,sourceId,referenceCount})))).sort((left,right)=>left.table.localeCompare(right.table)||left.column.localeCompare(right.column)||left.sourceId.localeCompare(right.sourceId));
for(const foreignKey of sourceForeignKeys){const targetKeys=(sourceKeys.get(foreignKey.referencedTable)||[]).filter(key=>JSON.stringify(key.columns)===JSON.stringify(foreignKey.referencedColumns));for(const values of foreignKey.values)if(!targetKeys.some(key=>key.values.has(JSON.stringify(values))))throw new Error(`Référence métier non résolue: ${foreignKey.table}.${foreignKey.name} → ${foreignKey.referencedTable}.`);}
const expectedFiles=new Map();
const expectedFileIds=new Set();
for(const file of manifest.files){
  validateFileMetadata(file);
  if(!UUID.test(file.id)||expectedFileIds.has(file.id)||typeof file.path!=='string'||expectedFiles.has(file.path))throw new Error('Métadonnées de pièce jointe invalides ou dupliquées.');
  if(file.path!==`files/${file.id}/${file.filename}`)throw new Error(`Chemin de pièce jointe incohérent: ${file.id}.`);
  expectedFileIds.add(file.id);expectedFiles.set(file.path,file);
}
for(const [path,expected] of expectedFiles){const actual=fileDigests.get(path);if(!actual||actual.size!==expected.size||actual.sha256!==expected.sha256)throw new Error(`Pièce jointe absente ou empreinte invalide: ${path}.`);}
for(const path of fileDigests.keys())if(!expectedFiles.has(path))throw new Error(`Fichier non déclaré dans le manifeste: ${path}.`);
if(!names.has('data/attachments.jsonl')&&expectedFiles.size)throw new Error('Manifestes de fichiers présents sans table app.attachments.');
for(const table of tableNames)if(tablesMissingTenantIds.has(table))throw new Error(`Ligne sans tenant_id détectée dans ${table}.`);
for(const [id,path] of attachmentPaths){const expected=manifest.files.find(file=>file.id===id);if(path!==null&&(!expected||expected.path!==path))throw new Error(`Association de pièce jointe incohérente: ${id}.`);}
for(const file of manifest.files)if(attachmentPaths.get(file.id)!==file.path)throw new Error(`Ligne app.attachments manquante pour ${file.id}.`);
console.log(JSON.stringify({valid:true,format:manifest.format,version:manifest.version,tenant:manifest.tenant,schema:manifest.tables,tables:[...tableNames].map(name=>({name,rows:tableCounts.get(name)||0})),restorePlan:{sameTenantId:manifest.tenant.id,siteMappings:sourceSites,siteReferenceMappings:siteReferenceInventory.map(({table,column,sourceId,referenceCount})=>({table,column,sourceId,referenceCount,targetId:sourceId,status:'requires-target-preflight'})),memberMappings:manifest.sourceMembers.map(({id,name,role,allSites,siteIds,enabled,revision})=>({sourceId:id,name,role,allSites,siteIds,enabled,revision})),identityReferenceMappings:identityReferenceInventory.map(({table,column,sourceId,referenceCount})=>({table,column,sourceId,referenceCount,targetId:sourceId,status:'requires-target-preflight'})),insertOrder,columnReplayPlan,dependencyCycles:[...remaining].sort(),dependencyCycleConstraints,nonDeferrableDependencyConstraints,deferConstraintsRequired:dependencyCycleConstraints.length>0&&nonDeferrableDependencyConstraints.length===0,triggerInventory,triggerAwareReplayRequired:triggerInventory.length>0,triggerFunctionFingerprintsComplete},members:memberIds.size,identityReferences:[...identityReferences.values()].reduce((sum,columns)=>sum+[...columns.values()].reduce((columnSum,ids)=>columnSum+ids.size,0),0),attachments:expectedFiles.size,uncompressedBytes:totalUncompressed},null,2));
