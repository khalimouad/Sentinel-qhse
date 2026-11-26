import pg from 'pg';
import { S3Client,ListObjectsV2Command } from '@aws-sdk/client-s3';

const bucket=process.env.S3_BUCKET;
const region=process.env.S3_REGION;
const endpoint=process.env.S3_ENDPOINT;
const forcePathStyle=process.env.S3_FORCE_PATH_STYLE==='true';
if(!process.env.DATABASE_ADMIN_URL)throw new Error('DATABASE_ADMIN_URL is required for storage reconciliation.');
if(!bucket||!region)throw new Error('S3_BUCKET and S3_REGION are required.');
if(endpoint){const parsed=new URL(endpoint);if(parsed.protocol!=='https:'&&!(process.env.NODE_ENV==='development'&&['127.0.0.1','localhost','[::1]'].includes(parsed.hostname)))throw new Error('S3_ENDPOINT requires HTTPS except for explicit local development.');}

const db=new pg.Client({connectionString:process.env.DATABASE_ADMIN_URL,application_name:'sentinelle-storage-reconciliation'});
const s3=new S3Client({region,endpoint,forcePathStyle,maxAttempts:3,requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED'});
const samples={missingObjectReferences:[],expiredOrUntrackedStaging:[],unreferencedFinal:[],unknownPrefix:[]};
const counts={objects:0,matchedObjects:0,missingObjectReferences:0,expiredOrUntrackedStaging:0,unreferencedFinal:0,unknownPrefix:0};
const sampleLimit=50;

async function* referencedKeys(client){
  let after='';
  while(true){
    const {rows}=await client.query(`WITH referenced AS (
        SELECT object_key AS key FROM app.attachments WHERE object_key IS NOT NULL
        UNION SELECT staging_key AS key FROM app.attachments WHERE status='pending' AND expires_at>clock_timestamp()
      ) SELECT key FROM referenced WHERE key>$1 ORDER BY key LIMIT 2000`,[after]);
    if(!rows.length)return;
    for(const row of rows)yield row.key;
    after=rows.at(-1).key;
    if(rows.length<2000)return;
  }
}

async function* objects(client){
  let continuationToken;let previous='';
  do{
    const page=await client.send(new ListObjectsV2Command({Bucket:bucket,ContinuationToken:continuationToken}),{abortSignal:AbortSignal.timeout(30000)});
    for(const item of page.Contents||[])if(item.Key){if(previous&&item.Key<previous)throw new Error('Storage listing is not lexicographically ordered; reconciliation stopped without changes.');previous=item.Key;yield item.Key;}
    continuationToken=page.IsTruncated?page.NextContinuationToken:undefined;
    if(page.IsTruncated&&!continuationToken)throw new Error('S3 returned a truncated page without a continuation token.');
  }while(continuationToken);
}

function record(key){
  if(key.startsWith('staging/')){counts.expiredOrUntrackedStaging++;if(samples.expiredOrUntrackedStaging.length<sampleLimit)samples.expiredOrUntrackedStaging.push(key);}
  else if(key.startsWith('tenants/')){counts.unreferencedFinal++;if(samples.unreferencedFinal.length<sampleLimit)samples.unreferencedFinal.push(key);}
  else{counts.unknownPrefix++;if(samples.unknownPrefix.length<sampleLimit)samples.unknownPrefix.push(key);}
}

try{
  await db.connect();
  // Refuse a role whose RLS would silently hide attachment rows. With this
  // setting PostgreSQL errors instead of returning a false orphan report.
  await db.query('SET row_security=off');
  const refs=referencedKeys(db)[Symbol.asyncIterator]();
  const stored=objects(s3)[Symbol.asyncIterator]();
  const missing=(key)=>{counts.missingObjectReferences++;if(samples.missingObjectReferences.length<sampleLimit)samples.missingObjectReferences.push(key);};
  let reference=await refs.next();let object=await stored.next();
  while(!object.done){
    counts.objects++;
    while(!reference.done&&reference.value<object.value){missing(reference.value);reference=await refs.next();}
    if(!reference.done&&reference.value===object.value){counts.matchedObjects++;reference=await refs.next();}
    else record(object.value);
    object=await stored.next();
  }
  while(!reference.done){missing(reference.value);reference=await refs.next();}
  console.log(JSON.stringify({mode:'report-only',bucket,counts,samples,notice:'Aucune ligne de base ni aucun objet de stockage n’a été modifié ou supprimé.'},null,2));
}finally{
  await db.end().catch(()=>{});
  s3.destroy();
}
