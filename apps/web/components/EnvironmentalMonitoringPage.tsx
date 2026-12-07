'use client';
import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Plus } from 'lucide-react';
import type {
  EnvironmentalAspectList,
  EnvironmentalMonitoringList,
  EnvironmentalMonitoringRecord,
  EnvironmentalRecordKind,
  WorkspaceContext,
} from '@sentinelle/contracts';
import { BottomDrawer } from './ui/BottomDrawer';
import { RegisterPagination } from './ui/RegisterControls';
import { StatusBadge, type StatusTone } from './ui/StatusBadge';
import { api } from '../lib/use-workspace';

const kindLabel: Record<EnvironmentalRecordKind, string> = {
  consumption: 'Consommation',
  emission: 'Émission',
  waste: 'Déchet / bordereau',
  emergency: 'Situation d’urgence',
};

const kindTone: Record<EnvironmentalRecordKind, StatusTone> = {
  consumption: 'info',
  emission: 'warning',
  waste: 'purple',
  emergency: 'danger',
};

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'Le suivi environnemental est indisponible.';

export default function EnvironmentalMonitoringPage({
  context,
  siteId,
  siteName,
}: {
  context: WorkspaceContext;
  siteId: string;
  siteName: string;
}) {
  const [items, setItems] = useState<EnvironmentalMonitoringRecord[]>([]);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [aspectSearch, setAspectSearch] = useState('');
  const [aspectPage, setAspectPage] = useState(0);
  const [aspectTotal, setAspectTotal] = useState(0);
  const [selectedAspectId, setSelectedAspectId] = useState('');
  const [counts, setCounts] = useState({ total: 0, consumption: 0, emissions: 0, waste: 0, emergencies: 0 });
  const [aspects, setAspects] = useState<EnvironmentalAspectList['items']>([]);
  const [kind, setKind] = useState<EnvironmentalRecordKind>('consumption');
  const [filter, setFilter] = useState('');
  const [form, setForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const tenant = context.tenant.id;
  const owners = context.documentReviewers[siteId] || [];

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!siteId) return;
      try {
        const r = await api<EnvironmentalMonitoringList>(
          `environmental-monitoring?siteId=${encodeURIComponent(siteId)}&search=${encodeURIComponent(filter)}&limit=25&offset=${page * 25}`,
          tenant,
          { signal },
        );
        if (!signal?.aborted) {
          setItems(r.items);
          setCounts(r);
          setFilteredTotal(r.filteredTotal);
          setError('');
        }
      } catch (e) {
        if (!signal?.aborted) setError(errorText(e));
      }
    },
    [siteId, tenant, filter, page, reload],
  );

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load]);

  useEffect(() => {
    if (!form || kind !== 'emergency' || !siteId) {
      setAspects([]);
      setAspectTotal(0);
      return;
    }
    const c = new AbortController();
    void api<EnvironmentalAspectList>(
      `environmental-aspects?siteId=${encodeURIComponent(siteId)}&search=${encodeURIComponent(aspectSearch)}&limit=100&offset=${aspectPage * 100}`,
      tenant,
      { signal: c.signal },
    )
      .then((result) => {
        if (!c.signal.aborted) {
          setAspects(result.items.filter((x) => x.isCurrent));
          setAspectTotal(result.total);
          if (aspectPage > 0 && aspectPage * 100 >= result.total) {
            setAspectPage(Math.max(0, Math.ceil(result.total / 100) - 1));
          }
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(errorText(e));
      });
    return () => c.abort();
  }, [form, kind, siteId, tenant, aspectSearch, aspectPage]);

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api('environmental-monitoring', tenant, {
        method: 'POST',
        body: JSON.stringify({
          siteId,
          recordKind: kind,
          title: f.get('title'),
          periodStart: f.get('periodStart'),
          periodEnd: kind === 'emergency' ? f.get('periodStart') : f.get('periodEnd'),
          ...(kind === 'emergency'
            ? { description: f.get('description'), response: f.get('response'), relatedAspectId: selectedAspectId || undefined }
            : { quantity: Number(f.get('quantity')), unit: f.get('unit') }),
          ...(kind === 'emission' && f.get('emissionFactor') !== ''
            ? { emissionFactor: Number(f.get('emissionFactor')), emissionFactorSource: f.get('emissionFactorSource') }
            : {}),
          ...(kind === 'waste' ? { manifestReference: f.get('manifestReference') } : {}),
          ownerId: f.get('ownerId'),
          evidenceReference: f.get('evidenceReference'),
        }),
      });
      setForm(false);
      setPage(0);
      setReload((x) => x + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <div className="eyebrow">ENV-02 · PERFORMANCE & SITUATIONS</div>
          <h2>Suivi environnemental · {siteName}</h2>
          <p>
            Consommations, émissions, déchets et situations d’urgence. Les facteurs carbone sont explicitement sourcés ; aucune
            conversion ni valeur n’est supposée.
          </p>
        </div>
        {context.canWrite && (
          <button
            className="button button-primary"
            disabled={!owners.length}
            onClick={() => {
              setSelectedAspectId('');
              setAspectSearch('');
              setAspectPage(0);
              setForm(true);
            }}
          >
            <Plus size={16} aria-hidden="true" /> Ajouter un relevé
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
          <b>{counts.consumption}</b>
          <span>Relevés de consommation</span>
        </article>
        <article className="panel">
          <b>{counts.emissions}</b>
          <span>Relevés d’émissions</span>
        </article>
        <article className="panel">
          <b>{counts.waste}</b>
          <span>Bordereaux de déchets</span>
        </article>
        <article className="panel">
          <b>{counts.emergencies}</b>
          <span>Situations d’urgence</span>
        </article>
      </div>
      <p className="attachments-hint">Les totaux physiques ne sont pas additionnés entre unités différentes.</p>

      <div className="field-pair">
        <label className="field-label">
          Rechercher
          <input
            className="field-input"
            type="search"
            maxLength={200}
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(0);
            }}
            placeholder="Titre, bordereau ou description"
          />
        </label>
        <label className="field-label">
          Type de relevé à créer
          <select
            className="field-input"
            value={kind}
            onChange={(e) => setKind(e.target.value as EnvironmentalRecordKind)}
          >
            {Object.entries(kindLabel).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="panel">
        <div className="section-title-row">
          <h3>
            <BarChart3 size={18} aria-hidden="true" /> Registre · {counts.total}
          </h3>
        </div>
        {items.length ? (
          <div className="table-scroll">
            <table className="responsive-register" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader">Type / intitulé</th>
                  <th role="columnheader">Période</th>
                  <th role="columnheader">Quantité</th>
                  <th role="columnheader">Indicateur</th>
                  <th role="columnheader">Responsable / preuve</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {items.map((row) => (
                  <tr role="row" key={row.id}>
                    <td role="cell" data-label="Type / intitulé">
                      <StatusBadge tone={kindTone[row.recordKind]} label={kindLabel[row.recordKind]} />
                      <br />
                      <b>{row.title}</b>
                      {row.manifestReference && <div>Bordereau : {row.manifestReference}</div>}
                      {row.description && <div>{row.description}</div>}
                      {row.relatedAspectCode && <div>Aspect lié : {row.relatedAspectCode}</div>}
                    </td>
                    <td role="cell" data-label="Période">
                      {row.periodStart}
                      {row.periodStart !== row.periodEnd ? ` → ${row.periodEnd}` : ''}
                    </td>
                    <td role="cell" data-label="Quantité">
                      {row.quantity === null ? '—' : `${row.quantity} ${row.unit}`}
                    </td>
                    <td role="cell" data-label="Indicateur">
                      {row.co2eKg === null ? '—' : `${row.co2eKg} kg CO₂e`}
                      {row.emissionFactorSource && <div>Facteur : {row.emissionFactorSource}</div>}
                    </td>
                    <td role="cell" data-label="Responsable / preuve">
                      {row.ownerName}
                      <br />
                      <small>{row.evidenceReference}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>{filter ? 'Aucun relevé ne correspond à cette recherche.' : 'Aucun relevé pour ce site.'}</p>
        )}
      </section>

      <RegisterPagination total={filteredTotal} page={page} size={25} busy={busy} onChange={setPage} />

      <BottomDrawer
        open={form}
        onClose={() => setForm(false)}
        title={`Nouveau relevé · ${kindLabel[kind]}`}
        subtitle={`Site : ${siteName}`}
        icon={<BarChart3 size={20} />}
      >
        <form className="audit-plan-form" onSubmit={(e) => void create(e)}>
          <fieldset disabled={busy}>
            <label className="field-label">
              Type de relevé
              <select value={kind} onChange={(e) => setKind(e.target.value as EnvironmentalRecordKind)}>
                {Object.entries(kindLabel).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <div className="field-pair">
              <label className="field-label">
                Intitulé
                <input
                  name="title"
                  required
                  maxLength={300}
                  placeholder={
                    kind === 'waste'
                      ? 'Flux ou catégorie de déchets'
                      : kind === 'emergency'
                        ? 'Nature de l’événement'
                        : 'Source ou type de mesure'
                  }
                />
              </label>
              <label className="field-label">
                Responsable
                <select name="ownerId" required defaultValue={context.actor.id}>
                  {owners.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="field-pair">
              <label className="field-label">
                {kind === 'emergency' ? 'Date de l’événement' : 'Début de période'}
                <input name="periodStart" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
              </label>
              {kind !== 'emergency' && (
                <label className="field-label">
                  Fin de période
                  <input name="periodEnd" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
                </label>
              )}
            </div>
            {kind !== 'emergency' && (
              <div className="field-pair">
                <label className="field-label">
                  Quantité
                  <input name="quantity" type="number" min="0" step="0.000001" required />
                </label>
                <label className="field-label">
                  Unité
                  <input name="unit" required maxLength={40} placeholder="kWh, m³, L, kg…" />
                </label>
              </div>
            )}
            {(kind === 'emission' || kind === 'consumption') && (
              <>
                <div className="field-pair">
                  <label className="field-label">
                    Facteur CO₂e par unité (facultatif)
                    <input name="emissionFactor" type="number" min="0" step="0.000000001" />
                  </label>
                  <label className="field-label">
                    Source/version du facteur
                    <input name="emissionFactorSource" maxLength={2000} placeholder="Référence de méthode, organisme, année, URL" />
                  </label>
                </div>
                <p className="attachments-hint">
                  Si le facteur est renseigné, le CO₂e (kg) est calculé comme quantité × facteur. Vérifiez que le facteur est
                  exprimé en kg CO₂e par unité déclarée.
                </p>
              </>
            )}
            {kind === 'waste' && (
              <label className="field-label">
                Référence du bordereau
                <input name="manifestReference" required maxLength={200} />
              </label>
            )}
            {kind === 'emergency' && (
              <>
                <label className="field-label">
                  Description
                  <textarea name="description" required maxLength={4000} />
                </label>
                <label className="field-label">
                  Réponse, maîtrise et suites immédiates
                  <textarea name="response" required maxLength={4000} />
                </label>
                <label className="field-label">
                  Rechercher un aspect environnemental
                  <input
                    value={aspectSearch}
                    maxLength={200}
                    onChange={(e) => {
                      setAspectSearch(e.target.value);
                      setAspectPage(0);
                    }}
                  />
                </label>
                <label className="field-label">
                  Aspect environnemental associé
                  <select name="relatedAspectId" value={selectedAspectId} onChange={(e) => setSelectedAspectId(e.target.value)}>
                    <option value="">Aucun rattachement</option>
                    {selectedAspectId && !aspects.some((a) => a.id === selectedAspectId) && (
                      <option value={selectedAspectId}>Aspect précédemment sélectionné</option>
                    )}
                    {aspects.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} · {a.activity} — {a.aspect}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="document-commands">
                  <button
                    type="button"
                    className="button button-outline"
                    disabled={aspectPage === 0}
                    onClick={() => setAspectPage((value) => value - 1)}
                  >
                    Aspects précédents
                  </button>
                  <span>
                    {aspectTotal} résultat(s) · page {aspectPage + 1} sur {Math.max(1, Math.ceil(aspectTotal / 100))}
                  </span>
                  <button
                    type="button"
                    className="button button-outline"
                    disabled={(aspectPage + 1) * 100 >= aspectTotal}
                    onClick={() => setAspectPage((value) => value + 1)}
                  >
                    Aspects suivants
                  </button>
                </div>
              </>
            )}
            <label className="field-label">
              Référence de preuve
              <input name="evidenceReference" required maxLength={2000} />
            </label>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setForm(false)}>
                Annuler
              </button>
              <button className="button button-primary">Enregistrer</button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>
    </div>
  );
}
