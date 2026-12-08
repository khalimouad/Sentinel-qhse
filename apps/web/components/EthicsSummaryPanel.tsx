'use client';
import { useEffect, useState } from 'react';
import { AlertTriangle, Download, Filter, ShieldCheck } from 'lucide-react';
import type { EthicsSummary } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import { ethicsSummaryCsv } from '../lib/ethics-summary-csv.mjs';
import { StatusBadge } from './ui/StatusBadge';

type Kind = 'third_party' | 'assessment' | 'gift' | 'conflict' | 'donation' | 'control';

export default function EthicsSummaryPanel({
  tenant,
  siteId,
  siteName,
  revision,
  onOpen,
}: {
  tenant: string;
  siteId?: string;
  siteName: string;
  revision: number;
  onOpen: (kind: Kind) => void;
}) {
  const [data, setData] = useState<EthicsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fromInput, setFromInput] = useState('');
  const [toInput, setToInput] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    if (siteId) params.set('siteId', siteId);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    void api<EthicsSummary>(`ethics/summary?${params}`, tenant, { signal: c.signal })
      .then((value) => {
        if (!c.signal.aborted) setData(value);
      })
      .catch((e) => {
        if (!c.signal.aborted) {
          setData(null);
          setError(e instanceof Error ? e.message : 'Indicateurs indisponibles.');
        }
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [tenant, siteId, from, to, revision]);

  function exportCsv() {
    if (!data) return;
    const url = URL.createObjectURL(new Blob([ethicsSummaryCsv(data, siteName, from, to)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `sentinelle-anticorruption-synthese-${data.asOfDate}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="panel" aria-label="Vue d’ensemble anticorruption">
      <div className="section-title-row">
        <h2>
          <ShieldCheck size={18} aria-hidden="true" /> Vue d’ensemble anticorruption
        </h2>
        {data && (
          <button type="button" className="button button-outline" onClick={exportCsv}>
            <Download size={14} aria-hidden="true" /> Export CSV
          </button>
        )}
      </div>

      <form
        className="audit-period-controls"
        onSubmit={(event) => {
          event.preventDefault();
          if (fromInput && toInput && fromInput > toInput) {
            setError('La date de début doit précéder ou égaler la date de fin.');
            return;
          }
          setError('');
          setFrom(fromInput);
          setTo(toInput);
        }}
      >
        <label className="field-label">
          Du
          <input className="field-input" type="date" value={fromInput} onChange={(e) => setFromInput(e.target.value)} />
        </label>
        <label className="field-label">
          Au
          <input className="field-input" type="date" value={toInput} onChange={(e) => setToInput(e.target.value)} />
        </label>
        <button type="submit" className="button button-outline" disabled={loading}>
          <Filter size={14} aria-hidden="true" /> Filtrer
        </button>
        {(from || to) && (
          <button
            type="button"
            className="button button-outline"
            disabled={loading}
            onClick={() => {
              setFromInput('');
              setToInput('');
              setFrom('');
              setTo('');
              setError('');
            }}
          >
            Effacer
          </button>
        )}
      </form>

      {loading ? (
        <p role="status">Chargement des indicateurs…</p>
      ) : error ? (
        <p role="alert" className="document-error">
          {error}
        </p>
      ) : (
        data && (
          <>
            <div className="module-stat-row">
              <div className="module-stat">
                <span>Tiers enregistrés</span>
                <b>{data.thirdParties.total}</b>
                <small>
                  {data.thirdParties.withoutAssessment} sans évaluation · {data.thirdParties.highRisk} à risque élevé
                </small>
                <button type="button" onClick={() => onOpen('third_party')}>
                  Voir les tiers
                </button>
              </div>
              <div className="module-stat">
                <span>Évaluations de tiers</span>
                <b>{data.assessments.total}</b>
                <small>
                  {data.assessments.awaitingDecision} sans décision · {data.assessments.overdueReview} revues en retard
                </small>
                <button type="button" onClick={() => onOpen('assessment')}>
                  Voir les évaluations
                </button>
              </div>
              <div className="module-stat">
                <span>Déclarations</span>
                <b>{data.declarations.gifts + data.declarations.conflicts + data.declarations.donations}</b>
                <small>
                  {data.declarations.gifts} cadeaux · {data.declarations.conflicts} conflits · {data.declarations.donations} dons
                </small>
                <button type="button" onClick={() => onOpen('gift')}>
                  Voir les déclarations
                </button>
              </div>
              <div className="module-stat">
                <span>Contrôles</span>
                <b>{data.controls.total}</b>
                <small>
                  {data.controls.overdueTests} en retard · {data.controls.openActions} actions ouvertes
                </small>
                <button type="button" onClick={() => onOpen('control')}>
                  Voir les contrôles
                </button>
              </div>
            </div>

            {data.controls.overdueItems.length > 0 && (
              <aside className="document-error" role="status">
                <h3>
                  <AlertTriangle size={16} aria-hidden="true" /> Essais de contrôle en retard
                </h3>
                <ul>
                  {data.controls.overdueItems.map((item) => (
                    <li key={item.id}>
                      <b>{item.title}</b> · {item.controlTitle} · {item.siteName} ·{' '}
                      <StatusBadge tone="danger" compact label={`Échéance ${item.plannedOn}`} />
                    </li>
                  ))}
                </ul>
                <button type="button" className="button button-outline" onClick={() => onOpen('control')}>
                  Ouvrir le registre des contrôles
                </button>
              </aside>
            )}
          </>
        )
      )}
    </section>
  );
}
