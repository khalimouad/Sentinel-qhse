const dateOnly = () => new Date().toISOString().slice(0, 10);
const timestamp = () => new Date().toISOString();
const monthNumber = value => Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7));
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

function requireSite(state, id) {
  const site = state.sites.find(site => site.id === id);
  if (!site) throw new Error('Sélectionnez un site de démonstration.');
  return site;
}

function initialPpe(state) {
  return state.sites.map((site,index) => {
    const holder = state.members[index];
    const id = `d0000000-0000-4000-8000-00000000008${index}`;
    return {
      id, assignmentId:id, siteId:site.id, siteName:site.name, ppeTag:`DEMO-EPI-${index+1}`,
      ppeType:'Casque de protection', manufacturer:'Exemple fictif', model:'',
      standardReference:'Référence fictive de démonstration', holderId:holder.id, holderName:holder.name,
      issuedOn:dateOnly(), inspectionDueOn:null, status:'assigned', eventKind:'issued',
      inspectionResult:'not_applicable', eventOn:dateOnly(), evidenceReference:'Fiche EPI fictive',
      revision:1, supersedesId:null, isCurrent:true, eventBy:state.members[0].id,
      eventName:state.members[0].name, eventReason:'Attribution de démonstration', createdAt:timestamp(),
    };
  });
}

export function demoPpe(state, { query, id, operation, method, input, page }) {
  const entries = state.ppe ?? initialPpe(state);
  const actor = state.members[0];
  if (!id && method === 'GET') {
    const site = requireSite(state,query.get('siteId'));
    const search = (query.get('search')||'').trim().toLowerCase();
    const matches = entries.filter(row=>row.siteId===site.id&&
      [row.ppeTag,row.ppeType,row.manufacturer,row.model,row.standardReference,row.holderName].join(' ').toLowerCase().includes(search));
    const current = matches.filter(row=>row.isCurrent);
    const sorted = [...current,...matches.filter(row=>!row.isCurrent)];
    return {...page(sorted,query),current:current.length};
  }
  if (method !== 'POST') throw new Error('Opération EPI indisponible.');
  if (!input.evidenceReference?.trim() || !input.reason?.trim()) throw new Error('Indiquez une preuve et un motif.');
  let entry;
  if (!id) {
    const site = requireSite(state,input.siteId);
    const holder = state.members.find(member=>member.id===input.holderId);
    if (!holder||!input.ppeTag?.trim()||!input.ppeType?.trim()||!input.standardReference?.trim()||!validDate(input.issuedOn)||
      (input.inspectionDueOn&&(!validDate(input.inspectionDueOn)||input.inspectionDueOn<input.issuedOn))) throw new Error('Vérifiez l’équipement, le porteur et les dates.');
    if (entries.some(row=>row.siteId===site.id&&row.ppeTag.toLowerCase()===input.ppeTag.trim().toLowerCase()&&row.isCurrent&&row.status==='assigned')) throw new Error('Cet équipement est déjà attribué.');
    const key = crypto.randomUUID();
    entry = {
      id:key, assignmentId:key, siteId:site.id, siteName:site.name, ppeTag:input.ppeTag.trim(),
      ppeType:input.ppeType.trim(), manufacturer:input.manufacturer||'', model:input.model||'',
      standardReference:input.standardReference.trim(), holderId:holder.id, holderName:holder.name,
      issuedOn:input.issuedOn, inspectionDueOn:input.inspectionDueOn||null, status:'assigned',
      eventKind:'issued', inspectionResult:'not_applicable', eventOn:input.issuedOn, revision:1, supersedesId:null,
    };
  } else {
    const previous = entries.find(row=>row.id===id);
    const inspection = operation==='inspections';
    if ((!inspection&&operation!=='return')||!previous?.isCurrent||previous.status!=='assigned') throw new Error('Actualisez l’attribution en cours.');
    if (!validDate(input.eventOn)||input.eventOn<previous.eventOn||input.eventOn>dateOnly()||
      (inspection&&(!['conform','nonconform'].includes(input.result)||(input.inspectionDueOn&&(!validDate(input.inspectionDueOn)||input.inspectionDueOn<input.eventOn))))) throw new Error('Vérifiez la date et le résultat du contrôle.');
    previous.isCurrent=false;
    entry={...previous,id:crypto.randomUUID(),supersedesId:previous.id,revision:previous.revision+1,
      status:inspection?(input.result==='conform'?'assigned':'withdrawn'):'returned',
      eventKind:inspection?'inspection':'returned',inspectionResult:inspection?input.result:'not_applicable',
      inspectionDueOn:inspection?input.inspectionDueOn||null:null,eventOn:input.eventOn};
  }
  Object.assign(entry,{isCurrent:true,evidenceReference:input.evidenceReference.trim(),eventReason:input.reason.trim(),
    eventBy:actor.id,eventName:actor.name,createdAt:timestamp()});
  state.ppe=[entry,...entries];
  return entry;
}

function initialHours(state) {
  const today = new Date();
  return state.sites.flatMap((site,siteIndex)=>Array.from({length:today.getUTCMonth()},(_,index)=>{
    const monthOn = `${today.getUTCFullYear()}-${String(index+1).padStart(2,'0')}-01`;
    return {id:`d0000000-0000-4000-8000-${String(200+siteIndex*12+index).padStart(12,'0')}`,
      siteId:site.id,siteName:site.name,monthOn,hoursWorked:'1600',methodReference:'Équipe du site · exemple fictif',
      evidenceReference:'Relevé mensuel fictif',supersedesId:null,isCurrent:true,createdBy:state.members[0].id,createdAt:timestamp()};
  }));
}

export function demoSafetyMetrics(state, { query, id, method, input, page }) {
  const rows = state.safetyHours ?? initialHours(state);
  if (method==='POST'&&id==='hours') {
    const site = requireSite(state,input.siteId);
    const {monthOn,hoursWorked,methodReference,evidenceReference,supersedesId}=input;
    if(!validDate(monthOn)||!monthOn.endsWith('-01')||monthOn>dateOnly()||
      !/^\d{1,9}(\.\d{1,2})?$/.test(hoursWorked)||Number(hoursWorked)<=0||
      !methodReference?.trim()||!evidenceReference?.trim())throw new Error('Renseignez un mois, des heures positives, une méthode et une preuve.');
    const existing=rows.find(row=>row.siteId===site.id&&row.monthOn===monthOn&&row.isCurrent);
    if((supersedesId||null)!==(existing?.id||null))throw new Error('Utilisez la correction du relevé courant pour ce mois.');
    if(existing)existing.isCurrent=false;
    const entry={id:crypto.randomUUID(),siteId:site.id,siteName:site.name,monthOn,hoursWorked,methodReference,evidenceReference,
      supersedesId:supersedesId||null,isCurrent:true,createdBy:state.members[0].id,createdAt:timestamp()};
    state.safetyHours=[entry,...rows];
    return entry;
  }
  if(method!=='GET')throw new Error('Opération SST indisponible.');
  const site=requireSite(state,query.get('siteId'));
  const from=query.get('from'),to=query.get('to');
  if(!validDate(from)||!validDate(to)||from>to)throw new Error('La période est invalide.');
  const records=rows.filter(row=>row.siteId===site.id&&row.monthOn.slice(0,7)>=from.slice(0,7)&&row.monthOn.slice(0,7)<=to.slice(0,7));
  if(id==='hours')return page(records.sort((a,b)=>b.monthOn.localeCompare(a.monthOn)||b.createdAt.localeCompare(a.createdAt)),query);
  const current=records.filter(row=>row.isCurrent);
  const monthsExpected=monthNumber(to)-monthNumber(from)+1;
  const monthsRecorded=current.length,hoursComplete=monthsRecorded===monthsExpected;
  const hours=current.reduce((sum,row)=>sum+Number(row.hoursWorked),0);
  const reports=state.reports.filter(report=>report.siteId===site.id&&report.safetyRelated&&report.status!=='reported'&&
    report.occurredAt.slice(0,10)>=from&&report.occurredAt.slice(0,10)<=to);
  const count=predicate=>reports.filter(predicate).length;
  const lostTimeIncidents=count(report=>['lost_time','fatal'].includes(report.safetyOutcome));
  const lostWorkDays=reports.reduce((sum,report)=>sum+(report.lostWorkDays||0),0);
  return {siteId:site.id,from,to,monthsExpected,monthsRecorded,hoursComplete,hoursWorked:hours.toFixed(2),
    incidents:count(report=>report.kind==='incident'),nearMisses:count(report=>report.kind==='near_miss'),
    firstAidCases:count(report=>report.safetyOutcome==='first_aid'),medicalCases:count(report=>report.safetyOutcome==='medical_treatment'),
    fatalities:count(report=>report.safetyOutcome==='fatal'),affectedPersons:reports.reduce((sum,report)=>sum+(report.affectedPersons||0),0),
    lostTimeIncidents,lostWorkDays,frequencyRate:hoursComplete&&hours>0?(lostTimeIncidents*1e6/hours).toFixed(2):null,
    severityRate:hoursComplete&&hours>0?(lostWorkDays*1e3/hours).toFixed(2):null};
}
