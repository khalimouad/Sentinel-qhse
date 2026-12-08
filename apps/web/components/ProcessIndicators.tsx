'use client';
import { useEffect, useState } from 'react';
import { BarChart3, Download, MessageSquare, Plus, RefreshCw, Upload } from 'lucide-react';
import type { WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import ActionDiscussion from './ActionDiscussion';
import BottomDrawer from './ui/BottomDrawer';
import { StatusBadge } from './ui/StatusBadge';
import {
  exportCurrentProcessIndicatorsCsv,
  exportProcessIndicatorHistoryCsv,
  parseProcessIndicatorsCsv,
  processIndicatorsCsvHeader,
} from '../lib/process-indicators-csv.mjs';
import type { parseProcessIndicatorsCsv as ParseCsv } from '../lib/process-indicators-csv.mjs';

type ImportRow = ReturnType<typeof ParseCsv>[number];
type Indicator = {
  id: string;
  title: string;
  unit: string;
  standard: string;
  target: string;
  direction: 'at_least' | 'at_most';
  frequency: string;
  revisionNo: number;
  ownerId: string;
  latestValue: string | null;
  latestOn: string | null;
  targetMet: boolean | null;
};
type IndicatorRevision = Pick<Indicator, 'id' | 'title' | 'unit' | 'target' | 'direction' | 'frequency' | 'revisionNo' | 'ownerId' | 'standard'> & {
  supersedes_id: string | null;
  createdAt: string;
};
type Measurement = { id: string; measuredOn: string; value: string; note: string };

export default function ProcessIndicators({
  context,
  processId,
  siteId,
  active,
}: {
  context: WorkspaceContext;
  processId: string;
  siteId: string;
  active: boolean;
}) {
  const [items, setItems] = useState<Indicator[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Indicator | null>(null);
  const [recordDiscussion, setRecordDiscussion] = useState(false);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [measureTotal, setMeasureTotal] = useState(0);
  const [measurePage, setMeasurePage] = useState(0);
  const [importRows, setImportRows] = useState<ImportRow[]>([]);
  const [importOwner, setImportOwner] = useState('');
  const [formMode, setFormMode] = useState<'create' | 'revise' | null>(null);
  const [measureOpen, setMeasureOpen] = useState(false);
  const [revisions, setRevisions] = useState<IndicatorRevision[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [measureReload, setMeasureReload] = useState(0);
  const tenant = context.tenant.id;

  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    void api<{ items: Indicator[]; total: number }>(`processes/${processId}/indicators?limit=25&offset=${page * 25}`, tenant, { signal: c.signal })
      .then((data) => {
        if (!c.signal.aborted) {
          setItems(data.items);
          setTotal(data.total);
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Chargement impossible.');
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [tenant, processId, page, reload]);

  useEffect(() => {
    if (!selected) return;
    const c = new AbortController();
    setMeasurements([]);
    setMeasureTotal(0);
    void api<{ items: Measurement[]; total: number }>(
      `processes/${processId}/indicators/${selected.id}/measurements?limit=25&offset=${measurePage * 25}`,
      tenant,
      { signal: c.signal },
    )
      .then((data) => {
        if (!c.signal.aborted) {
          setMeasurements(data.items);
          setMeasureTotal(data.total);
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Mesures indisponibles.');
      });
    return () => c.abort();
  }, [tenant, processId, selected?.id, measurePage, measureReload]);

  useEffect(() => {
    if (!selected) {
      setRevisions([]);
      return;
    }
    const c = new AbortController();
    void api<IndicatorRevision[]>(`processes/${processId}/indicators/${selected.id}/revisions`, tenant, { signal: c.signal })
      .then((data) => {
        if (!c.signal.aborted) setRevisions(data);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Historique des objectifs indisponible.');
      });
    return () => c.abort();
  }, [tenant, processId, selected?.id, reload]);

  const selectedIsCurrent = !!selected && revisions[0]?.id === selected.id;

  async function saveIndicator(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    const values: Pick<Indicator, 'title' | 'unit' | 'target' | 'direction' | 'frequency' | 'ownerId' | 'standard'> = {
      title: String(d.get('title')),
      unit: String(d.get('unit')),
      target: String(d.get('target')),
      direction: String(d.get('direction')) as Indicator['direction'],
      frequency: String(d.get('frequency')),
      ownerId: String(d.get('ownerId')),
      standard: String(d.get('standard') || ''),
    };
    try {
      if (formMode === 'revise' && selected) {
        const result = await api<{ id: string; revisionNo: number }>(
          `processes/${processId}/indicators/${selected.id}/revisions`,
          tenant,
          { method: 'POST', body: JSON.stringify({ ...values, expectedRevision: selected.revisionNo }) },
        );
        const next = { ...selected, ...values, id: result.id, revisionNo: result.revisionNo, latestValue: null, latestOn: null, targetMet: null };
        setSelected(next);
        setMeasurePage(0);
        setMeasureReload((v) => v + 1);
      } else {
        await api(`processes/${processId}/indicators`, tenant, { method: 'POST', body: JSON.stringify(values) });
      }
      setFormMode(null);
      setPage(0);
      setReload((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function importCsv(file: File) {
    setError('');
    setImportRows([]);
    if (file.size > 1_000_000) {
      setError('Le fichier dépasse 1 Mo.');
      return;
    }
    try {
      setImportRows(parseProcessIndicatorsCsv(await file.text(), importOwner));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'CSV invalide.');
    }
  }

  async function submitImport() {
    if (!importRows.length) return;
    setBusy(true);
    setError('');
    try {
      await api(`processes/${processId}/indicators/import`, tenant, { method: 'POST', body: JSON.stringify({ items: importRows }) });
      setImportRows([]);
      setPage(0);
      setReload((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Import impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function exportIndicators() {
    setBusy(true);
    setError('');
    try {
      const first = await api<{ items: Indicator[]; total: number }>(`processes/${processId}/indicators?limit=100&offset=0`, tenant);
      const all = [...first.items];
      for (let offset = all.length; offset < first.total; offset += 100) {
        const next = await api<{ items: Indicator[]; total: number }>(`processes/${processId}/indicators?limit=100&offset=${offset}`, tenant);
        if (next.total !== first.total) throw new Error('Le registre a changé pendant l’export. Relancez-le.');
        all.push(...next.items);
      }
      const blob = new Blob([exportCurrentProcessIndicatorsCsv(all)], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `indicateurs-processus-${processId}-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function exportIndicatorHistory() {
    setBusy(true);
    setError('');
    try {
      const result = await api<{ items: Record<string, unknown>[]; total: number }>(`processes/${processId}/indicators/export-history`, tenant);
      if (result.items.length !== result.total) throw new Error('L’export historique est incomplet. Relancez-le.');
      const blob = new Blob([exportProcessIndicatorHistoryCsv(result.items)], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `historique-indicateurs-processus-${processId}-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export historique impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function measure(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected) return;
    const form = e.currentTarget;
    const d = new FormData(form);
    setBusy(true);
    setError('');
    try {
      await api(`processes/${processId}/indicators/${selected.id}/measurements`, tenant, {
        method: 'POST',
        body: JSON.stringify({ measuredOn: String(d.get('measuredOn')), value: String(d.get('value')), note: String(d.get('note') || '') }),
      });
      form.reset();
      setMeasureOpen(false);
      setMeasurePage(0);
      setMeasureReload((v) => v + 1);
      setReload((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="document-history">
      <div className="section-title-row">
        <h3>
          <BarChart3 size={16} aria-hidden="true" /> Indicateurs du processus · {total}
        </h3>
        <div className="document-commands">
          {active && (
            <button type="button" className="button button-primary" disabled={busy} onClick={() => setFormMode('create')}>
              <Plus size={14} aria-hidden="true" /> Nouvel indicateur
            </button>
          )}
          <button type="button" className="button button-outline" disabled={busy} onClick={() => void exportIndicatorHistory()}>
            <Download size={13} aria-hidden="true" /> Historique CSV
          </button>
          {active && (
            <button type="button" className="button button-outline" disabled={busy || total === 0} onClick={() => void exportIndicators()}>
              <Download size={13} aria-hidden="true" /> Objectifs CSV
            </button>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}

      {active && (
        <details className="document-decision-note">
          <summary>
            <Upload size={14} aria-hidden="true" /> Importer des indicateurs CSV
          </summary>
          <small>Colonnes : {processIndicatorsCsvHeader}</small>
          <div className="field-pair" style={{ marginTop: 8 }}>
            <label className="field-label">
              Responsable
              <select value={importOwner} onChange={(e) => setImportOwner(e.target.value)}>
                <option value="">Choisir</option>
                {(context.documentReviewers[siteId] || []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Fichier CSV
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={!importOwner || busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importCsv(f);
                  e.currentTarget.value = '';
                }}
              />
            </label>
          </div>
          {importRows.length > 0 && (
            <button type="button" className="button button-primary" disabled={busy} onClick={() => void submitImport()}>
              Importer les {importRows.length} indicateurs
            </button>
          )}
        </details>
      )}

      {loading ? (
        <p role="status">Chargement…</p>
      ) : items.length ? (
        items.map((item) => (
          <div key={item.id} className="document-decision-note">
            <div className="section-title-row">
              <b>
                {item.title} · v{item.revisionNo}
              </b>
              {item.latestValue !== null ? (
                <StatusBadge
                  tone={item.targetMet ? 'success' : 'danger'}
                  compact
                  label={`${item.latestValue} ${item.unit} · ${item.targetMet ? 'Atteint' : 'Écart'}`}
                />
              ) : (
                <StatusBadge tone="neutral" compact label="Aucune mesure" />
              )}
            </div>
            <small>
              {item.standard && `${item.standard} · `}Objectif : {item.direction === 'at_least' ? '≥' : '≤'} {item.target} {item.unit}
              {item.latestOn && ` · relevé le ${item.latestOn}`}
            </small>
            <div className="document-commands" style={{ marginTop: 6 }}>
              <button
                type="button"
                className="button button-outline"
                disabled={busy}
                onClick={() => {
                  setSelected(item);
                  setMeasurePage(0);
                }}
              >
                <BarChart3 size={13} aria-hidden="true" /> Mesures & versions
              </button>
            </div>
          </div>
        ))
      ) : (
        <p className="attachments-hint">Aucun indicateur.</p>
      )}

      <div className="pagination">
        <button type="button" className="button button-outline" disabled={loading || page === 0} onClick={() => setPage((v) => v - 1)}>
          Précédent
        </button>
        <button type="button" className="button button-outline" disabled={loading || (page + 1) * 25 >= total} onClick={() => setPage((v) => v + 1)}>
          Suivant
        </button>
      </div>

      {selected && (
        <section className="panel" style={{ marginTop: 12 }}>
          <div className="section-title-row">
            <h4>
              Mesures · {selected.title} (v{selected.revisionNo})
            </h4>
            <div className="document-commands">
              {active && selectedIsCurrent && (
                <>
                  <button type="button" className="button button-primary" disabled={busy} onClick={() => setMeasureOpen(true)}>
                    <Plus size={14} aria-hidden="true" /> Saisir une mesure
                  </button>
                  <button type="button" className="button button-outline" disabled={busy} onClick={() => setFormMode('revise')}>
                    <RefreshCw size={13} aria-hidden="true" /> Réviser l’objectif
                  </button>
                </>
              )}
              <button type="button" className="button button-outline" onClick={() => setRecordDiscussion(true)}>
                <MessageSquare size={13} aria-hidden="true" /> Discussion
              </button>
              <button
                type="button"
                className="button button-outline"
                onClick={() => {
                  setSelected(null);
                  setRecordDiscussion(false);
                }}
              >
                Fermer
              </button>
            </div>
          </div>

          <div className="document-commands" style={{ marginBottom: 10 }}>
            {revisions.map((version) => (
              <button
                key={version.id}
                type="button"
                className={`button ${version.id === selected.id ? 'button-primary' : 'button-outline'}`}
                onClick={() => {
                  setSelected({ ...selected, ...version, latestValue: null, latestOn: null, targetMet: null });
                  setMeasurePage(0);
                }}
              >
                v{version.revisionNo} · {version.direction === 'at_least' ? '≥' : '≤'} {version.target} {version.unit}
              </button>
            ))}
          </div>

          {measurements.length ? (
            measurements.map((m) => (
              <p key={m.id}>
                <strong>{m.measuredOn}</strong> · {m.value} {selected.unit}
                {m.note ? ` · ${m.note}` : ''}
              </p>
            ))
          ) : (
            <p className="attachments-hint">Aucune mesure pour cette version.</p>
          )}
          <div className="pagination">
            <button type="button" className="button button-outline" disabled={measurePage === 0} onClick={() => setMeasurePage((v) => v - 1)}>
              Précédent
            </button>
            <button type="button" className="button button-outline" disabled={(measurePage + 1) * 25 >= measureTotal} onClick={() => setMeasurePage((v) => v + 1)}>
              Suivant
            </button>
          </div>
        </section>
      )}

      {recordDiscussion && selected && (
        <ActionDiscussion
          key={`process-indicator-${selected.id}`}
          context={context}
          actionId={selected.id}
          targetType="process_indicator"
          title={`${selected.title} · version ${selected.revisionNo}`}
          onClose={() => setRecordDiscussion(false)}
        />
      )}

      <BottomDrawer
        open={Boolean(formMode)}
        onClose={() => setFormMode(null)}
        title={formMode === 'revise' ? 'Nouvelle révision de l’objectif' : 'Nouvel indicateur de processus'}
        subtitle={formMode === 'revise' ? `La version ${selected?.revisionNo} reste conservée dans l’historique.` : undefined}
        icon={<BarChart3 size={20} />}
        busy={busy}
      >
        {formMode && (
          <form className="audit-plan-form" onSubmit={(e) => void saveIndicator(e)}>
            <fieldset disabled={busy}>
              <label className="field-label">
                Intitulé
                <input key={`${formMode}-${selected?.id}-title`} name="title" required maxLength={300} defaultValue={formMode === 'revise' ? selected?.title : ''} />
              </label>
              <div className="field-pair">
                <label className="field-label">
                  Unité
                  <input key={`${formMode}-${selected?.id}-unit`} name="unit" required maxLength={50} placeholder="%, nombre, heures…" defaultValue={formMode === 'revise' ? selected?.unit : ''} />
                </label>
                <label className="field-label">
                  Objectif
                  <input key={`${formMode}-${selected?.id}-target`} name="target" required pattern="-?[0-9]{1,14}([.][0-9]{1,4})?" inputMode="decimal" defaultValue={formMode === 'revise' ? selected?.target : ''} />
                </label>
              </div>
              <div className="field-pair">
                <label className="field-label">
                  Sens
                  <select key={`${formMode}-${selected?.id}-direction`} name="direction" defaultValue={formMode === 'revise' ? selected?.direction : 'at_least'}>
                    <option value="at_least">Au moins (≥)</option>
                    <option value="at_most">Au plus (≤)</option>
                  </select>
                </label>
                <label className="field-label">
                  Fréquence
                  <select key={`${formMode}-${selected?.id}-frequency`} name="frequency" defaultValue={formMode === 'revise' ? selected?.frequency : 'monthly'}>
                    <option value="monthly">Mensuelle</option>
                    <option value="quarterly">Trimestrielle</option>
                    <option value="annual">Annuelle</option>
                    <option value="other">Autre</option>
                  </select>
                </label>
              </div>
              <div className="field-pair">
                <label className="field-label">
                  Référentiel / norme
                  <input name="standard" maxLength={100} defaultValue={formMode === 'revise' ? selected?.standard || '' : ''} placeholder="ISO 9001…" />
                </label>
                <label className="field-label">
                  Responsable
                  <select key={`${formMode}-${selected?.id}-owner`} name="ownerId" required defaultValue={formMode === 'revise' ? selected?.ownerId : ''}>
                    <option value="" disabled>Choisir</option>
                    {(context.documentReviewers[siteId] || []).map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="bottom-drawer-actions">
                <button type="button" className="button button-outline" onClick={() => setFormMode(null)}>
                  Annuler
                </button>
                <button className="button button-primary" disabled={busy}>
                  {formMode === 'revise' ? 'Créer la révision' : 'Créer'}
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </BottomDrawer>

      <BottomDrawer
        open={measureOpen && Boolean(selected)}
        onClose={() => setMeasureOpen(false)}
        title={selected ? `Nouvelle mesure · ${selected.title}` : ''}
        icon={<Plus size={20} />}
        busy={busy}
      >
        {selected && (
          <form className="audit-plan-form" onSubmit={(e) => void measure(e)}>
            <fieldset disabled={busy}>
              <div className="field-pair">
                <label className="field-label">
                  Date
                  <input name="measuredOn" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
                </label>
                <label className="field-label">
                  Valeur ({selected.unit})
                  <input name="value" required pattern="-?[0-9]{1,14}([.][0-9]{1,4})?" inputMode="decimal" />
                </label>
              </div>
              <label className="field-label">
                Commentaire
                <input name="note" maxLength={2000} />
              </label>
              <div className="bottom-drawer-actions">
                <button type="button" className="button button-outline" onClick={() => setMeasureOpen(false)}>
                  Annuler
                </button>
                <button className="button button-primary" disabled={busy}>
                  Enregistrer la mesure
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </BottomDrawer>
    </section>
  );
}
