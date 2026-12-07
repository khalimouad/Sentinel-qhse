'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, FlaskConical, Plus, RefreshCw } from 'lucide-react';
import type { DocumentDetail, DocumentList, SafetySdsList, SafetySdsRecord, WorkspaceContext } from '@sentinelle/contracts';
import { BottomDrawer } from './ui/BottomDrawer';
import { RegisterPagination } from './ui/RegisterControls';
import { StatusBadge, statusTone } from './ui/StatusBadge';
import { api } from '../lib/use-workspace';

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'Le registre FDS est indisponible.';

const STATUS_LABEL: Record<string, string> = {
  current: 'À jour',
  due_soon: 'À réviser sous 30 jours',
  overdue: 'Révision échue',
};

export default function SafetySdsPage({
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
  const [items, setItems] = useState<SafetySdsRecord[]>([]);
  const [summary, setSummary] = useState({ total: 0, current: 0, dueSoon: 0, overdue: 0 });
  const [docs, setDocs] = useState<DocumentList['items']>([]);
  const [documentSearch, setDocumentSearch] = useState('');
  const [versions, setVersions] = useState<DocumentDetail['versions']>([]);
  const [selectedDoc, setSelectedDoc] = useState('');
  const [selectedVersion, setSelectedVersion] = useState('');
  const [supersedes, setSupersedes] = useState<SafetySdsRecord | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [form, setForm] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        const r = await api<SafetySdsList>(
          `safety-sds?siteId=${encodeURIComponent(siteId)}&search=${encodeURIComponent(search)}&limit=25&offset=${page * 25}`,
          tenant,
          { signal },
        );
        setItems(r.items);
        setSummary({ total: r.total, current: r.current, dueSoon: r.dueSoon, overdue: r.overdue });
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

  async function chooseDocument(id: string, preferred = '') {
    const request = ++documentRequest.current;
    setSelectedDoc(id);
    setSelectedVersion('');
    setVersions([]);
    if (!id) return;
    try {
      const d = await api<DocumentDetail>(`documents/${id}`, tenant);
      if (request !== documentRequest.current) return;
      const available = d.versions.filter((v) => v.status === 'published' || v.status === 'archived');
      setVersions(available);
      setSelectedVersion(available.some((v) => v.id === preferred) ? preferred : available[0]?.id || '');
    } catch (e) {
      if (request === documentRequest.current) setError(errorText(e));
    }
  }

  function openForm(row?: SafetySdsRecord) {
    setDocumentSearch('');
    setSupersedes(row || null);
    setSelectedDoc('');
    setSelectedVersion('');
    setVersions([]);
    setForm(true);
    if (row) void chooseDocument(row.documentId, row.documentVersionId);
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api('safety-sds', tenant, {
        method: 'POST',
        body: JSON.stringify({
          siteId,
          productCode: f.get('productCode'),
          productName: f.get('productName'),
          supplier: f.get('supplier'),
          storageLocation: f.get('storageLocation'),
          hazardSummary: f.get('hazardSummary'),
          sdsRevision: f.get('sdsRevision'),
          documentId: selectedDoc,
          documentVersionId: selectedVersion,
          issuedOn: f.get('issuedOn'),
          reviewDueOn: f.get('reviewDueOn'),
          ownerId: f.get('ownerId'),
          evidenceReference: f.get('evidenceReference'),
          ...(supersedes ? { supersedesId: supersedes.id } : {}),
        }),
      });
      setForm(false);
      setSupersedes(null);
      setPage(0);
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
    ...(selectedDoc && !docs.some((d) => d.id === selectedDoc)
      ? [
          {
            id: selectedDoc,
            code: supersedes?.documentCode || 'Document lié',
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
          <div className="eyebrow">SANTÉ ET SÉCURITÉ AU TRAVAIL · ISO 45001</div>
          <h1>Fiches de données de sécurité</h1>
          <p>Registre des produits, dangers, emplacements et versions FDS contrôlées par le circuit documentaire.</p>
        </div>
        {context.canWrite && (
          <button className="button button-primary" onClick={() => openForm()}>
            <Plus size={16} aria-hidden="true" /> Enregistrer une FDS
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
          <span>FDS en vigueur</span>
        </article>
        <article className="panel">
          <b>{summary.dueSoon}</b>
          <span>Révision sous 30 jours</span>
        </article>
        <article className="panel">
          <b>{summary.overdue}</b>
          <span>Révision échue</span>
        </article>
      </div>

      <label className="field-label">
        Rechercher une FDS
        <input
          value={search}
          maxLength={200}
          placeholder="Produit, code, fournisseur ou emplacement…"
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
      </label>

      <section className="panel">
        <div className="section-title-row">
          <h2>
            <FlaskConical size={18} aria-hidden="true" /> Registre courant · {summary.current}
          </h2>
        </div>
        {current.length ? (
          <div className="table-scroll">
            <table className="responsive-register" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader">Produit / code</th>
                  <th role="columnheader">Fournisseur</th>
                  <th role="columnheader">Dangers</th>
                  <th role="columnheader">Stockage</th>
                  <th role="columnheader">FDS liée</th>
                  <th role="columnheader">Révision</th>
                  <th role="columnheader">État</th>
                  <th role="columnheader">Actions</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {current.map((x) => (
                  <tr role="row" key={x.id}>
                    <td role="cell" data-label="Produit / code">
                      <strong>{x.productName}</strong>
                      <br />
                      <small>{x.productCode}</small>
                    </td>
                    <td role="cell" data-label="Fournisseur">
                      {x.supplier}
                    </td>
                    <td role="cell" data-label="Dangers">
                      {x.hazardSummary}
                    </td>
                    <td role="cell" data-label="Stockage">
                      {x.storageLocation}
                    </td>
                    <td role="cell" data-label="FDS liée">
                      <button type="button" className="button button-outline" onClick={onDocuments}>
                        <FileText size={14} aria-hidden="true" /> {x.documentCode} · v{x.documentVersion}
                      </button>
                    </td>
                    <td role="cell" data-label="Révision">
                      {x.sdsRevision}
                      <br />
                      <small>
                        À revoir le {x.reviewDueOn} · {x.ownerName}
                      </small>
                    </td>
                    <td role="cell" data-label="État">
                      <StatusBadge tone={statusTone(x.reviewStatus)} label={STATUS_LABEL[x.reviewStatus] || x.reviewStatus} />
                    </td>
                    <td role="cell" data-label="Actions">
                      {context.canWrite && (
                        <button className="button button-outline" onClick={() => openForm(x)}>
                          <RefreshCw size={14} aria-hidden="true" /> Nouvelle version
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>
            {search
              ? 'Aucune version courante ne correspond à cette recherche.'
              : 'Aucune FDS enregistrée pour ce site. Créez ou publiez d’abord sa version dans le registre documentaire.'}
          </p>
        )}
      </section>

      <details className="panel workflow-history">
        <summary>Historique des versions · {Math.max(0, summary.total - summary.current)}</summary>
        {items
          .filter((x) => !x.isCurrent)
          .map((x) => (
            <p key={x.id} className="document-history">
              {x.productCode} · {x.productName} · FDS {x.sdsRevision} · document {x.documentCode} v{x.documentVersion} ·
              remplacée par la révision {x.revision + 1}
            </p>
          ))}
      </details>

      <RegisterPagination total={summary.total} page={page} size={25} busy={busy} onChange={setPage} />

      <BottomDrawer
        open={form}
        onClose={() => {
          setForm(false);
          setSupersedes(null);
        }}
        title={supersedes ? 'Nouvelle version FDS' : 'Nouvelle fiche de sécurité'}
        subtitle="Associez une version publiée du registre documentaire pour garantir la traçabilité."
        icon={<FlaskConical size={20} />}
      >
        <form className="audit-plan-form" onSubmit={(e) => void save(e)}>
          <fieldset disabled={busy}>
            <div className="field-pair">
              <label className="field-label">
                Code produit
                <input name="productCode" required maxLength={100} defaultValue={supersedes?.productCode} />
              </label>
              <label className="field-label">
                Produit
                <input name="productName" required maxLength={300} defaultValue={supersedes?.productName} />
              </label>
            </div>
            <div className="field-pair">
              <label className="field-label">
                Fournisseur
                <input name="supplier" required maxLength={300} defaultValue={supersedes?.supplier} />
              </label>
              <label className="field-label">
                Emplacement de stockage
                <input name="storageLocation" required maxLength={500} defaultValue={supersedes?.storageLocation} />
              </label>
            </div>
            <label className="field-label">
              Dangers et précautions essentielles
              <textarea name="hazardSummary" required maxLength={3000} defaultValue={supersedes?.hazardSummary} />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Révision de la FDS
                <input name="sdsRevision" required maxLength={100} defaultValue={supersedes?.sdsRevision} />
              </label>
              <label className="field-label">
                Date de la FDS
                <input
                  name="issuedOn"
                  type="date"
                  required
                  defaultValue={supersedes?.issuedOn || new Date().toISOString().slice(0, 10)}
                />
              </label>
            </div>
            <div className="field-pair">
              <label className="field-label">
                Révision interne prévue le
                <input name="reviewDueOn" type="date" required defaultValue={supersedes?.reviewDueOn} />
              </label>
              <label className="field-label">
                Responsable
                <select name="ownerId" defaultValue={supersedes?.ownerId || context.actor.id}>
                  {context.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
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
              Document publié lié
              <select required value={selectedDoc} onChange={(e) => void chooseDocument(e.target.value)}>
                <option value="">Choisir un document FDS publié…</option>
                {availableDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} · {d.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Version publiée / archivée
              <select required value={selectedVersion} onChange={(e) => setSelectedVersion(e.target.value)}>
                <option value="">Choisir une version…</option>
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.number} · {v.status === 'published' ? 'publiée' : 'archivée'} ·{' '}
                    {new Date(v.createdAt).toLocaleDateString()}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Référence de preuve
              <input name="evidenceReference" required maxLength={2000} defaultValue={supersedes?.evidenceReference} />
            </label>
            <div className="bottom-drawer-actions">
              <button
                type="button"
                className="button button-outline"
                onClick={() => {
                  setForm(false);
                  setSupersedes(null);
                }}
              >
                Annuler
              </button>
              <button className="button button-primary" disabled={availableDocs.length === 0}>
                Enregistrer la FDS
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>
    </div>
  );
}
