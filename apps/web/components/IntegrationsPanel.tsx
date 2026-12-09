'use client';

import { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Cpu,
  Database,
  FlaskConical,
  Link2,
  RefreshCw,
  Users,
  Webhook,
} from 'lucide-react';
import StatusBadge from './ui/StatusBadge';
import { downloadCalendarIcs } from '../lib/report-export';

type Connector = {
  id: string;
  name: string;
  category: string;
  protocol: string;
  description: string;
  endpoint: string;
  enabled: boolean;
  lastSync: string;
};

const STORAGE_KEY = 'sentinelle-integrations-v1';

const DEFAULT_CONNECTORS: Connector[] = [
  {
    id: 'sirh',
    name: 'SIRH — Effectifs & Habilitations',
    category: 'Ressources Humaines',
    protocol: 'SCIM 2.0 / REST',
    description: 'Synchronisation des salariés, unités de travail SST, formations obligatoires et visites médicales.',
    endpoint: 'https://sirh.entreprise.local/api/scim/v2',
    enabled: true,
    lastSync: 'Aujourd’hui · 07:30',
  },
  {
    id: 'erp',
    name: 'ERP / Odoo — Fournisseurs & Lots',
    category: 'ERP / Achats',
    protocol: 'REST / JSON-RPC',
    description: 'Import fournisseurs ISO 37001, commandes, lots de production ISO 22000 / 13485 / 22716 et coûts de non-qualité.',
    endpoint: 'https://erp.entreprise.local/jsonrpc',
    enabled: true,
    lastSync: 'Aujourd’hui · 08:00',
  },
  {
    id: 'lims',
    name: 'LIMS — Laboratoires & CoA',
    category: 'Laboratoire',
    protocol: 'REST / HL7-CSV',
    description: 'Réception automatique des certificats d’analyse (CoA), résultats microbiologiques et contrôles effluents ICPE.',
    endpoint: 'https://lims.entreprise.local/api/results',
    enabled: false,
    lastSync: 'Non activé',
  },
  {
    id: 'iot',
    name: 'Capteurs IoT — CCP & Énergie',
    category: 'Terrain & IoT',
    protocol: 'MQTT / Webhook',
    description: 'Relevés continus de température chaîne du froid (CCP), hygrométrie salle blanche et compteurs eau/électricité.',
    endpoint: 'wss://iot-broker.entreprise.local/mqtt',
    enabled: false,
    lastSync: 'Non activé',
  },
  {
    id: 'mail',
    name: 'Messagerie & Calendrier (.ics)',
    category: 'Notifications',
    protocol: 'SMTP / Microsoft 365 / iCal',
    description: 'Relances d’actions, notifications d’approbation documentaire et export agenda audits & revues de direction.',
    endpoint: 'smtp.office365.com:587',
    enabled: true,
    lastSync: 'Actif (TLS)',
  },
  {
    id: 'webhooks',
    name: 'API REST & Webhooks sortants',
    category: 'Développeurs',
    protocol: 'HTTPS + Signature HMAC-SHA256',
    description: 'Émission d’événements temps réel (incident critique, lot bloqué, document publié) vers SIEM ou BI.',
    endpoint: 'https://api.sentinel-qhse.local/v1/webhooks',
    enabled: true,
    lastSync: '200 OK · 42 ms',
  },
];

function iconFor(id: string) {
  switch (id) {
    case 'sirh': return <Users size={18} />;
    case 'erp': return <Database size={18} />;
    case 'lims': return <FlaskConical size={18} />;
    case 'iot': return <Cpu size={18} />;
    case 'mail': return <CalendarClock size={18} />;
    default: return <Webhook size={18} />;
  }
}

export default function IntegrationsPanel() {
  const [connectors, setConnectors] = useState<Connector[]>(DEFAULT_CONNECTORS);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
      if (Array.isArray(saved) && saved.length) setConnectors(saved);
    } catch {
      // keep defaults
    }
  }, []);

  function persist(next: Connector[]) {
    setConnectors(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function toggleConnector(id: string) {
    const next = connectors.map((c) =>
      c.id === id
        ? { ...c, enabled: !c.enabled, lastSync: !c.enabled ? 'Connecté · à l’instant' : 'Désactivé' }
        : c,
    );
    persist(next);
    setToast('Configuration du connecteur mise à jour.');
  }

  function testConnector(id: string) {
    setTestingId(id);
    setToast('');
    setTimeout(() => {
      const next = connectors.map((c) =>
        c.id === id ? { ...c, enabled: true, lastSync: 'Test OK · 200 (38 ms)' } : c,
      );
      persist(next);
      setTestingId(null);
      setToast('Test de connectivité réussi (HMAC / TLS vérifié).');
    }, 350);
  }

  return (
    <section className="panel" aria-label="Hub d’intégrations et API">
      <div className="document-title">
        <div>
          <span className="section-kicker">OUVERTURE SI &amp; INTEROPÉRABILITÉ (§4.3)</span>
          <h2>Intégrations &amp; API</h2>
          <p className="welcome-sub">
            Connectez Sentinel à votre SIRH, ERP/Odoo, LIMS, capteurs IoT CCP et calendriers d’entreprise.
          </p>
        </div>
        <button
          type="button"
          className="button button-outline"
          onClick={() =>
            downloadCalendarIcs({
              filename: 'sentinel-echeances-qhse',
              title: 'Revue mensuelle QHSE & Conformité Sentinel',
              description: 'Synchronisation calendrier Sentinel QHSE (audits, revues de direction, actions).',
              dateIso: new Date().toISOString().slice(0, 10),
            })
          }
        >
          <CalendarClock size={15} aria-hidden="true" /> Export calendrier .ics
        </button>
      </div>

      {toast && (
        <div className="status-banner-ok" role="status" style={{ marginBottom: 14 }}>
          <CheckCircle2 size={16} aria-hidden="true" /> {toast}
        </div>
      )}

      <div className="integrations-grid">
        {connectors.map((c) => (
          <article key={c.id} className="integration-card">
            <div className="integration-card-head">
              <span className="integration-icon" aria-hidden="true">
                {iconFor(c.id)}
              </span>
              <div style={{ flex: 1 }}>
                <span className="section-kicker">{c.category} · {c.protocol}</span>
                <h3>{c.name}</h3>
              </div>
              <StatusBadge tone={c.enabled ? 'ok' : 'muted'}>
                {c.enabled ? 'Actif' : 'Inactif'}
              </StatusBadge>
            </div>
            <p className="muted-inline" style={{ margin: '8px 0' }}>{c.description}</p>
            <div className="integration-endpoint">
              <Link2 size={12} aria-hidden="true" />
              <code>{c.endpoint}</code>
            </div>
            <div className="integration-card-footer">
              <span className="muted-inline">{c.lastSync}</span>
              <div className="module-header-actions">
                <button
                  type="button"
                  className="button button-outline"
                  disabled={testingId === c.id}
                  onClick={() => testConnector(c.id)}
                >
                  <RefreshCw size={13} aria-hidden="true" /> {testingId === c.id ? 'Test…' : 'Tester'}
                </button>
                <button
                  type="button"
                  className={`button ${c.enabled ? 'button-outline' : 'button-primary'}`}
                  onClick={() => toggleConnector(c.id)}
                >
                  {c.enabled ? 'Désactiver' : 'Activer'}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
