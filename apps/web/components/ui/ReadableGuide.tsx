'use client';

import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';

export interface StepItem {
  label: string;
  detail?: string;
  active?: boolean;
  done?: boolean;
}

export function StepStrip({
  steps,
  ariaLabel = 'Étapes',
}: {
  steps: StepItem[];
  ariaLabel?: string;
}) {
  return (
    <ol className="step-strip" aria-label={ariaLabel}>
      {steps.map((step, index) => (
        <li
          key={`${step.label}-${index}`}
          className={`step-strip-item${step.active ? ' is-active' : ''}${step.done ? ' is-done' : ''}`}
        >
          <span className="step-strip-num" aria-hidden="true">
            {step.done ? <CheckCircle2 size={14} /> : index + 1}
          </span>
          <div className="step-strip-text">
            <strong>{step.label}</strong>
            {step.detail && <span>{step.detail}</span>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export interface BulletItem {
  icon?: ReactNode;
  title?: string;
  text: string;
}

export function BulletList({
  items,
  compact = false,
}: {
  items: BulletItem[];
  compact?: boolean;
}) {
  return (
    <ul className={`readable-bullets${compact ? ' is-compact' : ''}`}>
      {items.map((item, idx) => (
        <li key={idx} className="readable-bullet-item">
          <span className="readable-bullet-icon" aria-hidden="true">
            {item.icon || <CheckCircle2 size={15} />}
          </span>
          <span className="readable-bullet-body">
            {item.title && <strong>{item.title} : </strong>}
            {item.text}
          </span>
        </li>
      ))}
    </ul>
  );
}
