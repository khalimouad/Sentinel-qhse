'use client';
import { useEffect, useRef, useState } from 'react';
import { Plus, Sliders } from 'lucide-react';
import type { WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import BottomDrawer from './ui/BottomDrawer';
import { StatusBadge } from './ui/StatusBadge';

type Rule = { id: string; kind: 'gift' | 'donation'; currency: string; amount: string; version: number; createdAt: string };

export default function EthicsThresholds({ context, initialSiteId }: { context: WorkspaceContext; initialSiteId?: string }) {
  const [siteId, setSiteId] = useState(initialSiteId || context.sites[0]?.id || '');
  const [items, setItems] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const attempt = useRef<{ payload: string; key: string } | null>(null);

  useEffect(() => {
    if (!siteId) return;
    const c = new AbortController();
    setLoading(true);
    setError('');
    void api<{ items: Rule[] }>(`ethics/thresholds?siteId=${encodeURIComponent(siteId)}`, context.tenant.id, { signal: c.signal })
      .then((result) => {
        if (!c.signal.aborted) setItems(result.items);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Seuils indisponibles.');
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [context.tenant.id, siteId, reload]);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = { siteId, kind: String(form.get('kind')), currency: String(form.get('currency')), amount: String(form.get('amount')) };
    const payload = JSON.stringify(body);
    if (!attempt.current || attempt.current.payload !== payload) attempt.current = { payload, key: crypto.randomUUID() };
    setBusy(true);
    setError('');
    try {
      await api('ethics/thresholds', context.tenant.id, {
        method: 'POST',
        body: JSON.stringify({ ...body, idempotencyKey: attempt.current.key }),
      });
      attempt.current = null;
      setOpenDrawer(false);
      setReload((v) => v + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="panel">
      <summary>
        <Sliders size={15} aria-hidden="true" /> Seuils de validation des cadeaux et dons
      </summary>
      <div className="section-title-row" style={{ marginTop: 10 }}>
        <label className="field-label" style={{ flex: 1 }}>
          Site
          <select value={siteId} onChange={(e) => setSiteId(e.target.value)} disabled={busy}>
            {context.sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </label>
        {context.tenant.role === 'admin' && (
          <button type="button" className="button button-primary" disabled={busy || !siteId} onClick={() => setOpenDrawer(true)}>
            <Plus size={14} aria-hidden="true" /> Nouveau seuil
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Chargement…</p>
      ) : items.length ? (
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <strong>{item.kind === 'gift' ? 'Cadeau / invitation' : 'Don / parrainage'}</strong> · {item.amount} {item.currency}{' '}
              <StatusBadge tone="info" compact label={`v${item.version}`} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="attachments-hint">Aucun seuil configuré pour ce site.</p>
      )}

      <BottomDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Définir un seuil de validation"
        subtitle="Au-delà de ce montant (sans conversion de devise), une décision administrateur est requise."
        icon={<Sliders size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={(e) => void save(e)}>
          <fieldset disabled={busy}>
            <div className="field-pair">
              <label className="field-label">
                Type
                <select name="kind">
                  <option value="gift">Cadeau ou invitation</option>
                  <option value="donation">Don ou parrainage</option>
                </select>
              </label>
              <label className="field-label">
                Devise
                <select name="currency" defaultValue="XOF">
                  {['XOF', 'XAF', 'MAD', 'EUR', 'USD', 'GBP'].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field-label">
              Seuil
              <input name="amount" required inputMode="decimal" pattern="[0-9]{1,12}([.][0-9]{1,2})?" placeholder="50000" />
            </label>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setOpenDrawer(false)}>
                Annuler
              </button>
              <button className="button button-primary" disabled={busy || !siteId}>
                Enregistrer
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>
    </details>
  );
}
