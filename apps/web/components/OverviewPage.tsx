'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleAlert,
  ClipboardCheck,
  FileText,
  ListChecks,
  MessageSquare,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  TriangleAlert,
} from 'lucide-react';
import type { Action, OverviewSummary, WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import ActionDiscussion from './ActionDiscussion';

interface Props {
  context: WorkspaceContext | null;
  siteName: string;
  reload: number;
  onNavigate: (page: string) => void;
  onCreateAction?: () => void;
  onActionChanged: () => Promise<void>;
  onOpenReport: (id: string) => void;
  onOpenAction: (title: string) => void;
  onOpenHlsDiagnostic?: (diagnosticId: string, clauseId: string, siteId: string) => void;
}

const ROLE_GREETINGS: Record<string, string> = {
  admin: 'Vue direction & pilotage QHSE',
  manager: 'Pilotage opérationnel QHSE',
  reader: 'Espace collaborateur & documents',
};

export default function OverviewPage({
  context,
  siteName,
  reload,
  onNavigate,
  onCreateAction,
  onActionChanged,
  onOpenReport,
  onOpenAction,
  onOpenHlsDiagnostic,
}: Props) {
  const [data, setData] = useState<OverviewSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [discussion, setDiscussion] = useState<Action | null>(null);
  const alive = useRef(true);
  const pending = useRef(false);

  const tenant = context?.tenant.id;
  const siteId = context?.sites.find((site) => site.name === siteName)?.id;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError('');
    setLoading(true);

    if (!tenant) {
      setLoading(false);
      setError('Votre espace doit être connecté avant de charger les indicateurs.');
      return () => controller.abort();
    }

    if (siteName !== 'Tous les sites' && !siteId) {
      setLoading(false);
      setError('Ce site n’est plus accessible. Sélectionnez un site autorisé.');
      return () => controller.abort();
    }

    const params = new URLSearchParams();
    if (siteId) params.set('siteId', siteId);

    void api<OverviewSummary>(`overview?${params}`, tenant, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Impossible de charger les indicateurs.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [tenant, siteId, siteName, revision, reload]);

  async function complete(action: Action) {
    if (!context?.canWrite || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api<Action>(`actions/${action.id}`, context.tenant.id, {
        method: 'PATCH',
        body: JSON.stringify({ version: action.version, status: 'closed' }),
      });
      await onActionChanged().catch(() => {
        if (alive.current) {
          setNotice('Action clôturée. Actualisez le plan d’actions pour le recharger.');
        }
      });
      if (alive.current) setRevision((value) => value + 1);
    } catch (err) {
      if (alive.current) {
        setError(err instanceof Error ? err.message : 'Mise à jour impossible.');
      }
    } finally {
      pending.current = false;
      if (alive.current) setBusy(false);
    }
  }

  async function openHlsSource(action: Action) {
    if (!action.hlsDiagnosticClauseId || !context) return;
    setBusy(true);
    setError('');
    try {
      const source = await api<{ diagnosticId: string; siteId: string; clauseId: string }>(
        `hls-diagnostics/clauses/${action.hlsDiagnosticClauseId}/source`,
        context.tenant.id,
      );
      onOpenHlsDiagnostic?.(source.diagnosticId, source.clauseId, source.siteId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Source du diagnostic indisponible.');
    } finally {
      setBusy(false);
    }
  }

  const tasks = data?.myActions.items ?? [];
  const roleSubtitle = context
    ? ROLE_GREETINGS[context.tenant.role] || 'Pilotage QHSE'
    : 'Pilotage QHSE';

  return (
    <div className="page-content overview-live">
      <header className="work-heading">
        <div>
          <p className="work-heading-scope">
            {siteName} · {roleSubtitle}
          </p>
          <h1>Vue d’ensemble</h1>
        </div>
        <button
          type="button"
          className="button button-outline"
          disabled={busy || loading}
          onClick={() => setRevision((value) => value + 1)}
        >
          <RefreshCw size={15} />
          Actualiser
        </button>
      </header>

      <section className="quick-actions-bar" aria-label="Actions rapides">
        <button
          type="button"
          className="quick-action-btn quick-action-primary"
          onClick={() => onNavigate('Signaler')}
        >
          <CircleAlert size={16} />
          <span>Signaler un événement</span>
        </button>
        {context?.canWrite ? (
          <>
            <button
              type="button"
              className="quick-action-btn"
              onClick={() => (onCreateAction ? onCreateAction() : onNavigate('Mes actions'))}
            >
              <Plus size={16} />
              <span>Nouvelle action</span>
            </button>
            <button
              type="button"
              className="quick-action-btn"
              onClick={() => onNavigate('Audits')}
            >
              <ClipboardCheck size={16} />
              <span>Audits</span>
            </button>
            <button
              type="button"
              className="quick-action-btn"
              onClick={() => onNavigate('Risques')}
            >
              <Shield size={16} />
              <span>Registre des risques</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="quick-action-btn"
              onClick={() => onNavigate('Documents')}
            >
              <FileText size={16} />
              <span>Consulter les documents</span>
            </button>
            <button
              type="button"
              className="quick-action-btn"
              onClick={() => onNavigate('Mes actions')}
            >
              <ListChecks size={16} />
              <span>Mes actions</span>
            </button>
          </>
        )}
      </section>

      {notice && (
        <p className="report-privacy" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="document-error" role="alert">
          {error}{' '}
          <button
            type="button"
            className="button button-outline"
            disabled={busy}
            onClick={() => setRevision((value) => value + 1)}
          >
            Réessayer
          </button>
        </p>
      )}

      {loading ? (
        <section className="panel overview-loading" role="status">
          Chargement des indicateurs…
        </section>
      ) : !data ? (
        <section className="panel overview-loading">
          Les indicateurs ne sont pas disponibles. Actualisez la page ou réessayez.
        </section>
      ) : (
        <>
          <section className="dashboard-kpis" aria-label="Indicateurs clés QHSE">
            <Metric
              label="Incidents ouverts"
              value={data.reports.open}
              detail={`${data.reports.criticalOpen} critique(s)`}
              icon={<TriangleAlert size={18} />}
              tone="metric-red"
              onClick={() => onNavigate('Incidents & NC')}
            />
            <Metric
              label="Audits planifiés"
              value={data.audits?.planned ?? null}
              detail={
                data.audits
                  ? `${data.audits.overdue} en retard`
                  : 'Réservé aux responsables habilités'
              }
              icon={<ClipboardCheck size={18} />}
              tone="metric-green"
              onClick={data.audits ? () => onNavigate('Audits') : undefined}
            />
            <Metric
              label="Actions ouvertes"
              value={data.actions.open}
              detail={`${data.actions.overdue} en retard · ${data.actions.total} au total`}
              icon={<ListChecks size={18} />}
              tone="metric-blue"
              onClick={() => onNavigate('Mes actions')}
            />
            <Metric
              label="Risques critiques"
              value={data.risks?.critical ?? null}
              detail={
                data.risks
                  ? `${data.risks.tracked} risques suivis`
                  : 'Réservé aux responsables habilités'
              }
              icon={<ShieldAlert size={18} />}
              tone="metric-amber"
              onClick={data.risks ? () => onNavigate('Risques') : undefined}
            />
          </section>

          <section className="panel work-queue" aria-labelledby="work-queue-title">
            <header className="work-queue-header">
              <div>
                <span className="section-kicker">À TRAITER</span>
                <h2 id="work-queue-title">Mes échéances</h2>
                <p>
                  {data.myActions.open} ouverte(s) · {data.myActions.overdue} en retard · référence{' '}
                  {data.asOfDate} UTC
                </p>
              </div>
              <button
                type="button"
                className="panel-text-link"
                onClick={() => onNavigate('Mes actions')}
              >
                Toutes mes actions <ArrowRight size={15} />
              </button>
            </header>

            {tasks.length ? (
              <ul className="work-queue-list">
                {tasks.slice(0, 6).map((action) => {
                  const overdue = Boolean(action.dueDate && action.dueDate < data.asOfDate);
                  return (
                    <li key={action.id} className="work-queue-item">
                      <CalendarDays size={17} className="work-queue-icon" aria-hidden="true" />
                      <button
                        type="button"
                        className="work-task"
                        onClick={() => onOpenAction(action.title)}
                      >
                        <strong>{action.title}</strong>
                        <span>
                          {action.siteName}
                          {action.origin ? ` · ${action.origin}` : ''}
                        </span>
                      </button>
                      <span className="work-due" data-overdue={overdue}>
                        {overdue && 'En retard · '}
                        {action.dueDate ? formatDate(action.dueDate) : 'Sans échéance'}
                      </span>
                      <div className="work-item-actions">
                        {action.hlsDiagnosticClauseId && onOpenHlsDiagnostic && (
                          <button
                            type="button"
                            className="icon-button icon-button-subtle"
                            title={`Clause ${action.hlsDiagnosticClauseRef || ''}`}
                            aria-label="Ouvrir la clause HLS source"
                            disabled={busy}
                            onClick={() => void openHlsSource(action)}
                          >
                            <ClipboardCheck size={15} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-button icon-button-subtle"
                          aria-label={`Commentaires : ${action.title}`}
                          disabled={busy}
                          onClick={() => setDiscussion(action)}
                        >
                          <MessageSquare size={15} />
                        </button>
                        {context?.canWrite && (
                          <button
                            type="button"
                            className="work-complete"
                            aria-label={`Clôturer : ${action.title}`}
                            disabled={busy}
                            onClick={() => void complete(action)}
                          >
                            <Check size={16} />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="work-empty">Aucune action personnelle à échéance dans ce périmètre.</p>
            )}
          </section>

          <section className="dashboard-section" aria-labelledby="pilotage-heading">
            <div className="dashboard-section-header">
              <h2 id="pilotage-heading">Indicateurs & pilotage</h2>
              <span>Données consolidées au {data.asOfDate} UTC</span>
            </div>

            <div className="dashboard-main-panels">
              <section className="panel dashboard-panel trend-panel">
                <PanelHeading
                  kicker="ACTIVITÉ DES ACTIONS · 30 JOURS"
                  title="Actions créées et clôturées"
                  action="Voir les actions"
                  onAction={() => onNavigate('Mes actions')}
                />
                <ActionActivity days={data.activity.days} />
              </section>

              <section className="panel dashboard-panel risk-matrix-panel">
                <PanelHeading
                  kicker="EXPOSITION RÉSIDUELLE"
                  title="Matrice des risques (5 × 5)"
                  action={data.risks ? 'Ouvrir le registre' : undefined}
                  onAction={() => onNavigate('Risques')}
                />
                {data.risks ? (
                  <RiskMatrix matrix={data.risks.matrix} />
                ) : (
                  <RestrictedMessage />
                )}
              </section>

              <section className="panel dashboard-panel recent-reports-panel">
                <PanelHeading
                  kicker="DERNIERS SIGNALEMENTS"
                  title="Incidents & non-conformités"
                  action="Tout afficher"
                  onAction={() => onNavigate('Incidents & NC')}
                />
                {data.latestReports.length ? (
                  <div
                    className="recent-reports-table"
                    role="table"
                    aria-label="Derniers signalements"
                  >
                    <div className="recent-report-row table-head" role="row">
                      <span>Référence</span>
                      <span>Signalement</span>
                      <span>Gravité</span>
                      <span>Date</span>
                    </div>
                    {data.latestReports.map((report) => (
                      <button
                        type="button"
                        role="row"
                        className="recent-report-row"
                        key={report.id}
                        onClick={() => onOpenReport(report.id)}
                      >
                        <span className="report-reference">
                          {report.id.slice(0, 8).toUpperCase()}
                        </span>
                        <span className="recent-report-title">
                          <b>{report.title}</b>
                          <small>
                            {report.siteName} · {kindLabel(report.kind)}
                          </small>
                        </span>
                        <span>
                          <em className={`severity-pill severity-${report.severity}`}>
                            {severityLabel(report.severity)}
                          </em>
                        </span>
                        <span className="recent-report-date">
                          {formatDate(report.occurredAt)}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <EmptyMessage>Aucun signalement ouvert dans ce périmètre.</EmptyMessage>
                )}
              </section>

              <section className="indicator-breakdowns" aria-label="Suivi par registre">
                <article className="panel breakdown-card">
                  <h3>Actions</h3>
                  <CountBreakdown
                    rows={[
                      ['Ouvertes', data.actions.open],
                      ['En retard', data.actions.overdue],
                      ['Clôturées', data.actions.closed],
                    ]}
                  />
                  <button
                    type="button"
                    className="panel-text-link"
                    onClick={() => onNavigate('Mes actions')}
                  >
                    Voir les actions <ArrowRight size={14} />
                  </button>
                </article>

                <article className="panel breakdown-card">
                  <h3>Audits</h3>
                  {data.audits ? (
                    <>
                      <CountBreakdown
                        rows={[
                          ['Planifiés', data.audits.planned],
                          ['En cours', data.audits.inProgress],
                          ['Terminés', data.audits.completed],
                          ['En retard', data.audits.overdue],
                        ]}
                      />
                      <button
                        type="button"
                        className="panel-text-link"
                        onClick={() => onNavigate('Audits')}
                      >
                        Voir les audits <ArrowRight size={14} />
                      </button>
                    </>
                  ) : (
                    <RestrictedMessage />
                  )}
                </article>

                <article className="panel breakdown-card">
                  <h3>Conformité</h3>
                  {data.compliance ? (
                    <>
                      <CountBreakdown
                        rows={[
                          ['Conformes', data.compliance.compliant],
                          ['Partielles', data.compliance.partial],
                          ['Non conformes', data.compliance.noncompliant],
                          ['À évaluer', data.compliance.notAssessed],
                        ]}
                      />
                      <p className="breakdown-note">
                        {data.compliance.unverified} source(s) à vérifier ·{' '}
                        {data.compliance.overdue} revue(s) dépassée(s)
                      </p>
                      <button
                        type="button"
                        className="panel-text-link"
                        onClick={() => onNavigate('Conformité')}
                      >
                        Voir les obligations <ArrowRight size={14} />
                      </button>
                    </>
                  ) : (
                    <RestrictedMessage />
                  )}
                </article>
              </section>
            </div>
          </section>
        </>
      )}

      {context && discussion && (
        <ActionDiscussion
          key={`${context.tenant.id}.${discussion.id}`}
          context={context}
          actionId={discussion.id}
          title={discussion.title}
          onClose={() => setDiscussion(null)}
        />
      )}
    </div>
  );
}

function Metric({
  label,
  value,
  detail,
  icon,
  tone,
  onClick,
}: {
  label: string;
  value: number | null;
  detail: string;
  icon: ReactNode;
  tone: string;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <div className="metric-top">
        <span className="metric-label">{label}</span>
        <span className={`metric-icon ${tone}`}>{icon}</span>
      </div>
      <strong className="metric-value">{value ?? '—'}</strong>
      <small className="metric-detail">{detail}</small>
    </>
  );

  if (onClick) {
    return (
      <button type="button" className="dashboard-metric dashboard-metric-interactive" onClick={onClick}>
        {inner}
      </button>
    );
  }
  return <article className="dashboard-metric">{inner}</article>;
}

function PanelHeading({
  kicker,
  title,
  action,
  onAction,
}: {
  kicker: string;
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="dashboard-panel-heading">
      <div>
        <span className="section-kicker">{kicker}</span>
        <h3>{title}</h3>
      </div>
      {action && onAction && (
        <button type="button" className="panel-text-link" onClick={onAction}>
          {action}
          <ArrowRight size={14} />
        </button>
      )}
    </div>
  );
}

function ActionActivity({ days }: { days: OverviewSummary['activity']['days'] }) {
  const max = Math.max(1, ...days.flatMap((day) => [day.created, day.closed]));
  const width = 560;
  const height = 168;
  const left = 34;
  const right = 12;
  const top = 12;
  const bottom = 25;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const point = (value: number, index: number) =>
    `${left + (days.length <= 1 ? plotWidth / 2 : (index / (days.length - 1)) * plotWidth)},${
      top + plotHeight - (value / max) * plotHeight
    }`;

  const created = days.map((day, index) => point(day.created, index)).join(' ');
  const closed = days.map((day, index) => point(day.closed, index)).join(' ');

  return (
    <div className="activity-chart-wrap">
      <div className="chart-legend">
        <span>
          <i className="legend-created" />
          Créées
        </span>
        <span>
          <i className="legend-closed" />
          Clôturées
        </span>
      </div>
      {days.some((day) => day.created || day.closed) ? (
        <svg
          className="activity-chart"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Évolution quotidienne des actions créées et clôturées sur les trente derniers jours"
        >
          <title>Évolution quotidienne des actions créées et clôturées</title>
          {[0, 0.5, 1].map((fraction, index) => (
            <g key={index}>
              <line
                x1={left}
                x2={width - right}
                y1={top + plotHeight * fraction}
                y2={top + plotHeight * fraction}
                className="chart-grid-line"
              />
              <text
                x={left - 8}
                y={top + plotHeight * fraction + 4}
                textAnchor="end"
                className="chart-axis-label"
              >
                {Math.round(max * (1 - fraction))}
              </text>
            </g>
          ))}
          <polyline points={created} className="chart-line chart-created" />
          <polyline points={closed} className="chart-line chart-closed" />
          {days.map((day, index) =>
            day.created || day.closed ? (
              <g key={day.date}>
                <circle
                  cx={
                    left +
                    (days.length <= 1 ? plotWidth / 2 : (index / (days.length - 1)) * plotWidth)
                  }
                  cy={top + plotHeight - (day.created / max) * plotHeight}
                  r="3"
                  className="chart-point-created"
                />
                <circle
                  cx={
                    left +
                    (days.length <= 1 ? plotWidth / 2 : (index / (days.length - 1)) * plotWidth)
                  }
                  cy={top + plotHeight - (day.closed / max) * plotHeight}
                  r="3"
                  className="chart-point-closed"
                />
              </g>
            ) : null,
          )}
          <text x={left} y={height - 5} className="chart-axis-label">
            {formatShortDate(days[0]?.date)}
          </text>
          <text x={left + plotWidth / 2} y={height - 5} textAnchor="middle" className="chart-axis-label">
            {formatShortDate(days[Math.floor((days.length - 1) / 2)]?.date)}
          </text>
          <text x={left + plotWidth} y={height - 5} textAnchor="end" className="chart-axis-label">
            {formatShortDate(days.at(-1)?.date)}
          </text>
        </svg>
      ) : (
        <EmptyMessage>
          Aucun événement de création ou de clôture enregistré sur les 30 derniers jours.
        </EmptyMessage>
      )}
    </div>
  );
}

function RiskMatrix({ matrix }: { matrix: NonNullable<OverviewSummary['risks']>['matrix'] }) {
  const count = (likelihood: number, severity: number) =>
    matrix.find((cell) => cell.likelihood === likelihood && cell.severity === severity)?.count || 0;

  return (
    <div className="risk-matrix-wrap">
      <div className="matrix-y-label">Vraisemblance</div>
      <div className="risk-matrix-content">
        <div className="risk-matrix">
          <span className="matrix-empty" />
          {[1, 2, 3, 4, 5].map((n) => (
            <span className="matrix-axis" key={`top-${n}`}>
              {n}
            </span>
          ))}
          {[5, 4, 3, 2, 1].flatMap((likelihood) => [
            <span className="matrix-axis" key={`left-${likelihood}`}>
              {likelihood}
            </span>,
            ...[1, 2, 3, 4, 5].map((severity) => {
              const value = count(likelihood, severity);
              return (
                <span
                  key={`${likelihood}-${severity}`}
                  className={`matrix-cell ${riskTone(likelihood * severity)}`}
                  aria-label={`${value} risque(s), vraisemblance ${likelihood}, gravité ${severity}`}
                  title={`${value} risque(s) · V${likelihood} × G${severity}`}
                >
                  {value || ''}
                </span>
              );
            }),
          ])}
        </div>
        <div className="matrix-x-label">Gravité</div>
        <div className="matrix-legend">
          <span>
            <i className="matrix-critical" />
            Critique
          </span>
          <span>
            <i className="matrix-high" />
            Élevé
          </span>
          <span>
            <i className="matrix-moderate" />
            Modéré
          </span>
          <span>
            <i className="matrix-low" />
            Faible
          </span>
        </div>
      </div>
    </div>
  );
}

function CountBreakdown({ rows }: { rows: [string, number][] }) {
  return (
    <dl>
      {rows.map(([label, count]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{count}</dd>
        </div>
      ))}
    </dl>
  );
}

function RestrictedMessage() {
  return (
    <EmptyMessage>Ces indicateurs sont réservés aux responsables habilités sur ce site.</EmptyMessage>
  );
}

function EmptyMessage({ children }: { children: ReactNode }) {
  return <p className="dashboard-empty">{children}</p>;
}

function riskTone(score: number) {
  return score >= 17
    ? 'risk-critical'
    : score >= 10
      ? 'risk-high'
      : score >= 5
        ? 'risk-moderate'
        : 'risk-low';
}

function kindLabel(kind: string) {
  return (
    (
      {
        incident: 'Incident',
        near_miss: 'Presque-accident',
        nonconformity: 'Non-conformité',
        complaint: 'Réclamation',
      } as Record<string, string>
    )[kind] || kind
  );
}

function severityLabel(severity: string) {
  return (
    (
      {
        low: 'Faible',
        medium: 'Moyenne',
        high: 'Élevée',
        critical: 'Critique',
      } as Record<string, string>
    )[severity] || severity
  );
}

function formatDate(value: string) {
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  return Number.isNaN(parsed.getTime())
    ? '—'
    : parsed.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function formatShortDate(value?: string) {
  return value
    ? new Date(`${value}T00:00:00Z`).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      })
    : '';
}
