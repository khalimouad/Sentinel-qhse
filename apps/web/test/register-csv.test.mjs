import test from 'node:test';
import assert from 'node:assert/strict';
import {registerCsv,downloadSupplierEvaluationsCsv} from '../lib/register-csv.mjs';
test('register CSV escapes text and blocks spreadsheet formulas',()=>{
 for(const kind of ['risks','obligations','reports']){
  const csv=registerCsv(kind,[{title:'=1+1',siteName:'Site; "Nord"',description:'\n@cmd',excerpt:'\n@cmd'}]);
  assert.ok(csv.startsWith('\ufeff'));assert.ok(csv.includes('"\'=1+1"'));assert.ok(csv.includes('"Site; ""Nord"""'));assert.ok(csv.includes('"\'\n@cmd"'));
 }
 assert.throws(()=>registerCsv('unknown',[]));
});
test('supplier evaluation CSV neutralizes formulas and includes the complete evidence history',async()=>{
 const oldDocument=global.document,oldWindow=global.window,oldCreate=URL.createObjectURL,oldRevoke=URL.revokeObjectURL;
 let blob,filename;
 global.document={createElement:()=>({set href(_value){},set download(value){filename=value;},click(){}})};
 global.window={setTimeout(){}};URL.createObjectURL=value=>(blob=value,'blob:test');URL.revokeObjectURL=()=>{};
 try{
  downloadSupplierEvaluationsCsv([{id:'eval-1',evaluatedOn:'2026-11-25',qualityScore:5,deliveryScore:4,serviceScore:3,complianceScore:5,sustainabilityScore:4,complaintsCount:0,auditReference:'AUDIT',evidenceReference:'=HYPERLINK("https://invalid")',conclusion:'Conclusion',recommendation:'approved',nextReviewOn:'2027-01-09',evaluatorName:'Fatima',evaluatedBy:'member-1',createdAt:'2026-11-25T10:00:00Z'}]);
  const bytes=Buffer.from(await blob.arrayBuffer()),csv=bytes.toString('utf8');assert.equal(filename,'sentinelle-evaluations-fournisseur.csv');assert.deepEqual([...bytes.subarray(0,3)],[0xef,0xbb,0xbf]);assert.ok(csv.includes("'=HYPERLINK"));assert.ok(csv.includes('""https://invalid""'));assert.ok(csv.includes('AUDIT'));assert.ok(csv.includes('Fatima'));
 }finally{global.document=oldDocument;global.window=oldWindow;URL.createObjectURL=oldCreate;URL.revokeObjectURL=oldRevoke;}
});
