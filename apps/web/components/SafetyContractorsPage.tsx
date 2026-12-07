'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, CheckCircle2, FileText, Plus, RefreshCw, ShieldAlert } from 'lucide-react';
import type { DocumentDetail, DocumentList, SafetyContractor, SafetyContractorList, WorkspaceContext } from '@sentinelle/contracts';
import { BottomDrawer } from './ui/BottomDrawer';
import { RegisterPagination } from './ui/RegisterControls';
import { StatusBadge, statusTone } from './ui/StatusBadge';
import { api } from '../lib/use-workspace';

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'Le registre des entreprises extérieures est indisponible.';

const STATUS_LABEL: Record<string, string> = {
  pending: 'À évaluer',
  approved: 'Approuvée',
  conditional: 'Approuvée sous conditions',
  suspended: 'Suspendue',
};

const RISK_LABEL: Record<string, string> = {
  low: 'Faible',
  medium: 'Modéré',
  high: 'Élevé',
};

export default function SafetyContractorsPage({
  context,
  siteName,
  onDocuments,
}: {
  context: WorkspaceContext;
  siteName: string;
  onDocuments: () => void;
}) {
  const siteId = context.sites.find((s) => s.name === siteName)?.id || context.sites[0]?.id || '';
  const tenant = context.tenant.id;
  const documentRequest = useRef(0);
  const [items, setItems] = useState<SafetyContractor[]>([]);
  const [listTotal, setListTotal] = useState(0);
  const [summary, setSummary] = useState({ current: 0, pending: 0, expiring: 0, expired: 0 });
  const [docs, setDocs] = useState<DocumentList['items']>([]);
  const [versions, setVersions] = useState<DocumentDetail['versions']>([]);
  const [documentId, setDocumentId] = useState('');
  const [versionId, setVersionId] = useState('');
  const [form, setForm] = useState(false);
  const [prior, setPrior] = useState<SafetyContractor | null>(null);
  const [decision, setDecision] = useState<{
    row: SafetyContractor;
    status: 'approved' | 'conditional' | 'suspended';
  } | null>(null);
  const [search, setSearch] = useState('');
  const [documentSearch, setDocumentSearch] = useState('');
  const [page, setPage] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        const r = await api<SafetyContractorList>(
          `safety-contractors?siteId=${encodeURIComponent(siteId)}&search=${encodeURIComponent(search)}&limit=25&offset=${page * 25}`,
          tenant,
          { signal },
        );
        setItems(r.items);
        setListTotal(r.total);
        setSummary({ current: r.current, pending: r.pending, expiring: r.expiring, expired: r.expired });
        setError('');
      } catch (e) {
        if (!signal.aborted) setError(errorText(e));
      }
    },
    [siteId, tenant, search, page],
  );

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load, reload]);

  useEffect(() => {
    if (!form) return;
    const c = new AbortController();
    void api<DocumentList>(
      `documents?siteId=${encodeURIComponent(siteId)}&search=${encodeURIComponent(documentSearch)}&limit=100`,
      tenant,
      { signal: c.signal },
    )
      .then((d) => {
        if (!c.signal.aborted) setDocs(d.items);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(errorText(e));
      });
    return () => c.abort();
  }, [form, siteId, tenant, documentSearch, reload]);

  async function chooseDocument(id: string) {
    const request = ++documentRequest.current;
    setDocumentId(id);
    setVersionId('');
    setVersions([]);
    if (!id) return;
    try {
      const d = await api<DocumentDetail>(`documents/${id}`, tenant);
      if (request !== documentRequest.current) return;
      const rows = d.versions.filter((v) => v.status === 'published' || v.status === 'archived');
      setVersions(rows);
      setVersionId(rows[0]?.id || '');
    } catch (e) {
      if (request === documentRequest.current) setError(errorText(e));
    }
  }

  function openForm(row?: SafetyContractor) {
    setPrior(row || null);
    setForm(true);
    setDocumentSearch('');
    setDocumentId('');
    setVersionId('');
    setVersions([]);
    if (row) void chooseDocument(row.evidenceDocumentId);
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api('safety-contractors', tenant, {
        method: 'POST',
        body: JSON.stringify({
          siteId,
          contractorCode: f.get('contractorCode'),
          companyName: f.get('companyName'),
          registrationReference: f.get('registrationReference'),
          serviceScope: f.get('serviceScope'),
          riskLevel: f.get('riskLevel'),
          insuranceProvider: f.get('insuranceProvider'),
          insuranceReference: f.get('insuranceReference'),
          insuranceValidUntil: f.get('insuranceValidUntil'),
          safetyQualification: f.get('safetyQualification'),
          evidenceDocumentId: documentId,
          evidenceVersionId: versionId,
          ownerId: f.get('ownerId'),
          reviewOn: f.get('reviewOn'),
          ...(prior ? { supersedesId: prior.id } : {}),
        }),
      });
      setForm(false);
      setPrior(null);
      setPage(0);
      setReload((x) => x + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function evaluate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!decision) return;
    const decisionReason = String(new FormData(e.currentTarget).get('decisionReason') || '').trim();
    if (!decisionReason) return;
    setBusy(true);
    setError('');
    try {
      await api(`safety-contractors/${decision.row.id}/evaluate`, tenant, {
        method: 'POST',
        body: JSON.stringify({ status: decision.status, decisionReason }),
      });
      setDecision(null);
      setReload((x) => x + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const current = items.filter((x) => x.isCurrent);
  const availableDocs = [
    ...docs,
    ...(documentId && !docs.some((d) => d.id === documentId)
      ? [
          {
            id: documentId,
            code: prior?.evidenceDocumentCode || 'Document lié',
            title: '(document sélectionné)',
            status: 'archived',
          } as DocumentList['items'][number],
        ]
      : []),
  ].filter((d) => d.status === 'published' || d.status === 'archived');

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <div className="eyebrow">ENTREPRISES EXTÉRIEURES · ISO 45001</div>
          <h1>Évaluation des prestataires</h1>
          <p>Suivez périmètre des interventions, assurance, qualification sécurité et preuves documentaires.</p>
        </div>
        {context.canWrite && (
          <button className="button button-primary" onClick={() => openForm()}>
            <Plus size={16} aria-hidden="true" /> Enregistrer une entreprise
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}

      <div className="stats-grid">
        <article className="panel">
          <b>{summary.current}</b>
          <span>Dossiers courants</span>
        </article>
        <article className="panel">
          <b>{summary.pending}</b>
          <span>À évaluer</span>
        </article>
        <article className="panel">
          <b>{summary.expiring}</b>
          <span>Assurance sous 30 jours</span>
        </article>
        <article className="panel">
          <b>{summary.expired}</b>
          <span>Assurance échue</span>
        </article>
      </div>

      <label className="field-label">
        Rechercher une entreprise
        <input
          value={search}
          maxLength={200}
          placeholder="Code, raison sociale ou périmètre…"
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
      </label>

      <section className="panel">
        <div className="section-title-row">
          <h2>
            <Building2 size={18} aria-hidden="true" /> Entreprises extérieures · {summary.current}
          </h2>
        </div>
        {current.length ? (
          <div className="table-scroll">
            <table className="responsive-register" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader">Entreprise</th>
                  <th role="columnheader">Périmètre / risque</th>
                  <th role="columnheader">Assurance</th>
                  <th role="columnheader">Qualification sécurité</th>
                  <th role="columnheader">Preuve</th>
                  <th role="columnheader">État / responsable</th>
                  <th role="columnheader">Actions</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {current.map((x) => (
                  <tr role="row" key={x.id}>
                    <td role="cell" data-label="Entreprise">
                      <strong>{x.companyName}</strong>
                      <br />
                      <small>
                        {x.contractorCode} · {x.registrationReference}
                      </small>
                    </td>
                    <td role="cell" data-label="Périmètre / risque">
                      {x.serviceScope}
                      <br />
                      <StatusBadge tone={statusTone(x.riskLevel)} label={`Risque : ${RISK_LABEL[x.riskLevel] || x.riskLevel}`} />
                    </td>
                    <td role="cell" data-label="Assurance">
                      {x.insuranceProvider} · {x.insuranceReference}
                      <br />
                      <small>Valide jusqu’au {x.insuranceValidUntil}</small>
                    </td>
                    <td role="cell" data-label="Qualification sécurité">
                      {x.safetyQualification}
                    </td>
                    <td role="cell" data-label="Preuve">
                      <button className="button button-outline" type="button" onClick={onDocuments}>
                        <FileText size={14} aria-hidden="true" /> {x.evidenceDocumentCode} · v{x.evidenceVersion}
                      </button>
                    </td>
                    <td role="cell" data-label="État / responsable">
                      <StatusBadge tone={statusTone(x.status)} label={STATUS_LABEL[x.status] || x.status} />
                      <br />
                      <small>
                        {x.ownerName} · revue {x.reviewOn}
                      </small>
                      {x.decisionReason && (
                        <>
                          <br />
                          <small>{x.decisionReason}</small>
                        </>
                      )}
                    </td>
                    <td role="cell" data-label="Actions">
                      <div className="document-commands">
                        {x.status === 'pending' && context.canWrite && x.createdBy !== context.actor.id && (
                          <>
                            <button
                              className="button button-primary"
                              disabled={busy}
                              onClick={() => setDecision({ row: x, status: 'approved' })}
                            >
                              <CheckCircle2 size={14} aria-hidden="true" /> Approuver
                            </button>
                            <button
                              className="button button-outline"
                              disabled={busy}
                              onClick={() => setDecision({ row: x, status: 'conditional' })}
                            >
                              Conditionner
                            </button>
                            <button
                              className="button button-outline"
                              disabled={busy}
                              onClick={() => setDecision({ row: x, status: 'suspended' })}
                            >
                              <ShieldAlert size={14} aria-hidden="true" /> Refuser / suspendre
                            </button>
                          </>
                        )}
                        {context.canWrite && (
                          <button className="button button-outline" disabled={busy} onClick={() => openForm(x)}>
                            <RefreshCw size={14} aria-hidden="true" /> Nouvelle révision
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>{search ? 'Aucune entreprise ne correspond à cette recherche.' : 'Aucune entreprise enregistrée sur ce site.'}</p>
        )}
      </section>

      <p className="document-history">
        Seules les entreprises approuvées ou approuvées sous conditions, avec assurance valide pour toute la durée prévue,
        peuvent être liées à une nouvelle visite.
      </p>
      <RegisterPagination total={listTotal} page={page} size={25} busy={busy} onChange={setPage} />

      <BottomDrawer
        open={form}
        onClose={() => {
          setForm(false);
          setPrior(null);
        }}
        title={prior ? 'Réviser le dossier prestataire' : 'Nouvelle entreprise extérieure'}
        subtitle="La soumission crée un dossier en attente. Un autre responsable doit l’évaluer."
        icon={<Building2 size={20} />}
      >
        <form className="audit-plan-form" onSubmit={(e) => void save(e)}>
          <fieldset disabled={busy}>
            <div className="field-pair">
              <label className="field-label">
                Code entreprise
                <input name="contractorCode" required maxLength={100} defaultValue={prior?.contractorCode} />
              </label>
              <label className="field-label">
                Raison sociale
                <input name="companyName" required maxLength={300} defaultValue={prior?.companyName} />
              </label>
            </div>
            <div className="field-pair">
              <label className="field-label">
                Référence d’enregistrement
                <input name="registrationReference" maxLength={200} defaultValue={prior?.registrationReference} />
              </label>
              <label className="field-label">
                Niveau de risque
                <select name="riskLevel" defaultValue={prior?.riskLevel || 'medium'}>
                  <option value="low">Faible</option>
                  <option value="medium">Modéré</option>
                  <option value="high">Élevé</option>
                </select>
              </label>
            </div>
            <label className="field-label">
              Périmètre de services
              <textarea name="serviceScope" required maxLength={2000} defaultValue={prior?.serviceScope} />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Assureur
                <input name="insuranceProvider" required maxLength={300} defaultValue={prior?.insuranceProvider} />
              </label>
              <label className="field-label">
                Police d’assurance
                <input name="insuranceReference" required maxLength={300} defaultValue={prior?.insuranceReference} />
              </label>
            </div>
            <div className="field-pair">
              <label className="field-label">
                Assurance valide jusqu’au
                <input name="insuranceValidUntil" type="date" required defaultValue={prior?.insuranceValidUntil} />
              </label>
              <label className="field-label">
                Prochaine revue (avant l’échéance)
                <input name="reviewOn" type="date" required defaultValue={prior?.reviewOn} />
              </label>
            </div>
            <label className="field-label">
              Qualification / exigences de sécurité
              <textarea name="safetyQualification" required maxLength={2000} defaultValue={prior?.safetyQualification} />
            </label>
            <label className="field-label">
              Rechercher un document par code ou intitulé
              <input value={documentSearch} maxLength={200} onChange={(e) => setDocumentSearch(e.target.value)} />
            </label>
            {availableDocs.length === 0 && (
              <p className="attachments-hint">
                Aucun document publié ou archivé trouvé.{' '}
                <button type="button" className="button button-outline" onClick={onDocuments}>
                  Ouvrir Documents
                </button>
              </p>
            )}
            <label className="field-label">
              Preuve publiée dans Documents
              <select required value={documentId} onChange={(e) => void chooseDocument(e.target.value)}>
                <option value="">Choisir la preuve…</option>
                {availableDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} · {d.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Version de la preuve
              <select required value={versionId} onChange={(e) => setVersionId(e.target.value)}>
                <option value="">Choisir une version…</option>
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.number} · {v.status}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Responsable interne
              <select name="ownerId" defaultValue={prior?.ownerId || context.actor.id}>
                {context.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="bottom-drawer-actions">
              <button
                className="button button-outline"
                type="button"
                onClick={() => {
                  setForm(false);
                  setPrior(null);
                }}
              >
                Annuler
              </button>
              <button className="button button-primary" disabled={availableDocs.length === 0}>
                Enregistrer le dossier
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={Boolean(decision)}
        onClose={() => setDecision(null)}
        title={
          decision
            ? decision.status === 'approved'
              ? `Approuver ${decision.row.companyName}`
              : decision.status === 'conditional'
                ? `Approuver sous conditions · ${decision.row.companyName}`
                : `Suspendre ${decision.row.companyName}`
            : ''
        }
        icon={decision?.status === 'suspended' ? <ShieldAlert size={20} /> : <CheckCircle2 size={20} />}
      >
        {decision && (
          <form className="audit-plan-form" onSubmit={(e) => void evaluate(e)}>
            <fieldset disabled={busy}>
              <label className="field-label">
                {decision.status === 'approved'
                  ? 'Motif et critères vérifiés'
                  : decision.status === 'conditional'
                    ? 'Conditions obligatoires de maintien'
                    : 'Motif du refus ou de la suspension'}
                <textarea name="decisionReason" required minLength={3} maxLength={2000} rows={4} />
              </label>
              <div className="bottom-drawer-actions">
                <button type="button" className="button button-outline" onClick={() => setDecision(null)}>
                  Annuler
                </button>
                <button className="button button-primary">Enregistrer la décision</button>
              </div>
            </fieldset>
          </form>
        )}
      </BottomDrawer>
    </div>
  );
}
