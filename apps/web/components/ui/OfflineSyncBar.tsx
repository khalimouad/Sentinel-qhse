'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CloudOff, PlusCircle, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import type { WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../../lib/use-workspace';
import {
  enqueueOfflineItem,
  readOfflineQueue,
  subscribeOfflineQueue,
  writeOfflineQueue,
  type OfflineQueueItem,
} from '../../lib/offline-queue';
import BottomDrawer from './BottomDrawer';

export default function OfflineSyncBar({
  context,
  siteName,
}: {
  context: WorkspaceContext;
  siteName: string;
}) {
  const scope = useMemo(
    () => ({ tenantId: context.tenant.id, actorId: context.actor.id }),
    [context.tenant.id, context.actor.id],
  );
  const [online, setOnline] = useState(true);
  const [queue, setQueue] = useState<OfflineQueueItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const activeSite = context.sites.find((s) => s.name === siteName) || context.sites[0];

  const syncQueue = useCallback(async () => {
    if (!context.canWrite) return;
    const items = readOfflineQueue(scope);
    if (!items.length || syncing) return;
    setSyncing(true);
    setNotice('');
    const remaining: OfflineQueueItem[] = [];
    let syncedCount = 0;

    for (const item of items) {
      // Double-check user & tenant binding before replaying
      if (item.tenantId !== scope.tenantId || item.actorId !== scope.actorId) continue;
      try {
        await api(item.path, scope.tenantId, {
          method: 'POST',
          body: JSON.stringify(item.payload),
        });
        syncedCount++;
      } catch {
        remaining.push(item);
      }
    }

    writeOfflineQueue(scope, remaining);
    setQueue(remaining);
    setSyncing(false);
    if (syncedCount > 0) {
      setNotice(`${syncedCount} saisie(s) terrain synchronisée(s) sous votre compte.`);
    }
  }, [context.canWrite, scope, syncing]);

  useEffect(() => {
    setOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    setQueue(readOfflineQueue(scope));

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }

    const onOnline = () => {
      setOnline(true);
      void syncQueue();
    };
    const onOffline = () => setOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const unsub = subscribeOfflineQueue(() => setQueue(readOfflineQueue(scope)));
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsub();
    };
  }, [scope, syncQueue]);

  function handleOfflineCapture(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!context.canWrite) return;
    const form = new FormData(e.currentTarget);
    const title = String(form.get('title') || '').trim();
    const description = String(form.get('description') || '').trim();
    const kind = String(form.get('kind') || 'near_miss');
    const severity = String(form.get('severity') || 'medium');
    if (!title || !description || !activeSite) return;

    enqueueOfflineItem(scope, {
      kind: 'report',
      path: 'reports',
      title,
      payload: {
        siteId: activeSite.id,
        title,
        description,
        kind,
        severity,
        occurredAt: new Date().toISOString(),
        currency: 'XOF',
        safetyRelated: false,
      },
    });
    setQueue(readOfflineQueue(scope));
    setDrawerOpen(false);
    setNotice('Saisie enregistrée localement pour votre compte (prête pour synchronisation).');
  }

  if (online && queue.length === 0 && !notice) {
    return null;
  }

  return (
    <>
      <div className={`offline-sync-bar ${online ? 'is-online' : 'is-offline'}`} role="status">
        <div className="offline-sync-info">
          {online ? <Wifi size={15} aria-hidden="true" /> : <WifiOff size={15} aria-hidden="true" />}
          <span>
            {!online
              ? 'Mode hors connexion actif — vos saisies sont isolées à votre compte sur cet appareil.'
              : notice || `${queue.length} saisie(s) terrain en attente de synchronisation pour ${context.actor.name}.`}
          </span>
        </div>
        <div className="offline-sync-actions">
          {!online && context.canWrite && (
            <button type="button" className="button button-outline" onClick={() => setDrawerOpen(true)}>
              <PlusCircle size={14} aria-hidden="true" /> Saisie terrain hors ligne
            </button>
          )}
          {queue.length > 0 && online && context.canWrite && (
            <button type="button" className="button button-primary" disabled={syncing} onClick={() => void syncQueue()}>
              <RefreshCw size={14} aria-hidden="true" /> {syncing ? 'Synchronisation…' : `Synchroniser (${queue.length})`}
            </button>
          )}
        </div>
      </div>

      <BottomDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Saisie terrain hors connexion"
        subtitle={`Liée au compte ${context.actor.name} · synchronisée dès le retour du réseau.`}
      >
        <form className="audit-plan-form" onSubmit={handleOfflineCapture}>
          <label className="field-label">
            Titre du constat / presqu’accident
            <input name="title" className="field-input" placeholder="Ex. : Fuite huile compresseur zone B" required />
          </label>
          <div className="field-pair">
            <label className="field-label">
              Type
              <select name="kind" className="field-input" defaultValue="near_miss">
                <option value="near_miss">Presqu’accident</option>
                <option value="incident">Incident</option>
                <option value="nonconformity">Non-conformité</option>
              </select>
            </label>
            <label className="field-label">
              Gravité
              <select name="severity" className="field-input" defaultValue="medium">
                <option value="low">Faible</option>
                <option value="medium">Moyenne</option>
                <option value="high">Élevée</option>
                <option value="critical">Critique</option>
              </select>
            </label>
          </div>
          <label className="field-label">
            Description terrain
            <textarea name="description" rows={3} className="field-input" required />
          </label>
          <div className="drawer-actions">
            <button type="button" className="button button-outline" onClick={() => setDrawerOpen(false)}>Annuler</button>
            <button type="submit" className="button button-primary">
              <CloudOff size={14} aria-hidden="true" /> Enregistrer hors ligne
            </button>
          </div>
        </form>
      </BottomDrawer>
    </>
  );
}
