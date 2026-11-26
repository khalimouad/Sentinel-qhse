const columns=[
 ['recordType','type_enregistrement'],['siteId','id_site'],['siteName','site'],['processId','id_processus'],['processCode','code_processus'],['processTitle','intitule_processus'],['category','categorie'],['purpose','finalite'],['inputs','entrees'],['outputs','sorties'],['processOwnerId','id_pilote'],['processOwnerName','pilote'],['processCreatedBy','cree_par'],['processStatus','statut_processus'],['processRevision','revision_processus'],['processCreatedAt','cree_le_processus'],['processUpdatedAt','modifie_le_processus'],['sourceProcessId','id_processus_source'],['sourceCode','code_source'],['sourceTitle','intitule_source'],['targetProcessId','id_processus_cible'],['targetCode','code_cible'],['targetTitle','intitule_cible'],['relation','relation'],['description','description_relation'],['linkKind','type_lien'],['linkedItemId','id_element_lie'],['linkedItemTitle','intitule_element_lie'],['linkCreatedBy','lien_cree_par'],['linkCreatedAt','lien_cree_le'],
];
export function exportProcessesCsv(items){
 const cell=value=>{let text=String(value??'');if(/^[\t\r ]*[=+@-]/.test(text)&&!/^\s*-?\d+(?:\.\d+)?$/.test(text))text=`'${text}`;return `"${text.replaceAll('"','""')}"`;};
 const rows=[columns.map(([,label])=>label),...items.map(item=>columns.map(([key])=>item[key]))];
 return `\uFEFF${rows.map(row=>row.map(cell).join(';')).join('\r\n')}\r\n`;
}

const unprotect=value=>value.replace(/^'(?=[\t\r ]*[=+@-])(?!\s*-?\d+(?:\.\d+)?$)/,'');
export function parseProcessMapCsv(source){
 if(typeof source!=='string'||source.length>1_000_000)throw new Error('Le fichier doit être un CSV de 1 Mo maximum.');
 const text=source.replace(/^\uFEFF/,'');const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"'){if(cell)throw new Error('CSV invalide : guillemet inattendu.');quoted=true;}else if(c===';'){row.push(cell);cell='';}else if(c==='\n'){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell='';}else cell+=c;}
 if(quoted)throw new Error('CSV invalide : guillemet non fermé.');if(cell||row.length){row.push(cell.replace(/\r$/,''));rows.push(row);}if(!rows.length)throw new Error('Le fichier CSV est vide.');
 const expected=columns.map(([,label])=>label);if(rows[0].length!==expected.length||rows[0].some((v,i)=>v!==expected[i]))throw new Error('Les colonnes ne correspondent pas à l’export de cartographie Sentinel.');
 const index=Object.fromEntries(columns.map(([key],i)=>[key,i]));const out={processes:[],interactions:[],links:[]};
 for(let n=1;n<rows.length;n++){const values=rows[n];if(values.length===1&&values[0]==='')continue;if(values.length!==expected.length)throw new Error(`Ligne ${n+1} : nombre de colonnes incorrect.`);const get=k=>unprotect(values[index[k]]).trim(),type=get('recordType');
  if(type==='process')out.processes.push({code:get('processCode'),title:get('processTitle'),category:get('category'),ownerId:get('processOwnerId'),purpose:get('purpose'),inputs:get('inputs'),outputs:get('outputs')});
  else if(type==='interaction')out.interactions.push({sourceCode:get('sourceCode'),targetCode:get('targetCode'),relation:get('relation'),description:get('description')});
  else if(type==='link')out.links.push({processCode:get('processCode'),kind:get('linkKind'),targetId:get('linkedItemId')});
  else throw new Error(`Ligne ${n+1} : type d’enregistrement inconnu.`);
 }
 if(out.processes.length>500||out.interactions.length>5000||out.links.length>5000)throw new Error('Limite dépassée : 500 processus et 5 000 relations ou liens maximum.');
 const codes=new Set();for(const [i,p] of out.processes.entries()){if(!p.code||!p.title||!p.ownerId)throw new Error(`Ligne processus ${i+1} : code, intitulé et pilote sont requis.`);if(codes.has(p.code))throw new Error(`Code de processus en double : ${p.code}.`);codes.add(p.code);if(!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(p.ownerId))throw new Error(`Pilote invalide pour ${p.code}.`);}
 return out;
}
