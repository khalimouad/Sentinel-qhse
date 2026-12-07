'use client';
import { useCallback, useEffect, useState } from 'react';
import { Leaf, Plus, RefreshCw } from 'lucide-react';
import type { EnvironmentalAspect, EnvironmentalAspectList, WorkspaceContext } from '@sentinelle/contracts';
import { BottomDrawer } from './ui/BottomDrawer';
import { RegisterPagination } from './ui/RegisterControls';
import { StatusBadge } from './ui/StatusBadge';
import { api } from '../lib/use-workspace';

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'L’analyse environnementale est indisponible.';

export default function EnvironmentalAspectsPage({
  context,
  siteId,
  siteName,
}: {
  context: WorkspaceContext;
  siteId: string;
  siteName: string;
}) {
  const [items, setItems] = useState<EnvironmentalAspect[]>([]);
  const [summary, setSummary] = useState({ total: 0, current: 0, significant: 0, overdue: 0 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<EnvironmentalAspect | null>(null);
  const [form, setForm] = useState(false);
  const [revise, setRevise] = useState<EnvironmentalAspect | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const tenant = context.tenant.id;
  const owners = context.documentReviewers[siteId] || [];

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!siteId) return;
      try {
        const r = await api<EnvironmentalAspectList>(
          `environmental-aspects?siteId=${encodeURIComponent(siteId)}&search=${encodeURIComponent(search)}&limit=25&offset=${page * 25}`,
          tenant,
          { signal },
        );
        if (!signal?.aborted) {
          setItems(r.items);
          setSummary(r);
          setError('');
        }
      } catch (e) {
        if (!signal?.aborted) setError(errorText(e));
      }
    },
    [siteId, search, page, tenant, reload],
  );

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load]);

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const row = await api<EnvironmentalAspect>('environmental-aspects', tenant, {
        method: 'POST',
        body: JSON.stringify({
          siteId,
          code: f.get('code'),
          activity: f.get('activity'),
          aspect: f.get('aspect'),
          impact: f.get('impact'),
          lifecycleStage: f.get('lifecycleStage'),
          condition: f.get('condition'),
          severity: Number(f.get('severity')),
          frequency: Number(f.get('frequency')),
          significanceThreshold: Number(f.get('significanceThreshold')),
          legalDuty: f.get('legalDuty') === 'on',
          controls: f.get('controls'),
          ownerId: f.get('ownerId'),
          reviewOn: f.get('reviewOn'),
          evidenceReference: f.get('evidenceReference'),
          ...(revise ? { supersedesId: revise.id } : {}),
        }),
      });
      setSelected(row);
      setForm(false);
      setRevise(null);
      setPage(0);
      setReload((x) => x + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <div className="eyebrow">ENV-01 · ASPECTS, IMPACTS & CYCLE DE VIE</div>
          <h2>Analyse environnementale · {siteName}</h2>
          <p>
            Évaluez les aspects par activité, étape du cycle de vie et condition. Le score est calculé à partir de la gravité et
            de la fréquence ; chaque fiche conserve son seuil de significativité.
          </p>
        </div>
        {context.canWrite && (
          <button
            className="button button-primary"
            disabled={!owners.length}
            onClick={() => {
              setRevise(null);
              setForm(true);
            }}
          >
            <Plus size={16} aria-hidden="true" /> Ajouter un aspect
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}

      <div className="field-pair">
        <label className="field-label">
          Rechercher
          <input
            className="field-input"
            type="search"
            maxLength={200}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Code, activité, aspect, impact ou étape"
          />
        </label>
        <div className="field-label">
          Critère de significativité
          <p>
            Significatif si une obligation légale s’applique ou si gravité × fréquence atteint le seuil de la fiche (échelle
            1–25).
          </p>
        </div>
      </div>

      <div className="stats-grid">
        <article className="panel">
          <b>{summary.current}</b>
          <span>Aspects courants</span>
        </article>
        <article className="panel">
          <b>{summary.significant}</b>
          <span>Aspects significatifs</span>
        </article>
        <article className="panel">
          <b>{summary.overdue}</b>
          <span>Revues échues</span>
        </article>
      </div>

      <section className="panel">
        <div className="section-title-row">
          <h3>
            <Leaf size={18} aria-hidden="true" /> Registre · {summary.total}
          </h3>
        </div>
        {items.length ? (
          <div className="table-scroll">
            <table className="responsive-register" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader">Code / activité</th>
                  <th role="columnheader">Aspect → impact</th>
                  <th role="columnheader">Cycle de vie</th>
                  <th role="columnheader">Évaluation</th>
                  <th role="columnheader">Responsable</th>
                  <th role="columnheader">Revue</th>
                  <th role="columnheader">État</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {items.map((row) => (
                  <tr role="row" key={row.id} onClick={() => setSelected(row)}>
                    <td role="cell" data-label="Code / activité">
                      <button className="button button-outline" type="button">
                        {row.code} · {row.activity}
                      </button>
                      <br />
                      <small>{row.condition === 'normal' ? 'Normale' : row.condition === 'abnormal' ? 'Anormale' : 'Urgence'}</small>
                    </td>
                    <td role="cell" data-label="Aspect → impact">
                      <strong>{row.aspect}</strong>
                      <br />→ {row.impact}
                    </td>
                    <td role="cell" data-label="Cycle de vie">
                      {row.lifecycleStage}
                    </td>
                    <td role="cell" data-label="Évaluation">
                      {row.severity} × {row.frequency} = <strong>{row.score}</strong> ; seuil {row.significanceThreshold}
                      {row.legalDuty ? ' · exigence légale' : ''}
                    </td>
                    <td role="cell" data-label="Responsable">
                      {row.ownerName}
                    </td>
                    <td role="cell" data-label="Revue">
                      {row.reviewOn}
                    </td>
                    <td role="cell" data-label="État">
                      {!row.isCurrent ? (
                        <StatusBadge tone="neutral" label="Remplacé" />
                      ) : row.significant ? (
                        <StatusBadge tone="danger" label="Significatif" />
                      ) : row.reviewOn < today ? (
                        <StatusBadge tone="warning" label="À revoir" />
                      ) : (
                        <StatusBadge tone="success" label="Non significatif" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>{search ? 'Aucun aspect ne correspond à cette recherche.' : 'Aucun aspect enregistré pour ce site.'}</p>
        )}
      </section>

      <RegisterPagination total={summary.total} page={page} size={25} busy={busy} onChange={setPage} />

      {selected && (
        <section className="panel">
          <div className="module-header">
            <div>
              <h3>
                {selected.code} · {selected.activity}
              </h3>
              <p>
                {selected.aspect} → {selected.impact}
              </p>
            </div>
            {context.canWrite && selected.isCurrent && (
              <button
                className="button button-primary"
                onClick={() => {
                  setRevise(selected);
                  setForm(true);
                }}
              >
                <RefreshCw size={14} aria-hidden="true" /> Créer une révision
              </button>
            )}
          </div>
          <div className="fact-grid">
            <div className="fact-item">
              <span className="fact-label">Cycle de vie & condition</span>
              <span className="fact-value">
                {selected.lifecycleStage} ·{' '}
                {selected.condition === 'normal' ? 'Normale' : selected.condition === 'abnormal' ? 'Anormale' : 'Urgence'}
              </span>
            </div>
            <div className="fact-item">
              <span className="fact-label">Score & significativité</span>
              <span className="fact-value">
                {selected.score} / seuil {selected.significanceThreshold}{' '}
                <StatusBadge
                  tone={selected.significant ? 'danger' : 'success'}
                  label={selected.significant ? 'Significatif' : 'Non significatif'}
                />
                {selected.legalDuty ? ' · exigence légale' : ''}
              </span>
            </div>
            <div className="fact-item">
              <span className="fact-label">Maîtrises</span>
              <span className="fact-value">{selected.controls}</span>
            </div>
            <div className="fact-item">
              <span className="fact-label">Responsable & revue</span>
              <span className="fact-value">
                {selected.ownerName} · prochaine revue : {selected.reviewOn} · preuve : {selected.evidenceReference}
              </span>
            </div>
          </div>
          {items
            .filter((i) => i.id === selected.id || i.supersedesId === selected.id || selected.supersedesId === i.id)
            .map((i) => (
              <p key={i.id} className="document-history">
                {i.id === selected.id ? 'Fiche sélectionnée' : 'Fiche liée'} · {i.createdAt} ·{' '}
                {i.isCurrent ? 'courante' : 'historique'}
              </p>
            ))}
        </section>
      )}

      <BottomDrawer
        open={form}
        onClose={() => {
          setForm(false);
          setRevise(null);
        }}
        title={revise ? 'Réviser l’aspect environnemental' : 'Nouvel aspect environnemental'}
        subtitle={revise ? 'L’historique de la version précédente est conservé.' : `Site : ${siteName}`}
        icon={<Leaf size={20} />}
      >
        <form className="audit-plan-form" onSubmit={(e) => void create(e)}>
          <fieldset disabled={busy}>
            <div className="field-pair">
              <label className="field-label">
                Code
                <input name="code" required maxLength={80} defaultValue={revise?.code} />
              </label>
              <label className="field-label">
                Activité / processus
                <input name="activity" required maxLength={300} defaultValue={revise?.activity} />
              </label>
            </div>
            <label className="field-label">
              Aspect environnemental
              <input
                name="aspect"
                required
                maxLength={2000}
                defaultValue={revise?.aspect}
                placeholder="Ex. consommation d’eau, rejet, bruit"
              />
            </label>
            <label className="field-label">
              Impact environnemental
              <input
                name="impact"
                required
                maxLength={2000}
                defaultValue={revise?.impact}
                placeholder="Ex. pression sur la ressource, pollution"
              />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Étape du cycle de vie
                <input
                  name="lifecycleStage"
                  required
                  maxLength={200}
                  defaultValue={revise?.lifecycleStage}
                  placeholder="Approvisionnement, production, transport, fin de vie…"
                />
              </label>
              <label className="field-label">
                Condition
                <select name="condition" defaultValue={revise?.condition || 'normal'}>
                  <option value="normal">Normale</option>
                  <option value="abnormal">Anormale</option>
                  <option value="emergency">Situation d’urgence</option>
                </select>
              </label>
            </div>
            <div className="field-pair">
              <label className="field-label">
                Gravité (1–5)
                <input name="severity" type="number" min="1" max="5" required defaultValue={revise?.severity || 3} />
              </label>
              <label className="field-label">
                Fréquence / probabilité (1–5)
                <input name="frequency" type="number" min="1" max="5" required defaultValue={revise?.frequency || 3} />
              </label>
            </div>
            <div className="field-pair">
              <label className="field-label">
                Seuil significatif (1–25)
                <input
                  name="significanceThreshold"
                  type="number"
                  min="1"
                  max="25"
                  required
                  defaultValue={revise?.significanceThreshold || 12}
                />
              </label>
              <label className="field-label">
                Responsable
                <select name="ownerId" required defaultValue={revise?.ownerId || context.actor.id}>
                  {owners.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field-label">
              <span>
                <input name="legalDuty" type="checkbox" defaultChecked={revise?.legalDuty} /> Une obligation légale ou autre
                exigence s’applique
              </span>
            </label>
            <label className="field-label">
              Maîtrises existantes / prévues
              <textarea name="controls" required maxLength={4000} defaultValue={revise?.controls} />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Prochaine revue
                <input
                  name="reviewOn"
                  type="date"
                  required
                  defaultValue={revise?.reviewOn || new Date().toISOString().slice(0, 10)}
                />
              </label>
              <label className="field-label">
                Référence de preuve
                <input name="evidenceReference" required maxLength={2000} defaultValue={revise?.evidenceReference} />
              </label>
            </div>
            <div className="bottom-drawer-actions">
              <button
                type="button"
                className="button button-outline"
                onClick={() => {
                  setForm(false);
                  setRevise(null);
                }}
              >
                Annuler
              </button>
              <button className="button button-primary">
                {revise ? 'Enregistrer la révision' : 'Enregistrer l’aspect'}
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>
    </div>
  );
}
