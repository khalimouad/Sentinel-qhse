import { Inject,Injectable,OnModuleDestroy,ServiceUnavailableException } from '@nestjs/common';
import { S3Client,HeadObjectCommand,CopyObjectCommand,GetObjectCommand,DeleteObjectCommand,PutObjectCommand } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Readable } from 'node:stream';
import { createConnection } from 'node:net';
import { randomUUID } from 'node:crypto';
import { CONFIG,type Config } from '../auth.js';
import { AttachmentRuleError,downloadDisposition,finalKey,stagingKey,verifyFileStream } from './rules.mjs';

@Injectable()
export class ObjectStorage implements OnModuleDestroy{
  private readonly client:S3Client|null;
  private readonly bucket:string;
  private readonly scanner:{host:string;port:number}|null;
  constructor(@Inject(CONFIG) config:Config){
    this.bucket=config.storage?.bucket||'';
    this.scanner=config.storage?.scanner||null;
    this.client=config.storage?new S3Client({region:config.storage.region,endpoint:config.storage.endpoint,forcePathStyle:config.storage.forcePathStyle,maxAttempts:2,requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED',requestHandler:{connectionTimeout:3000,requestTimeout:12000}}):null;
  }
  get enabled(){return !!this.client;}
  onModuleDestroy(){this.client?.destroy();}
  private configured(){if(!this.client)throw new ServiceUnavailableException('Le stockage de fichiers n’est pas disponible.');return this.client;}
  async upload(key:string,mimeType:string,size:number){
    const result=await createPresignedPost(this.configured(),{Bucket:this.bucket,Key:key,Fields:{'Content-Type':mimeType},Conditions:[['content-length-range',size,size],{'Content-Type':mimeType}],Expires:300});
    return {...result,expiresAt:new Date(Date.now()+300000).toISOString()};
  }
  async promote(staging:string,destination:string,expected:{size:number;sha256:string;mimeType:string}){
    const client=this.configured();
    const source=await client.send(new HeadObjectCommand({Bucket:this.bucket,Key:staging}),{abortSignal:AbortSignal.timeout(12000)});
    if(source.ContentLength!==expected.size||source.ContentType?.split(';')[0].toLowerCase()!==expected.mimeType)throw new AttachmentRuleError(422,'La taille ou le type du fichier envoyé ne correspond pas à la déclaration.');
    if(!source.ETag)throw new ServiceUnavailableException('Le fournisseur de stockage ne permet pas de vérifier cet objet.');
    const scan=await client.send(new GetObjectCommand({Bucket:this.bucket,Key:staging,IfMatch:source.ETag}),{abortSignal:AbortSignal.timeout(12000)});
    if(!(scan.Body instanceof Readable)||!this.scanner)throw new ServiceUnavailableException('Le contrôle antivirus des fichiers n’est pas disponible.');
    await this.scanStream(scan.Body);
    await client.send(new CopyObjectCommand({Bucket:this.bucket,Key:destination,CopySource:`${this.bucket}/${staging}`,CopySourceIfMatch:source.ETag,MetadataDirective:'REPLACE',ContentType:expected.mimeType,CacheControl:'private, no-store',Metadata:{sha256:expected.sha256}}),{abortSignal:AbortSignal.timeout(12000)});
    const object=await client.send(new GetObjectCommand({Bucket:this.bucket,Key:destination}),{abortSignal:AbortSignal.timeout(12000)});
    if(!(object.Body instanceof Readable))throw new ServiceUnavailableException('Lecture du fichier indisponible.');
    const body=object.Body;
    const timer=setTimeout(()=>body.destroy(new Error('File verification timeout')),12000);
    try{await verifyFileStream(body,expected);}finally{clearTimeout(timer);body.destroy();}
  }
  async restoreObject(tenantId:string,attachmentId:string,source:Readable,expected:{size:number;sha256:string;mimeType:string}){
    let staging:string|undefined,destination:string|undefined;
    try{
      staging=stagingKey(tenantId,attachmentId);destination=finalKey(tenantId,attachmentId,randomUUID());
      await this.configured().send(new PutObjectCommand({Bucket:this.bucket,Key:staging,Body:source,ContentLength:expected.size,ContentType:expected.mimeType,CacheControl:'private, no-store'}),{abortSignal:AbortSignal.timeout(120000)});
      await this.promote(staging,destination,expected);
      await this.cleanup(staging);
      return destination;
    }catch(error){
      source.destroy();await Promise.all([...(staging?[this.cleanup(staging)]:[]),...(destination?[this.cleanup(destination)]:[])]);throw error;
    }finally{source.destroy();}
  }
  private async scanStream(body:Readable){
    const scanner=this.scanner;if(!scanner)throw new ServiceUnavailableException('Le contrôle antivirus des fichiers n’est pas disponible.');
    const socket=createConnection({host:scanner.host,port:scanner.port});
    const write=(chunk:Buffer)=>new Promise<void>((resolve,reject)=>{if(socket.destroyed){reject(new Error('Scanner socket closed'));return;}if(socket.write(chunk)){resolve();return;}const cleanup=()=>{socket.off('drain',drained);socket.off('error',failed);};const drained=()=>{cleanup();resolve();};const failed=(error:Error)=>{cleanup();reject(error);};socket.once('drain',drained);socket.once('error',failed);});
    try{
      const response=await new Promise<string>((resolve,reject)=>{
        let reply='';let settled=false;const finish=(error?:Error)=>{if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve(reply);};
        const timer=setTimeout(()=>finish(new Error('Antivirus scan timeout')),90000);
        socket.once('error',error=>finish(error));socket.on('data',chunk=>{reply+=chunk.toString('utf8');if(reply.includes('\0'))finish();});
        socket.once('connect',()=>{void (async()=>{try{await write(Buffer.from('zINSTREAM\0'));for await(const chunk of body){const bytes=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);const length=Buffer.alloc(4);length.writeUInt32BE(bytes.length);await write(length);await write(bytes);}await write(Buffer.alloc(4));}catch(error){finish(error instanceof Error?error:new Error('Antivirus scan failed'));}})();});
      });
      if(/\bFOUND\0?$/.test(response.trim()))throw new AttachmentRuleError(422,'Le fichier a été refusé par le contrôle antivirus.');
      if(!/\bOK\0?$/.test(response.trim()))throw new ServiceUnavailableException('Le service antivirus n’a pas fourni de résultat exploitable.');
    }catch(error){body.destroy();if(error instanceof AttachmentRuleError||error instanceof ServiceUnavailableException)throw error;throw new ServiceUnavailableException('Le contrôle antivirus est temporairement indisponible. Réessayez la finalisation.');}
    finally{socket.destroy();body.destroy();}
  }
  async download(key:string,filename:string){return {url:await getSignedUrl(this.configured(),new GetObjectCommand({Bucket:this.bucket,Key:key,ResponseContentDisposition:downloadDisposition(filename),ResponseContentType:'application/octet-stream',ResponseCacheControl:'private, no-store'}),{expiresIn:60}),expiresAt:new Date(Date.now()+60000).toISOString()};}
  async readObject(key:string){const result=await this.configured().send(new GetObjectCommand({Bucket:this.bucket,Key:key}),{abortSignal:AbortSignal.timeout(120000)});if(!(result.Body instanceof Readable))throw new ServiceUnavailableException('Lecture du fichier indisponible.');return result.Body;}
  async cleanup(key:string){if(!this.client)return;try{await this.client.send(new DeleteObjectCommand({Bucket:this.bucket,Key:key}),{abortSignal:AbortSignal.timeout(5000)});}catch{console.error('An unreferenced storage object could not be removed.');}}
}
