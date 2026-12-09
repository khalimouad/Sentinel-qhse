const timestamp=()=>new Date().toISOString();

function requireOwner(state,id){
 if(!state.members.some(member=>member.id===id))throw new Error('Sélectionnez un responsable fictif.');
}

function indicatorFields(state,input){
 requireOwner(state,input.ownerId);
 if(!input.title?.trim()||!input.unit?.trim()||input.target==null||input.target===''||!Number.isFinite(Number(input.target))||
  !['at_least','at_most'].includes(input.direction)||!input.frequency?.trim())throw new Error('Vérifiez l’indicateur et son objectif.');
 const {title,unit,target,direction,frequency,ownerId,standard=''}=input;
 return {title,unit,target,direction,frequency,ownerId,standard};
}

export function demoProcesses(state,{parts,query,method,input,page,filter}){
 const [,id,section,indicatorId,operation]=parts;
 if(!Array.isArray(state.processes)){
  const site=state.sites[0],owner=state.members[0];
  state.processes=[{id:'demo-process-reception',code:'PR-01',title:'Accueil et sécurité — exemple fictif',category:'operational',purpose:'Accueillir les équipes et prévenir les situations dangereuses.',inputs:'Planning et consignes de sécurité',outputs:'Accueil réalisé et risques signalés',ownerId:owner.id,siteId:site.id,siteName:site.name,status:'active',revision:1,links:[],interactions:[],indicators:[]}];
 }
 const processes=state.processes;
 const process=processes.find(item=>item.id===id);
 const scope=()=>filter(processes,query).filter(item=>!query.get('status')||item.status===query.get('status'));
 if(method==='GET'&&!id)return page(scope(),query);
 if(method==='GET'&&id==='indicator-alerts'){
  const today=new Date().toISOString().slice(0,10),months={monthly:1,quarterly:3,semiannual:6,annual:12};
  const alerts=scope().filter(row=>row.status==='active').flatMap(row=>row.indicators.filter(indicator=>!row.indicators.some(next=>next.supersedes_id===indicator.id)).flatMap(indicator=>{
   const interval=months[indicator.frequency];if(!interval)return [];
   const base=new Date((indicator.latestOn||indicator.createdAt).slice(0,10)+'T00:00:00Z');if(Number.isNaN(base.valueOf()))return [];
   base.setUTCMonth(base.getUTCMonth()+interval);const dueOn=base.toISOString().slice(0,10);if(dueOn>today)return [];
   return [{indicatorId:indicator.id,processId:row.id,processCode:row.code,processTitle:row.title,indicatorTitle:indicator.title,dueOn,ownerName:state.members.find(member=>member.id===indicator.ownerId)?.name||''}];
  })).sort((a,b)=>a.dueOn.localeCompare(b.dueOn));
  const result=page(alerts,query);return {...result,hasMore:Number(query.get('offset')||0)+result.items.length<result.total};
 }
 if(method==='GET'&&id==='map'){
  const {items:nodes,total}=page(scope(),query);
  const visible=new Set(nodes.map(node=>node.id));
  const edges=nodes.flatMap(node=>node.interactions).filter(edge=>visible.has(edge.targetProcessId));
  return {nodes,edges,total,hasMore:Number(query.get('offset')||0)+nodes.length<total};
 }
 if(method==='POST'&&!id){
  const site=state.sites.find(site=>site.id===input.siteId);
  if(!site||!input.code?.trim()||processes.some(row=>row.siteId===site.id&&row.code===input.code.trim()))throw new Error('Sélectionnez un site et un code de processus unique.');
  const next={id:crypto.randomUUID(),code:input.code.trim(),siteId:site.id,siteName:site.name,status:'active',revision:1,links:[],interactions:[],indicators:[]};
  Object.assign(next,processFields(state,input));
  state.processes=[next,...processes];
  return next;
 }
 if(!process)throw new Error('Processus fictif introuvable ou opération hors démonstration.');
 if(method==='GET'&&!section)return process;
 if(method==='PATCH'&&!section){
  if(input.revision!==process.revision||!['active','archived'].includes(input.status))throw new Error('Actualisez le processus ou vérifiez son statut.');
  Object.assign(process,processFields(state,input),{status:input.status,revision:process.revision+1});
  return process;
 }
 if(method==='GET'&&section==='links')return page(process.links,query);
 if(method==='GET'&&section==='interactions')return page(process.interactions,query);
 if(method==='POST'&&process.status!=='active')throw new Error('Rouvrez le processus avant de l’enrichir.');
 if(method==='POST'&&section==='links'){
  const {kind,targetId}=input;
  const collection=kind==='risk'?state.risks:kind==='document'?state.documents.map(entry=>entry.document):[];
  const target=collection.find(row=>row.id===targetId&&row.siteId===process.siteId);
  if(!target||process.links.some(link=>link.kind===kind&&link.targetId===targetId))throw new Error('Sélectionnez un dossier du même site qui n’est pas déjà lié.');
  const link={id:crypto.randomUUID(),kind,targetId,title:target.title};
  process.links.unshift(link);
  return link;
 }
 if(method==='POST'&&section==='interactions'){
  const target=processes.find(row=>row.id===input.targetProcessId&&row.id!==process.id&&row.status==='active'&&row.siteId===process.siteId);
  if(!target||!['feeds','supports','controls'].includes(input.relation)||process.interactions.some(row=>row.targetProcessId===target.id&&row.relation===input.relation))throw new Error('Sélectionnez une interaction active et unique du même site.');
  const edge={id:crypto.randomUUID(),sourceProcessId:process.id,sourceCode:process.code,sourceTitle:process.title,
   targetProcessId:target.id,targetCode:target.code,targetTitle:target.title,relation:input.relation,description:input.description||''};
  process.interactions.unshift(edge);
  return edge;
 }
 if(section==='indicators'){
  const rows=process.indicators;
  const current=rows.filter(row=>!rows.some(next=>next.supersedes_id===row.id));
  if(!indicatorId&&method==='GET')return page(current,query);
  if(method==='POST'&&(!indicatorId||indicatorId==='import')){
   const entries=indicatorId==='import'?input.items:[input];
   if(!Array.isArray(entries)||!entries.length)throw new Error('Ajoutez au moins un indicateur.');
   const added=entries.map(entry=>{
    const id=crypto.randomUUID();
    return {...indicatorFields(state,entry),id,seriesId:id,revisionNo:1,supersedes_id:null,createdAt:timestamp(),measurements:[],latestValue:null,latestOn:null,targetMet:null};
   });
   rows.unshift(...added);
   return indicatorId?{total:added.length}:added[0];
  }
  const indicator=rows.find(row=>row.id===indicatorId);
  if(!indicator)throw new Error('Indicateur fictif introuvable.');
  if(method==='GET'&&operation==='revisions')return rows.filter(row=>row.seriesId===indicator.seriesId).sort((a,b)=>b.revisionNo-a.revisionNo);
  if(method==='GET'&&operation==='measurements')return page(indicator.measurements,query);
  if(method==='POST'&&!current.includes(indicator))throw new Error('Sélectionnez la version courante de l’indicateur.');
  if(method==='POST'&&operation==='revisions'){
   if(input.expectedRevision!==indicator.revisionNo)throw new Error('Actualisez la version de l’indicateur.');
   const revised={...indicator,...indicatorFields(state,input),id:crypto.randomUUID(),supersedes_id:indicator.id,
    revisionNo:indicator.revisionNo+1,createdAt:timestamp(),measurements:[],latestValue:null,latestOn:null,targetMet:null};
   rows.unshift(revised);
   return revised;
  }
  if(method==='POST'&&operation==='measurements'){
   if(!input.measuredOn||input.value==null||input.value===''||!Number.isFinite(Number(input.value))||
    indicator.measurements.some(row=>row.measuredOn===input.measuredOn))throw new Error('Saisissez une mesure numérique unique pour cette date.');
   const measurement={id:crypto.randomUUID(),measuredOn:input.measuredOn,value:input.value,note:input.note||''};
   indicator.measurements.push(measurement);
   indicator.measurements.sort((a,b)=>b.measuredOn.localeCompare(a.measuredOn));
   const latest=indicator.measurements[0];
   Object.assign(indicator,{latestValue:latest.value,latestOn:latest.measuredOn,
    targetMet:indicator.direction==='at_least'?Number(latest.value)>=Number(indicator.target):Number(latest.value)<=Number(indicator.target)});
   return measurement;
  }
 }
 throw new Error('Cette opération est hors simulation.');
}

function processFields(state,input){
 requireOwner(state,input.ownerId);
 if(!input.title?.trim()||!['management','operational','support'].includes(input.category))throw new Error('Renseignez le titre et la catégorie du processus.');
 const {title,category,ownerId,purpose='',inputs='',outputs=''}=input;
 return {title,category,ownerId,purpose,inputs,outputs};
}
