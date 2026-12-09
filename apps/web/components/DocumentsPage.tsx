'use client';

import RecordWorkspace from './ui/RecordWorkspace';
import { RegisterPagination } from './ui/RegisterControls';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Clock3, FileText, Plus, Search, ShieldCheck, X } from 'lucide-react';
import type { DocumentCommand, DocumentDetail, DocumentEvent, DocumentStatus, DocumentSummary, WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import AttachmentsPanel from './AttachmentsPanel';
import DocumentDistribution from './DocumentDistribution';
import ActionDiscussion from './ActionDiscussion';
import GuidedForm, { WizardPage } from './ui/GuidedForm';
import { exportOfficialPdf } from '../lib/report-export';

const labels: Record<DocumentStatus,string> = { draft: 'Brouillon', in_review: 'En vérification', pending_approval: 'À approuver', published: 'Publié', rejected: 'À reprendre', archived: 'Archivé', withdrawn: 'Retiré' };
const message = (error: unknown) => error instanceof Error ? error.message : 'Une erreur est survenue.';

export default function DocumentsPage({ context,siteName,initialDocumentId,demo=false }: { context: WorkspaceContext; siteName: string; initialDocumentId?:string;demo?:boolean }) {
  const [demoActorId,setDemoActorId] = useState(context.actor.id);
  const workflowActorId = demo ? demoActorId : context.actor.id;
  const [documents,setDocuments] = useState<DocumentSummary[]>([]);
  const [page,setPage] = useState(0);
  const [total,setTotal] = useState(0);
  const [detail,setDetail] = useState<DocumentDetail | null>(null);
  const [selectedVersion,setSelectedVersion] = useState('');
  const [search,setSearch] = useState('');
  const [statusFilter,setStatusFilter] = useState('');
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);
  const [pending,setPending] = useState(false);
  const [fileBusy,setFileBusy] = useState(false);
  const [form,setForm] = useState<'create' | 'version' | null>(null);
  const [content,setContent] = useState('');
  const [draftSite,setDraftSite] = useState(context.sites.find(site=>site.name===siteName)?.id || context.sites[0]?.id || '');
  const [history,setHistory] = useState<DocumentEvent[] | null>(null);
  const [receipts,setReceipts] = useState<{items:{userId:string;userName:string|null;acknowledgedAt:string}[];total:number;offset:number}|null>(null);
  const [recordDiscussion,setRecordDiscussion] = useState(false);
  const selection = useRef(0);
  const listScope=useRef('');
  const tenant = context.tenant.id;
  listScope.current=`${tenant}|${siteName}|${search}|${page}`;
  const version = detail?.versions.find(item=>item.id===selectedVersion) || detail?.versions[0];
  const eligibleReviewers = (context.documentReviewers[form==='version' ? detail?.document.siteId || '' : draftSite] || []).filter(member=>member.id!==context.actor.id);
  const name = (id: string) => context.members.find(member=>member.id===id)?.name || 'Membre autorisé';
  const loadList = useCallback(async (signal?: AbortSignal) => {
    const scope=`${tenant}|${siteName}|${search}|${page}`;
    const params = new URLSearchParams({ search,limit: '25',offset: String(page*25) });
    const site = context.sites.find(item=>item.name===siteName);
    if (site) params.set('siteId',site.id);
    const result = await api<{ items: DocumentSummary[]; total: number }>(`documents?${params}`,tenant,{ signal });
    if (!signal?.aborted&&listScope.current===scope) { setDocuments(result.items);setTotal(result.total);if(page>0&&page*25>=result.total)setPage(Math.max(0,Math.ceil(result.total/25)-1)); }
  },[tenant,siteName,search,page,context.sites]);
  useEffect(()=>{
    const controller = new AbortController();
    setLoading(true); setError('');
    const timer = setTimeout(()=>{ void loadList(controller.signal).catch(e=>{ if (!controller.signal.aborted) setError(message(e)); }).finally(()=>{ if (!controller.signal.aborted) setLoading(false); }); },200);
    return ()=>{ clearTimeout(timer); controller.abort(); };
  },[loadList]);
  useEffect(()=>{ setContent(version?.content || ''); },[version?.id,version?.revision,version?.content]);
  useEffect(()=>{ selection.current++; setDetail(null); setHistory(null); setReceipts(null); setForm(null); setPage(0); },[siteName]);
  useEffect(()=>()=>{ selection.current++; },[]);

  async function openDocument(id: string) {
    const request = ++selection.current;
    setError(''); setHistory(null); setReceipts(null); setRecordDiscussion(false); setDetail(null);
    try {
      const saved = await api<DocumentDetail>(`documents/${id}`,tenant);
      if (request===selection.current) { setDetail(saved); setSelectedVersion(saved.versions[0]?.id || ''); }
    } catch (e) { if (request===selection.current) setError(message(e)); }
  }
  useEffect(()=>{if(initialDocumentId)void openDocument(initialDocumentId);},[initialDocumentId,tenant]);
  async function mutate(path: string,input: unknown,method='POST') {
    if (pending||fileBusy) return;
    const request=++selection.current;setPending(true); setError('');
    try {
      const saved = await api<DocumentDetail>(path,tenant,{ method,body: JSON.stringify(input) });
      if(request===selection.current){setDetail(saved);setSelectedVersion(saved.versions[0]?.id||'');setForm(null);setHistory(null);setReceipts(null);await loadList().catch(()=>setError('Enregistrement effectué. Actualisez la liste.'));}
    } catch (e) {
      if(request!==selection.current)return;
      if (detail) {
        try { const current=await api<DocumentDetail>(`documents/${detail.document.id}`,tenant); if(request===selection.current)setDetail(current); } catch {}
      }
      if(request===selection.current)setError(message(e));
    } finally { setPending(false); }
  }
  async function decide(command: DocumentCommand) {
    if (!detail || !version) return;
    let note: string | undefined;
    if (command==='reject') { note=window.prompt('Motif du retour à l’auteur :')?.trim(); if (!note) return; }
    else if (!window.confirm(command==='approve' ? 'J’approuve cette version et autorise sa publication sous mon identité.' : command==='verify' ? 'Je confirme avoir vérifié cette version.' : 'Soumettre cette version ? Son contenu sera figé.')) return;
    await mutate(`documents/${detail.document.id}/versions/${version.id}/decisions`,{ revision: version.revision,command,...(demo ? {demoActorId:workflowActorId} : {}),...(note ? { note } : {}) });
  }
  async function withdrawVersion(){
    if(!detail||!version||version.status!=='published')return;
    const reason=window.prompt('Motif du retrait de cette publication :')?.trim();if(!reason)return;
    await mutate(`documents/${detail.document.id}/versions/${version.id}/withdrawals`,{revision:version.revision,reason});
  }
  async function refreshFiles() {
    if(!detail)return;const id=detail.document.id,request=selection.current;
    const saved=await api<DocumentDetail>(`documents/${id}`,tenant);
    if(request===selection.current){setDetail(saved);await loadList();}
  }
  async function showHistory() {
    if (!detail) return;
    setError('');const request=selection.current;
    try { const events=await api<DocumentEvent[]>(`documents/${detail.document.id}/history`,tenant);if(request===selection.current)setHistory(events); }
    catch (e) { if(request===selection.current)setError(message(e)); }
  }

  async function showReceipts(offset=0) {
    if(!detail||!version)return;
    const request=selection.current;setPending(true);setError('');
    try {const result=await api<{items:{userId:string;userName:string|null;acknowledgedAt:string}[];total:number}>(`documents/${detail.document.id}/versions/${version.id}/acknowledgements?limit=25&offset=${offset}`,tenant);if(request===selection.current)setReceipts({...result,offset});}
    catch(e){if(request===selection.current)setError(message(e));}finally{setPending(false);}
  }

  return <div className="module-page documents-page">
    <div className="module-header"><div><div className="eyebrow"><span className="live-dot" /> SOCLE COMMUN · GESTION DOCUMENTAIRE</div><h1>Documents</h1><p className="welcome-sub">Une version maîtrisée, une décision tracée, une lecture confirmée.</p></div><button className="button button-primary" disabled={!context.canWrite || pending||fileBusy} onClick={()=>{ setDraftSite(context.sites.find(site=>site.name===siteName)?.id || context.sites[0]?.id || ''); setForm('create'); setError(''); }}><Plus size={15} /> Nouveau document</button></div>
    {fileBusy&&<p className="attachments-progress" role="status">Une opération sur les pièces jointes est en cours.</p>}
    {error && <div role="alert" className="document-error">{error}</div>}
    <RecordWorkspace recordId={detail?.document.id}>
      <section className="document-library" aria-label="Bibliothèque documentaire">
        <div className="pill-filter-bar" role="group" aria-label="Filtrer par état documentaire">
          {([['', 'Tous'], ['published', 'Publiés'], ['in_review', 'En revue'], ['pending_approval', 'En approbation'], ['draft', 'Brouillons']] as const).map(([val, label]) => (
            <button
              key={label}
              type="button"
              className={`pill-filter-chip ${(statusFilter || '') === val ? 'is-active' : ''}`}
              aria-pressed={(statusFilter || '') === val}
              onClick={() => setStatusFilter(val)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="register-filter-bar">
          <label className="register-search">Rechercher<input type="search" placeholder="Code ou titre du document" value={search} onChange={event => {setSearch(event.target.value);setPage(0);}} /></label>
        </div>
        {loading ? <p className="register-message" role="status">Chargement des documents…</p> : documents.filter(doc => !statusFilter || doc.status === statusFilter).length ? <ul className="library-records">
          {documents.filter(doc => !statusFilter || doc.status === statusFilter).map(document => <li key={document.id}><button type="button" className="library-record" data-record-id={document.id} aria-current={detail?.document.id === document.id ? 'true' : undefined} disabled={pending || fileBusy} onClick={() => {if (detail?.document.id !== document.id) void openDocument(document.id);}}>
            <FileText size={20} aria-hidden="true" />
            <span><small>{document.code}</small><strong>{document.title}</strong><small>{document.siteName}</small></span>
            <span className="record-status">{labels[document.status]}</span>
          </button></li>)}
        </ul> : <p className="register-message">Aucun document accessible dans ce périmètre.</p>}
        <RegisterPagination total={total} page={page} size={25} busy={loading || pending || fileBusy} onChange={setPage} />
      </section>
      <section className="panel document-detail" aria-label="Contenu du document">
        {!detail || !version ? <div className="document-start"><FileText size={32} /><h2>Votre référentiel documentaire</h2><p>Sélectionnez un document ou créez un premier brouillon pour démarrer son circuit de validation.</p><div className="document-flow">Rédaction <span>→</span> Vérification <span>→</span> Approbation <span>→</span> Diffusion</div></div> : <>
          <div className="document-title"><div><span className="section-kicker">{detail.document.code} · {detail.document.siteName}</span><h2>{detail.document.title}</h2></div><button className="button" disabled={pending||fileBusy || !context.canWrite || !['published','rejected'].includes(detail.versions[0].status) || detail.versions[0].number!==detail.document.lastVersion} onClick={()=>setForm('version')}><Plus size={14} /> Nouvelle version</button></div>
          {demo && <label className="field-label demo-document-role">Personne simulée pour la décision
            <select value={demoActorId} onChange={event=>setDemoActorId(event.target.value)} disabled={pending||fileBusy}>
              {context.members.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}
            </select>
          </label>}
          <div className="version-bar"><label>Version <select value={version.id} disabled={pending||fileBusy} onChange={e=>{ selection.current++; setSelectedVersion(e.target.value); setHistory(null); setReceipts(null); }}>{detail.versions.map(item=><option key={item.id} value={item.id}>v{item.number} · {labels[item.status]}</option>)}</select></label><span className={`document-status status-${version.status}`}>{labels[version.status]}</span></div>
          <div className="document-people"><span>Auteur <b>{name(version.authorId)}</b></span><span>Vérificateur <b>{name(version.reviewerId)}</b></span><span>Approbateur <b>{name(version.approverId)}</b></span></div>
          {version.status==='draft' && version.authorId===context.actor.id && context.canWrite ? <label className="field-label">Contenu du brouillon<textarea maxLength={15000} rows={15} value={content} onChange={e=>setContent(e.target.value)} disabled={pending||fileBusy} /></label> : <pre className="document-content">{version.content}</pre>}
          {version.decisionNote && <div className="document-decision-note"><b>Commentaire de décision</b><p>{version.decisionNote}</p></div>}
          <div className="document-commands">
            {context.canWrite && version.status==='draft' && version.authorId===workflowActorId && <><button className="button" disabled={pending||fileBusy || content.trim()===version.content || !content.trim()} onClick={()=>void mutate(`documents/${detail.document.id}/versions/${version.id}`,{ revision: version.revision,content },'PATCH')}>Enregistrer</button><button className="button button-primary" disabled={pending||fileBusy || content.trim()!==version.content} onClick={()=>void decide('submit')}>Soumettre pour vérification</button></>}
            {context.canWrite && version.status==='in_review' && version.reviewerId===workflowActorId && <><button className="button" disabled={pending||fileBusy} onClick={()=>void decide('reject')}>Retourner à l’auteur</button><button className="button button-primary" disabled={pending||fileBusy} onClick={()=>void decide('verify')}><Check size={14} /> Vérifier</button></>}
            {context.canWrite && version.status==='pending_approval' && version.approverId===workflowActorId && <><button className="button" disabled={pending||fileBusy} onClick={()=>void decide('reject')}>Retourner à l’auteur</button><button className="button button-primary" disabled={pending||fileBusy} onClick={()=>void decide('approve')}><ShieldCheck size={14} /> Approuver et publier</button></>}
            {version.status==='published' && <button className="button button-primary" disabled={pending||fileBusy || version.acknowledged} onClick={()=>{ if(window.confirm('Je confirme avoir pris connaissance de cette version.')) void mutate(`documents/${detail.document.id}/versions/${version.id}/acknowledgements`,{}); }}><Check size={14} /> {version.acknowledged ? 'Lecture confirmée' : 'Confirmer ma lecture'}</button>}
          </div>
          <details className="document-secondary">
            <summary>Suivi, historique et retrait</summary>
            <div className="document-commands">
            {context.canWrite&&version.status==='published'&&<button className="button button-outline" disabled={pending||fileBusy} onClick={()=>void withdrawVersion()}>Retirer la publication</button>}
            {context.canWrite&&['published','archived'].includes(version.status)&&<button className="button" disabled={pending||fileBusy} onClick={()=>void showReceipts()}>Lectures confirmées</button>}
            <button className="button button-outline" disabled={pending||fileBusy} onClick={()=>setRecordDiscussion(true)}>Commentaires du document</button>
            <button className="button" disabled={pending||fileBusy} onClick={()=>void showHistory()}><Clock3 size={14} /> Historique</button>
            <button className="button button-outline" type="button" onClick={()=>exportOfficialPdf({
              title: `${detail.document.code} — ${detail.document.title}`,
              subtitle: `Version v${version.number} · ${labels[version.status]}`,
              organization: context.tenant.name,
              site: detail.document.siteName,
              reference: `${detail.document.code}-v${version.number}`,
              kpis: [
                { label: 'Auteur', value: name(version.authorId) },
                { label: 'Vérificateur', value: name(version.reviewerId) },
                { label: 'Approbateur', value: name(version.approverId) },
                { label: 'Statut', value: labels[version.status] },
              ],
              sections: [
                { heading: 'Contenu maîtrisé', paragraphs: version.content.split('\n').filter(Boolean) },
                { heading: 'Certificat de signature & empreintes', bullets: [
                  `Empreinte SHA-256 contenu : ${version.contentSha256}`,
                  `Empreinte SHA-256 pièces jointes : ${version.attachmentsSha256}`,
                  ...(version.reviewedAt ? [`Vérifié par ${name(version.reviewerId)} le ${new Date(version.reviewedAt).toLocaleString('fr-FR')}`] : []),
                  ...(version.approvedAt ? [`Signé électroniquement par ${name(version.approverId)} le ${new Date(version.approvedAt).toLocaleString('fr-FR')}`] : []),
                ] },
              ],
            })}><FileText size={14} /> Exporter PDF officiel</button>
            </div>
          </details>
          <AttachmentsPanel key={version.id} tenantId={tenant} parentType="document_version" parentId={version.id} disabled={pending||content.trim()!==version.content} onChanged={refreshFiles} onBusyChange={setFileBusy}/>
          {version.status==='draft'&&content.trim()!==version.content&&<p className="attachments-hint">Enregistrez le contenu avant de gérer les pièces jointes.</p>}
          {version.approvedAt && (
            <div className="esign-certificate" role="note" aria-label="Certificat de signature électronique">
              <ShieldCheck size={18} aria-hidden="true" />
              <div>
                <strong>Certificat de signature électronique · Approbation tracée</strong>
                <span>
                  Signé par <b>{name(version.approverId)}</b> le {new Date(version.approvedAt).toLocaleString('fr-FR')} · Empreinte SHA-256 : <code>{String(version.contentSha256).slice(0, 24)}…</code>
                </span>
              </div>
            </div>
          )}
          <details className="document-secondary">
            <summary>Traçabilité de cette version</summary>
            <dl className="document-evidence-grid">
              <div><dt>Empreinte du contenu</dt><dd><code>{version.contentSha256}</code></dd></div>
              <div><dt>Empreinte des pièces jointes</dt><dd><code>{version.attachmentsSha256}</code></dd></div>
              {version.reviewedAt && <div><dt>Vérifié le</dt><dd>{new Date(version.reviewedAt).toLocaleString('fr-FR')}</dd></div>}
              {version.approvedAt && <div><dt>Approuvé le</dt><dd>{new Date(version.approvedAt).toLocaleString('fr-FR')}</dd></div>}
            </dl>
          </details>
          {context.canWrite&&['published','archived'].includes(version.status)&&<DocumentDistribution key={`${version.id}-${version.acknowledged}`} context={context} documentId={detail.document.id} versionId={version.id} published={version.status==='published'}/>}
          {receipts&&<div className="document-history"><h3>Lectures confirmées · {receipts.total}</h3><p>Confirmations reçues pour cette version. Ce relevé ne définit pas de destinataires obligatoires.</p>{receipts.items.map(item=><div key={item.userId}><b>{item.userName||'Compte non actif'}</b><span>{new Date(item.acknowledgedAt).toLocaleString('fr-FR')}</span></div>)}<div className="pagination"><button type="button" className="button button-outline" disabled={pending||receipts.offset===0} onClick={()=>void showReceipts(Math.max(0,receipts.offset-25))}>Précédent</button><button type="button" className="button button-outline" disabled={pending||receipts.offset+25>=receipts.total} onClick={()=>void showReceipts(receipts.offset+25)}>Suivant</button></div></div>}
          {history && <div className="document-history"><h3>Historique des versions</h3>{history.length ? history.map(event=><div key={event.id}><b>{event.operation==='INSERT' ? 'Version créée' : `${labels[event.before?.status as DocumentStatus] || 'Brouillon'} → ${labels[event.after.status as DocumentStatus] || 'Brouillon'}`}</b><span>{name(event.actorId)} · {new Date(event.occurredAt).toLocaleString('fr-FR')}</span></div>) : <p>Aucun événement accessible.</p>}</div>}
        </>}
      </section>
    </RecordWorkspace>
    {form && <div className="modal-backdrop"><GuidedForm className="modal document-form" title={form==='create'?'Nouveau document':'Nouvelle version'} description="Préparez le contenu puis choisissez les personnes chargées de la revue et de l’approbation." busy={pending||fileBusy} error={error} onCancel={()=>setForm(null)} submitLabel="Créer le brouillon" submittingLabel="Enregistrement…" onSubmit={e=>{
      e.preventDefault(); const values=new FormData(e.currentTarget);
      const input={ content:String(values.get('content')),reviewerId:String(values.get('reviewerId')),approverId:String(values.get('approverId')) };
      if (form==='create') void mutate('documents',{ ...input,code:String(values.get('code')),title:String(values.get('title')),siteId:String(values.get('siteId')) });
      else if(detail) void mutate(`documents/${detail.document.id}/versions`,{ ...input,expectedLastVersion:detail.document.lastVersion });
    }}>
      {form==='create'&&<WizardPage title="Identification" description="Attribuez une référence et rattachez le document au bon site.">
        <div className="section-kicker">GESTION DOCUMENTAIRE</div>
        <div className="field-pair"><label className="field-label">Code<input name="code" required maxLength={50} pattern="[A-Z0-9][A-Z0-9._\-]*" placeholder="PRO-QUA-001"/></label><label className="field-label">Site<select name="siteId" required value={draftSite} onChange={e=>setDraftSite(e.target.value)}>{context.sites.map(site=><option key={site.id} value={site.id}>{site.name}</option>)}</select></label></div>
        <label className="field-label">Titre<input name="title" required maxLength={200}/></label>
      </WizardPage>}
      <WizardPage title="Revue et approbation" description="Choisissez deux responsables habilités, différents de l’auteur et l’un de l’autre.">
        {form==='version'&&<p className="attachments-hint">Les pièces jointes doivent être ajoutées à cette nouvelle version avant sa soumission.</p>}
        {error&&<p className="document-error" role="alert">{error}</p>}
        <div className="field-pair"><label className="field-label">Vérificateur<select key={`review-${draftSite}-${form}`} required name="reviewerId" defaultValue=""><option value="" disabled>Choisir</option>{eligibleReviewers.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select></label><label className="field-label">Approbateur<select key={`approve-${draftSite}-${form}`} required name="approverId" defaultValue=""><option value="" disabled>Choisir</option>{eligibleReviewers.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select></label></div>
      </WizardPage>
      <WizardPage title="Contenu" description="Rédigez le contenu du brouillon. Vous pourrez ajouter les pièces justificatives après sa création.">
        <label className="field-label">Contenu texte<textarea name="content" required maxLength={15000} rows={8} defaultValue={form==='version'?version?.content:''}/></label>
      </WizardPage>
    </GuidedForm></div>}
    {recordDiscussion&&detail&&<ActionDiscussion key={`document-${detail.document.id}`} context={context} actionId={detail.document.id} targetType="document" title={detail.document.title} onClose={()=>setRecordDiscussion(false)}/>}
  </div>;
}
