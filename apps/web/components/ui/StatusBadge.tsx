'use client';

import type { ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FlaskConical,
  Info,
  ShieldCheck,
  Tag,
  XCircle,
} from 'lucide-react';

export type StatusTone =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'purple'
  | 'neutral'
  | 'ok'
  | 'warn'
  | 'muted';

function normalizeTone(tone: StatusTone): 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'neutral' {
  if (tone === 'ok') return 'success';
  if (tone === 'warn') return 'warning';
  if (tone === 'muted') return 'neutral';
  return tone;
}

export function statusTone(raw: string | null | undefined): StatusTone {
  const v = String(raw || '')
    .trim()
    .toLowerCase();
  if (!v) return 'neutral';

  if (
    [
      'ok',
      'fit',
      'active',
      'actif',
      'valid',
      'validated',
      'validé',
      'validee',
      'validée',
      'conform',
      'conforme',
      'compliant',
      'effective',
      'efficace',
      'released',
      'libéré',
      'libere',
      'approved',
      'approuvé',
      'published',
      'publié',
      'closed',
      'clôturé',
      'cloture',
      'completed',
      'terminé',
      'atteint',
      'en vigueur',
      'courante',
      'version courante',
      'authorized',
      'autorisé',
      'present',
      'résolu',
      'current',
      'actioned',
      'checked_in',
    ].some((k) => v === k || v.includes(k))
  ) {
    return 'success';
  }

  if (
    [
      'danger',
      'critical',
      'critique',
      'high',
      'haute',
      'nonconform',
      'non conforme',
      'noncompliant',
      'ineffective',
      'inefficace',
      'unfit',
      'inapte',
      'expired',
      'expiré',
      'overdue',
      'en retard',
      'dépassé',
      'depasse',
      'rejected',
      'rejeté',
      'blocked',
      'bloqué',
      'quarantine',
      'quarantaine',
      'recall',
      'réel',
      'reel',
      'ccp',
      'void',
      'annulé',
      'cancelled',
      'suspended',
    ].some((k) => v === k || v.includes(k))
  ) {
    return 'danger';
  }

  if (
    [
      'warning',
      'partial',
      'partiel',
      'medium',
      'moyenne',
      'pending',
      'en cours',
      'en attente',
      'à renouveler',
      'a renouveler',
      'à évaluer',
      'a evaluer',
      'not_assessed',
      'proposed',
      'proposé',
      'draft',
      'brouillon',
      'in_review',
      'prpo',
      'fit_with_restrictions',
      'réserves',
      'inconclusive',
      'non concluant',
      'conditional',
      'due_soon',
      'submitted',
    ].some((k) => v === k || v.includes(k))
  ) {
    return 'warning';
  }

  if (
    ['exercise', 'exercice', 'simulation', 'demo', 'démo', 'v1', 'v2', 'v3'].some(
      (k) => v === k || v.startsWith(k),
    )
  ) {
    return 'purple';
  }

  if (
    ['open', 'ouvert', 'ouverte', 'planned', 'planifié', 'scheduled', 'info', 'prp', 'normal', 'normale', 'acknowledged'].some(
      (k) => v === k || v.includes(k),
    )
  ) {
    return 'info';
  }

  return 'neutral';
}

function ToneIcon({ tone }: { tone: StatusTone }) {
  switch (tone) {
    case 'success':
      return <CheckCircle2 size={13} aria-hidden="true" />;
    case 'warning':
      return <Clock size={13} aria-hidden="true" />;
    case 'danger':
      return <AlertTriangle size={13} aria-hidden="true" />;
    case 'purple':
      return <FlaskConical size={13} aria-hidden="true" />;
    case 'info':
      return <Info size={13} aria-hidden="true" />;
    default:
      return <Tag size={13} aria-hidden="true" />;
  }
}

export default function StatusBadge({
  label,
  children,
  tone,
  icon,
  compact = false,
}: {
  label?: string;
  children?: ReactNode;
  tone?: StatusTone;
  icon?: ReactNode;
  compact?: boolean;
}) {
  const display = children ?? label ?? '';
  const resolved = normalizeTone(tone ?? statusTone(typeof display === 'string' ? display : label));
  return (
    <span className={`status-badge status-tone-${resolved}${compact ? ' is-compact' : ''}`}>
      {icon !== undefined ? icon : <ToneIcon tone={resolved} />}
      <span>{display}</span>
    </span>
  );
}

export { StatusBadge, CheckCircle2, Clock, AlertTriangle, ShieldCheck, XCircle };
