'use client';
import { useCallback, useEffect, useState } from 'react';
import { Activity, ChevronLeft, ChevronRight, Clock, ExternalLink, Plus, RefreshCw } from 'lucide-react';
import type { SafetyHoursList, SafetyHoursRecord, SafetyMetricsSummary, WorkspaceContext } from '@sentinelle/contracts';
import { BottomDrawer } from './ui/BottomDrawer';
import { RegisterPagination } from './ui/RegisterControls';
import { StatusBadge } from './ui/StatusBadge';
import { api } from '../lib/use-workspace';

const err = (e: unknown) =>
  e instanceof Error ? e.message : 'Le suivi des heures travaillées est indisponible.';

export default function SafetyMetricsPage({
  context,
  siteName,
  onOpenReports,
}: {
  context: WorkspaceContext;
  siteName: string;
  onOpenReports: () => void;
}) {
  const initial = context.sites.find((s) => s.name === siteName)?.id || context.sites[0]?.id || '';
  const [siteId, setSiteId] = useState(initial);
  const site = context.sites.find((s) => s.id === siteId);
  const tenant = context.tenant.id;
  const today = new Date();
  const currentYear = today.getUTCFullYear();
  const [year, setYear] = useState(currentYear);
  const [summary, setSummary] = useState<SafetyMetricsSummary | null>(null);
  const [hours, setHours] = useState<SafetyHoursRecord[]>([]);
  const [hoursTotal, setHoursTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [month, setMonth] = useState(`${currentYear}-${String(today.getUTCMonth() + 1).padStart(2, '0')}`);
  const [revision, setRevision] = useState<SafetyHoursRecord | null>(null);
  const [form, setForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const from = `${year}-01-01`;
  const to = year === currentYear ? today.toISOString().slice(0, 10) : `${year}-12-31`;

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!site) return;
      try {
        const params = new URLSearchParams({ siteId: site.id, from, to });
        const [metrics, records] = await Promise.all([
          api<SafetyMetricsSummary>(`safety-metrics?${params}`, tenant, { signal }),
          api<SafetyHoursList>(
            `safety-metrics/hours?siteId=${encodeURIComponent(site.id)}&from=${from}&to=${to}&limit=25&offset=${page * 25}`,
            tenant,
            { signal },
          ),
        ]);
        if (!signal?.aborted) {
          setSummary(metrics);
          setHours(records.items);
          setHoursTotal(records.total);
          setError('');
        }
      } catch (e) {
        if (!signal?.aborted) setError(err(e));
      }
    },
    [site?.id, tenant, from, to, page, reload],
  );

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load]);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!site) return;
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api<SafetyHoursRecord>('safety-metrics/hours', tenant, {
        method: 'POST',
        body: JSON.stringify({
          siteId: site.id,
          monthOn: `${f.get('monthOn')}-01`,
          hoursWorked: String(f.get('hoursWorked')),
          methodReference: String(f.get('methodReference')),
          evidenceReference: String(f.get('evidenceReference')),
          ...(revision ? { supersedesId: revision.id } : {}),
        }),
      });
      setForm(false);
      setRevision(null);
      setPage(0);
      setReload((x) => x + 1);
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  }

  function revise(row: SafetyHoursRecord) {
    setRevision(row);
    setMonth(row.monthOn.slice(0, 7));
    setForm(true);
  }

  return (
    <div className="module-page safety-metrics-page">
      <div className="module-header">
        <div>
          <div className="eyebrow">SST-02 · INDICATEURS DE FRÉQUENCE ET DE GRAVITÉ</div>
          <h1>Suivi SST · {site?.name || siteName}</h1>
          <p>
            Les taux utilisent les accidents du travail déclarés et les heures réellement saisies pour chaque mois de la
            période.
          </p>
        </div>
        <div className="document-commands">
          <button
            className="button button-outline"
            disabled={year <= 2000}
            onClick={() => {
              setYear((y) => y - 1);
              setPage(0);
            }}
          >
            <ChevronLeft size={15} aria-hidden="true" /> {year - 1}
          </button>
          <b>{year}</b>
          {year < currentYear && (
            <button
              className="button button-outline"
              onClick={() => {
                setYear((y) => y + 1);
                setPage(0);
              }}
            >
              {year + 1} <ChevronRight size={15} aria-hidden="true" />
            </button>
          )}
          {context.canWrite && (
            <button
              className="button button-primary"
              onClick={() => {
                setRevision(null);
                setMonth(`${currentYear}-${String(today.getUTCMonth() + 1).padStart(2, '0')}`);
                setForm(true);
              }}
            >
              <Plus size={16} aria-hidden="true" /> Saisir les heures
            </button>
          )}
        </div>
      </div>

      {context.sites.length > 1 && (
        <label className="field-label">
          Site
          <select
            className="field-input"
            value={siteId}
            onChange={(e) => {
              setSiteId(e.target.value);
              setPage(0);
            }}
          >
            {context.sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}

      <p className="attachments-hint">
        Période : {from} → {to}. TF = accidents avec arrêt ou décès × 1 000 000 / heures travaillées. TG = jours de travail
        perdus × 1 000 / heures travaillées. Les taux restent indisponibles tant que les heures de chaque mois de la période ne
        sont pas renseignées.
      </p>

      <div className="stats-grid">
        <article className="panel">
          <b>{summary?.incidents ?? '—'}</b>
          <span>Accidents SST</span>
        </article>
        <article className="panel">
          <b>{summary?.nearMisses ?? '—'}</b>
          <span>Presque-accidents</span>
        </article>
        <article className="panel">
          <b>{summary?.firstAidCases ?? '—'}</b>
          <span>Cas premiers soins</span>
        </article>
        <article className="panel">
          <b>{summary?.medicalCases ?? '—'}</b>
          <span>Cas soins médicaux</span>
        </article>
        <article className="panel">
          <b>{summary?.lostTimeIncidents ?? '—'}</b>
          <span>Accidents avec arrêt / décès</span>
        </article>
        <article className="panel">
          <b>{summary?.fatalities ?? '—'}</b>
          <span>Décès</span>
        </article>
        <article className="panel">
          <b>{summary?.affectedPersons ?? '—'}</b>
          <span>Personnes touchées · cumul</span>
        </article>
        <article className="panel">
          <b>{summary?.lostWorkDays ?? '—'}</b>
          <span>Jours de travail perdus</span>
        </article>
        <article className="panel">
          <b>{summary?.frequencyRate ?? '—'}</b>
          <span>TF · par million d’heures</span>
        </article>
        <article className="panel">
          <b>{summary?.severityRate ?? '—'}</b>
          <span>TG · par mille d’heures</span>
        </article>
      </div>

      {summary && !summary.hoursComplete && (
        <p role="status" className="report-privacy">
          Taux masqués : heures renseignées pour {summary.monthsRecorded} mois sur {summary.monthsExpected}. Heures saisies :{' '}
          {summary.hoursWorked}.
        </p>
      )}

      <section className="panel">
        <div className="section-title-row">
          <h2>
            <Clock size={18} aria-hidden="true" /> Heures mensuelles · {hoursTotal}
          </h2>
        </div>
        {hours.length ? (
          <div className="table-scroll">
            <table className="responsive-register safety-hours-table" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader">Mois</th>
                  <th role="columnheader">Heures</th>
                  <th role="columnheader">Méthode / périmètre</th>
                  <th role="columnheader">Preuve</th>
                  <th role="columnheader">Version</th>
                  <th role="columnheader">Actions</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {hours.map((row) => (
                  <tr role="row" key={row.id}>
                    <td role="cell" data-label="Mois">
                      <strong>{row.monthOn.slice(0, 7)}</strong>
                    </td>
                    <td role="cell" data-label="Heures">
                      {row.hoursWorked} h
                    </td>
                    <td role="cell" data-label="Méthode / périmètre">
                      {row.methodReference}
                    </td>
                    <td role="cell" data-label="Preuve">
                      {row.evidenceReference}
                    </td>
                    <td role="cell" data-label="Version">
                      <StatusBadge tone={row.isCurrent ? 'success' : 'neutral'} label={row.isCurrent ? 'Courant' : 'Historique'} />
                    </td>
                    <td role="cell" data-label="Actions">
                      {context.canWrite && row.isCurrent && (
                        <button className="button button-outline" type="button" onClick={() => revise(row)}>
                          <RefreshCw size={14} aria-hidden="true" /> Corriger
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
            Aucune heure travaillée enregistrée pour la période. Les taux ne seront calculés qu’après saisie de la couverture
            mensuelle complète.
          </p>
        )}
      </section>

      <RegisterPagination total={hoursTotal} page={page} size={25} busy={busy} onChange={setPage} />

      <section className="panel">
        <div className="section-title-row">
          <h2>
            <Activity size={18} aria-hidden="true" /> Événements retenus
          </h2>
        </div>
        <p>
          Le calcul inclut les signalements SST dès leur passage en analyse (ou étape ultérieure) : incidents avec arrêt ou
          décès dans le TF, jours d’absence déclarés dans le TG, et affichage séparé des premiers soins, soins médicaux et
          presque-accidents. Les déclarations encore au statut « signalé » et les signalements sans classification SST sont
          exclus.
        </p>
        <button type="button" className="button button-outline" onClick={onOpenReports}>
          <ExternalLink size={14} aria-hidden="true" /> Ouvrir les signalements
        </button>
      </section>

      <BottomDrawer
        open={form}
        onClose={() => {
          setForm(false);
          setRevision(null);
        }}
        title={revision ? 'Corriger le relevé mensuel' : 'Heures travaillées du mois'}
        subtitle={revision ? 'L’historique de la version précédente est conservé.' : `Site : ${site?.name || siteName}`}
        icon={<Clock size={20} />}
      >
        <form className="audit-plan-form" onSubmit={(e) => void save(e)}>
          <fieldset disabled={busy}>
            <div className="field-pair">
              <label className="field-label">
                Mois
                <input name="monthOn" type="month" required value={month} onChange={(e) => setMonth(e.target.value)} />
              </label>
              <label className="field-label">
                Heures travaillées
                <input name="hoursWorked" type="number" min="0.01" step="0.01" required defaultValue={revision?.hoursWorked} />
              </label>
            </div>
            <label className="field-label">
              Périmètre et méthode de calcul
              <input
                name="methodReference"
                required
                maxLength={2000}
                defaultValue={revision?.methodReference}
                placeholder="Périmètre des salariés, sous-traitants inclus/exclus, source du relevé"
              />
            </label>
            <label className="field-label">
              Référence de preuve
              <input name="evidenceReference" required maxLength={2000} defaultValue={revision?.evidenceReference} />
            </label>
            <div className="bottom-drawer-actions">
              <button
                type="button"
                className="button button-outline"
                onClick={() => {
                  setForm(false);
                  setRevision(null);
                }}
              >
                Annuler
              </button>
              <button className="button button-primary">Enregistrer les heures</button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>
    </div>
  );
}
