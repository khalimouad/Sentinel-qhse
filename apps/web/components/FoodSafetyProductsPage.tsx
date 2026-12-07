'use client';
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import type {Actor,FoodSafetyProduct,FoodSafetyProductList,FoodSafetyTeamEvent,FoodSafetyTeamMember,WorkspaceContext} from '@sentinelle/contracts';
import {api} from '../lib/use-workspace';
import FoodSafetyHazardsPanel from './FoodSafetyHazardsPanel';
import FoodSafetyLotsPanel from './FoodSafetyLotsPanel';
import FoodSafetyAssurancePanel from './FoodSafetyAssurancePanel';

export default function FoodSafetyProductsPage({context,siteName,initialProductId,initialHazardId,onInitialProductOpened,onInitialHazardOpened,initialLabPlanId,initialLabResultId,initialPrerequisiteRecordId,onInitialLabOpened,onInitialPrerequisiteOpened}:{context:WorkspaceContext;siteName:string;initialProductId?:string;initialHazardId?:string;onInitialProductOpened?:()=>void;onInitialHazardOpened?:()=>void;initialLabPlanId?:string;initialLabResultId?:string;initialPrerequisiteRecordId?:string;onInitialLabOpened?:()=>void;onInitialPrerequisiteOpened?:()=>void}){
 const [siteId,setSiteId]=useState(context.sites.find(site=>site.name===siteName)?.id||context.sites[0]?.id||'');
 const [search,setSearch]=useState(''),[page,setPage]=useState(0),[items,setItems]=useState<FoodSafetyProduct[]>([]),[total,setTotal]=useState(0);
 const [selected,setSelected]=useState<FoodSafetyProduct|null>(null),[history,setHistory]=useState<FoodSafetyProduct[]>([]);
 const [form,setForm]=useState(false),[revisionOf,setRevisionOf]=useState<FoodSafetyProduct|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [teamMembers,setTeamMembers]=useState<FoodSafetyTeamMember[]>([]),[eligibleMembers,setEligibleMembers]=useState<Actor[]>([]);
 const [teamForm,setTeamForm]=useState(false),[editingTeam,setEditingTeam]=useState<FoodSafetyTeamMember|null>(null),[teamBusy,setTeamBusy]=useState(false),[teamHistory,setTeamHistory]=useState<FoodSafetyTeamEvent[]>([]),[historyFor,setHistoryFor]=useState('');
 const tenant=context.tenant.id;
 const owners=context.documentReviewers[siteId]||[];
 const load=useCallback(async(signal?:AbortSignal)=>{
  if(!siteId){setItems([]);setTotal(0);return;}
  const params=new URLSearchParams({siteId,search,limit:'25',offset:String(page*25)});
  const result=await api<FoodSafetyProductList>(`food-safety/products?${params}`,tenant,{signal});
  if(!signal?.aborted){setItems(result.items);setTotal(result.total);}
 },[page,search,siteId,tenant]);
 useEffect(()=>{const controller=new AbortController();void load(controller.signal).catch(reason=>{if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:'Impossible de charger les produits.');});return()=>controller.abort();},[load]);
 const loadTeam=useCallback(async(signal?:AbortSignal)=>{
  if(!siteId){setTeamMembers([]);setEligibleMembers([]);return;}
  const suffix=`siteId=${encodeURIComponent(siteId)}`;
  const [members,eligible]=await Promise.all([
   api<FoodSafetyTeamMember[]>(`food-safety/team?${suffix}`,tenant,{signal}),
   api<Actor[]>(`food-safety/team/eligible?${suffix}`,tenant,{signal})
  ]);
  if(!signal?.aborted){setTeamMembers(members);setEligibleMembers(eligible);}
 },[siteId,tenant]);
 useEffect(()=>{const controller=new AbortController();void loadTeam(controller.signal).catch(reason=>{if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:'Impossible de charger l’équipe.');});return()=>controller.abort();},[loadTeam]);
 useEffect(()=>{setSiteId(context.sites.find(site=>site.name===siteName)?.id||context.sites[0]?.id||'');setPage(0);setSelected(null);setHistory([]);setHistoryFor('');setTeamHistory([]);setTeamForm(false);setEditingTeam(null);},[context.sites,siteName]);
 useEffect(()=>{if(!initialProductId)return;let cancelled=false;void (async()=>{try{const product=await api<FoodSafetyProduct>(`food-safety/products/${initialProductId}`,tenant);const versions=await api<FoodSafetyProduct[]>(`food-safety/products/${initialProductId}/history`,tenant);if(cancelled)return;setError('');setSelected(product);setHistory(versions);onInitialProductOpened?.();}catch(reason){if(!cancelled)setError(reason instanceof Error?reason.message:'Impossible d’ouvrir la fiche liée à l’alerte.');}})();return()=>{cancelled=true;};},[initialProductId,tenant,siteId]);
 async function open(product:FoodSafetyProduct){setSelected(product);setHistory([]);setError('');try{setHistory(await api<FoodSafetyProduct[]>(`food-safety/products/${product.id}/history`,tenant));}catch(reason){setError(reason instanceof Error?reason.message:'Impossible de charger l’historique.');}}
 function startRevision(product:FoodSafetyProduct){setRevisionOf(product);setForm(true);setNotice('Une nouvelle révision sera ajoutée à l’historique sans modifier la version précédente.');}
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const formData=new FormData(event.currentTarget);const steps=String(formData.get('processSteps')||'').split('\n').map(value=>value.trim()).filter(Boolean);
  setBusy(true);setError('');setNotice('');
  try{
   const product=await api<FoodSafetyProduct>('food-safety/products',tenant,{method:'POST',body:JSON.stringify({
    siteId,code:String(formData.get('code')||''),name:String(formData.get('name')||''),description:String(formData.get('description')||''),
    intendedUse:String(formData.get('intendedUse')||''),targetConsumers:String(formData.get('targetConsumers')||''),allergens:String(formData.get('allergens')||''),
    packaging:String(formData.get('packaging')||''),storageConditions:String(formData.get('storageConditions')||''),
    shelfLifeDays:formData.get('shelfLifeDays')?Number(formData.get('shelfLifeDays')):undefined,processSteps:steps,
    ownerId:String(formData.get('ownerId')||''),...(revisionOf?{supersedesId:revisionOf.id}:{})
   })});
   setForm(false);setRevisionOf(null);setNotice('Fiche produit enregistrée.');setPage(0);setSelected(product);await load();await open(product);
  }catch(reason){setError(reason instanceof Error?reason.message:'Impossible d’enregistrer la fiche.');}
  finally{setBusy(false);}
 }
 async function saveTeam(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const data=new FormData(event.currentTarget);setTeamBusy(true);setError('');setNotice('');
  try{
   const details={role:String(data.get('role')||'team_member'),expertise:String(data.get('expertise')||''),responsibilities:String(data.get('responsibilities')||'')};
   const body=editingTeam
    ? {...details,expectedVersion:editingTeam.version,status:String(data.get('status')||'active'),changeReason:String(data.get('changeReason')||'')}
    : {...details,siteId,memberId:String(data.get('memberId')||'')};
   const saved=editingTeam
    ? await api<FoodSafetyTeamMember>(`food-safety/team/${editingTeam.id}`,tenant,{method:'PATCH',body:JSON.stringify(body)})
    : await api<FoodSafetyTeamMember>('food-safety/team',tenant,{method:'POST',body:JSON.stringify(body)});
   setTeamMembers(current=>editingTeam?current.map(item=>item.id===saved.id?saved:item):[saved,...current]);setTeamForm(false);setEditingTeam(null);setNotice('Composition de l’équipe enregistrée.');await loadTeam();
  }catch(reason){setError(reason instanceof Error?reason.message:'Impossible d’enregistrer le membre.');}
  finally{setTeamBusy(false);}
 }
 async function showTeamHistory(member:FoodSafetyTeamMember){
  setError('');try{setTeamHistory(await api<FoodSafetyTeamEvent[]>(`food-safety/team/${member.id}/history`,tenant));setHistoryFor(member.id);}catch(reason){setError(reason instanceof Error?reason.message:'Impossible de charger l’historique de l’équipe.');}
 }
 const formKey=revisionOf?.id||'new';
 const availableMembers=eligibleMembers.filter(person=>!teamMembers.some(member=>member.memberId===person.id));
 const teamRoleLabel:Record<string,string>={team_lead:'Responsable de l’équipe',team_member:'Membre',technical_expert:'Expert technique',alternate:'Suppléant'};
 return <div className="module-page">
  <div className="module-header"><div><div className="eyebrow">SÉCURITÉ ALIMENTAIRE · ALIM-01</div><h1>Produits et usages prévus</h1><p>Décrivez le produit, son utilisation, les consommateurs visés et les étapes de fabrication de référence.</p></div>{context.canWrite&&<button className="button button-primary" onClick={()=>{setRevisionOf(null);setForm(value=>!value);}}> {form&&!revisionOf?'Fermer':'Décrire un produit'}</button>}</div>
  <div className="workspace-banner">Cette première tranche documente les produits et leurs diagrammes de fabrication. Elle ne constitue pas encore une analyse HACCP ni une validation des PRP, PRPo ou CCP.</div>
  {error&&<p role="alert" className="document-error">{error}</p>}{notice&&<p role="status" className="workspace-banner">{notice}</p>}
  <div className="field-pair"><label className="field-label">Site<select className="field-input" value={siteId} onChange={event=>{setSiteId(event.target.value);setPage(0);setSelected(null);setHistory([]);setHistoryFor('');setTeamHistory([]);setTeamForm(false);setEditingTeam(null);}}>{context.sites.map(site=><option key={site.id} value={site.id}>{site.name}</option>)}</select></label><label className="field-label">Rechercher<input className="field-input" type="search" maxLength={200} value={search} onChange={event=>{setSearch(event.target.value);setPage(0);}} placeholder="Code, nom, usage ou consommateurs"/></label></div>
  {form&&<div className="modal-backdrop" onClick={()=>{if(!busy){setForm(false);setRevisionOf(null);}}}><div onClick={e=>e.stopPropagation()}><form key={formKey} className="modal document-form" onSubmit={event=>void save(event)}><div className="sheet-drag-handle" aria-hidden="true"/><fieldset disabled={busy}><legend>{revisionOf?`Nouvelle révision · ${revisionOf.code}`:'Nouvelle fiche produit'}</legend>
   <div className="field-pair"><label className="field-label">Code produit<input name="code" required maxLength={80} pattern="[A-Za-z0-9][A-Za-z0-9._/-]*" defaultValue={revisionOf?.code||''} readOnly={Boolean(revisionOf)}/></label><label className="field-label">Nom du produit<input name="name" required maxLength={300} defaultValue={revisionOf?.name||''}/></label></div>
   <label className="field-label">Description, composition et caractéristiques<textarea name="description" maxLength={4000} rows={3} defaultValue={revisionOf?.description||''}/></label>
   <label className="field-label">Utilisation prévue<input name="intendedUse" required maxLength={2000} defaultValue={revisionOf?.intendedUse||''} placeholder="Ex. prêt à consommer après décongélation"/></label>
   <label className="field-label">Consommateurs visés et groupes sensibles<input name="targetConsumers" required maxLength={1000} defaultValue={revisionOf?.targetConsumers||''}/></label>
   <div className="field-pair"><label className="field-label">Allergènes déclarés ou risques de présence<textarea name="allergens" maxLength={2000} rows={2} defaultValue={revisionOf?.allergens||''}/></label><label className="field-label">Emballage / conditionnement<input name="packaging" maxLength={1000} defaultValue={revisionOf?.packaging||''}/></label></div>
   <div className="field-pair"><label className="field-label">Conditions de stockage<input name="storageConditions" required maxLength={1000} defaultValue={revisionOf?.storageConditions||''}/></label><label className="field-label">Durée de conservation (jours)<input name="shelfLifeDays" type="number" min="1" max="36500" defaultValue={revisionOf?.shelfLifeDays||''}/></label></div>
   <label className="field-label">Étapes du diagramme de fabrication <small>(une étape par ligne, dans l’ordre)</small><textarea name="processSteps" required minLength={1} maxLength={25049} rows={5} defaultValue={revisionOf?.processSteps.join('\n')||''} placeholder={'Réception des matières premières\nStockage\nPréparation\nConditionnement'}/></label>
   <label className="field-label">Responsable du dossier<select name="ownerId" required defaultValue={revisionOf&&owners.some(member=>member.id===revisionOf.ownerId)?revisionOf.ownerId:owners[0]?.id||''}>{owners.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select></label>
   <div className="document-commands"><button className="button button-primary" disabled={!context.canWrite||!owners.length}>{revisionOf?'Enregistrer la révision':'Enregistrer le produit'}</button><button type="button" className="button button-outline" onClick={()=>{setForm(false);setRevisionOf(null);}}>Annuler</button></div>
  </fieldset></form></div></div>}
  <section className="panel"><h2>Produits du site · {total}</h2>{items.length?<div className="table-scroll"><table className="responsive-register" role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader">Code / produit</th><th role="columnheader">Usage prévu</th><th role="columnheader">Révision</th><th role="columnheader">Responsable</th></tr></thead><tbody role="rowgroup">{items.map(product=><tr role="row" key={product.id}><td role="cell" data-label={"Code / produit"}><button type="button" className="button button-outline" onClick={()=>void open(product)}>{product.code} · {product.name}</button><br/>{product.siteName}</td><td role="cell" data-label={"Usage prévu"}>{product.intendedUse}</td><td role="cell" data-label={"Révision"}>v{product.revision}</td><td role="cell" data-label={"Responsable"}>{product.ownerName}</td></tr>)}</tbody></table></div>:<p>{search?'Aucun produit ne correspond à cette recherche.':'Aucun produit décrit pour ce site.'}</p>}</section>
  <div className="pagination"><span>{total} produit(s) · page {page+1} sur {Math.max(1,Math.ceil(total/25))}</span><button type="button" className="button button-outline" disabled={page===0} onClick={()=>setPage(value=>value-1)}>Précédent</button><button type="button" className="button button-outline" disabled={(page+1)*25>=total} onClick={()=>setPage(value=>value+1)}>Suivant</button></div>
  <section className="panel"><div className="module-header"><div><div className="eyebrow">ÉQUIPE HACCP · ALIM-01</div><h2>Équipe de sécurité des aliments · {teamMembers.filter(member=>member.status==='active').length} actif(s)</h2><p>Rôles, compétences et responsabilités par site; chaque modification est historisée.</p></div>{context.canWrite&&<button className="button button-primary" onClick={()=>{setEditingTeam(null);setTeamForm(value=>!value);}}>Ajouter un membre</button>}</div>
   {teamForm&&<div className="modal-backdrop" onClick={()=>{if(!teamBusy){setTeamForm(false);setEditingTeam(null);}}}><div onClick={e=>e.stopPropagation()}><form key={editingTeam?.id||'new-team-member'} className="modal document-form" onSubmit={event=>void saveTeam(event)}><div className="sheet-drag-handle" aria-hidden="true"/><fieldset disabled={teamBusy}><legend>{editingTeam?`Modifier ${editingTeam.memberName}`:'Nouveau membre de l’équipe'}</legend>
    {!editingTeam&&<label className="field-label">Personne habilitée sur le site<select name="memberId" required defaultValue=""><option value="" disabled>Choisir une personne</option>{availableMembers.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select>{!availableMembers.length&&<small>Aucune autre personne n’a accès à ce site.</small>}</label>}
    <div className="field-pair"><label className="field-label">Rôle<select name="role" defaultValue={editingTeam?.role||'team_member'}>{Object.entries(teamRoleLabel).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>{editingTeam&&<label className="field-label">Statut<select name="status" defaultValue={editingTeam.status}><option value="active">Actif</option><option value="inactive">Inactif</option></select></label>}</div>
    <label className="field-label">Compétences / expertise<textarea name="expertise" maxLength={2000} rows={2} defaultValue={editingTeam?.expertise||''}/></label>
    <label className="field-label">Responsabilités dans l’équipe<textarea name="responsibilities" required maxLength={2000} rows={3} defaultValue={editingTeam?.responsibilities||''}/></label>
    {editingTeam&&<label className="field-label">Motif de la modification<textarea name="changeReason" required minLength={1} maxLength={2000} rows={2}/></label>}
    <div className="document-commands"><button className="button button-primary" disabled={!context.canWrite||(!editingTeam&&!availableMembers.length)}>{editingTeam?'Enregistrer la modification':'Ajouter à l’équipe'}</button><button type="button" className="button button-outline" onClick={()=>{setTeamForm(false);setEditingTeam(null);}}>Annuler</button></div>
   </fieldset></form></div></div>}
   {teamMembers.length?<div className="table-scroll"><table className="responsive-register" role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader">Personne</th><th role="columnheader">Rôle / statut</th><th role="columnheader">Expertise</th><th role="columnheader">Responsabilités</th><th role="columnheader">Suivi</th></tr></thead><tbody role="rowgroup">{teamMembers.map(member=><tr role="row" key={member.id}><td role="cell" data-label={"Personne"}>{member.memberName}</td><td role="cell" data-label={"Rôle / statut"}>{teamRoleLabel[member.role]}<br/>{member.status==='active'?'Actif':'Inactif'}</td><td role="cell" data-label={"Expertise"}>{member.expertise||'Non renseignée'}</td><td role="cell" data-label={"Responsabilités"}>{member.responsibilities}</td><td role="cell" data-label={"Suivi"}>{context.canWrite&&<button type="button" className="button button-outline" onClick={()=>{setEditingTeam(member);setTeamForm(true);}}>Modifier</button>} <button type="button" className="button button-outline" onClick={()=>historyFor===member.id?setHistoryFor(''):void showTeamHistory(member)}>{historyFor===member.id?'Fermer l’historique':'Historique'}</button></td></tr>)}</tbody></table></div>:<p>Aucune équipe n’est constituée sur ce site.</p>}
   {historyFor&&<div className="document-history"><h3>Historique des changements</h3><ul>{teamHistory.map(event=><li key={event.id}>{event.operation==='INSERT'?'Ajout':'Modification'} · {new Date(event.occurredAt).toLocaleString('fr-FR')} · {event.actorName}{event.operation==='UPDATE'&&event.after.change_reason?` · ${String(event.after.change_reason)}`:''}</li>)}</ul></div>}
  </section>
  {selected&&<section className="panel"><div className="module-header"><div><h2>{selected.code} · {selected.name} · v{selected.revision}</h2><p>{selected.siteName} · responsable : {selected.ownerName} · {selected.isCurrent?'version courante':'version historique'}</p></div>{context.canWrite&&selected.isCurrent&&<button type="button" className="button button-primary" onClick={()=>startRevision(selected)}>Créer une révision</button>}</div>
   {selected.description&&<p>{selected.description}</p>}<dl className="product-facts"><div><dt>Utilisation prévue</dt><dd>{selected.intendedUse}</dd></div><div><dt>Consommateurs visés</dt><dd>{selected.targetConsumers}</dd></div><div><dt>Allergènes</dt><dd>{selected.allergens||'Non renseignés'}</dd></div><div><dt>Emballage</dt><dd>{selected.packaging||'Non renseigné'}</dd></div><div><dt>Stockage</dt><dd>{selected.storageConditions}</dd></div><div><dt>Conservation</dt><dd>{selected.shelfLifeDays?`${selected.shelfLifeDays} jour(s)`:'Non renseignée'}</dd></div></dl>
   <h3>Diagramme de fabrication</h3><ol>{selected.processSteps.map((step,index)=><li key={`${index}-${step}`}>{step}</li>)}</ol>
   {history.length>1&&<><h3>Historique des versions</h3><ul>{history.map(item=><li key={item.id}><button type="button" className="button button-outline" onClick={()=>{setSelected(item);setForm(false);}}>{`v${item.revision} · ${new Date(item.createdAt).toLocaleDateString('fr-FR')}${item.isCurrent?' · courante':''}`}</button></li>)}</ul></>}
  </section>}
  {selected&&<FoodSafetyHazardsPanel context={context} product={{id:selected.id,siteId:selected.siteId,code:selected.code,name:selected.name,processSteps:selected.processSteps,isCurrent:selected.isCurrent}} initialHazardId={initialHazardId} onInitialHazardOpened={onInitialHazardOpened}/>}
  <FoodSafetyLotsPanel context={context} siteId={siteId}/>
  <FoodSafetyAssurancePanel context={context} siteId={siteId} initialLabPlanId={initialLabPlanId} initialLabResultId={initialLabResultId} initialPrerequisiteRecordId={initialPrerequisiteRecordId} onInitialLabOpened={onInitialLabOpened} onInitialPrerequisiteOpened={onInitialPrerequisiteOpened}/>
 </div>;
}
