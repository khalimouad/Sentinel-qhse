'use client';

import React, { FormEvent, ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ClipboardCheck } from 'lucide-react';

export function WizardPage({ title, description, children }: { title?: string; description?: string; children: ReactNode }) {
  return <div className="guided-page">{title && <header className="guided-page-heading"><h3>{title}</h3>{description && <p>{description}</p>}</header>}{children}</div>;
}

type GuidedFormProps = {
  title?: string;
  description?: string;
  children: ReactNode;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  className?: string;
  busy?: boolean;
  cancelLabel?: string;
  onCancel?: () => void;
  submitLabel?: string;
  submittingLabel?: string;
  error?: string;
};

function fieldLabel(field: HTMLElement) {
  const label = field instanceof HTMLInputElement && field.type === 'checkbox'
    ? field.closest('label')?.innerText
    : (field as HTMLInputElement).labels?.[0]?.innerText;
  return (label || field.getAttribute('aria-label') || field.getAttribute('name') || 'Information')
    .replace(/\s+/g, ' ').trim().replace(/\s*\*$/, '');
}

export default function GuidedForm({ title, description, children, onSubmit, className = '', busy = false, cancelLabel = 'Annuler', onCancel, submitLabel = 'Enregistrer', submittingLabel = 'Enregistrement…', error }: GuidedFormProps) {
  const titleId = useId();
  const reviewId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const onCancelRef = useRef(onCancel); onCancelRef.current = onCancel;
  const busyRef = useRef(busy); busyRef.current = busy;
  const pages = useMemo(() => React.Children.toArray(children), [children]);
  const [step, setStep] = useState(0);
  const review = step === pages.length;
  const totalSteps = pages.length + 1;
  const progressPct = Math.round(((step + 1) / totalSteps) * 100);

  useEffect(() => {
    const form = formRef.current;
    if (!form || form.getAttribute('role') !== 'dialog') return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusable = () => [...form.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex]:not([tabindex="-1"])')].filter(element => element.getClientRects().length && !element.closest('[hidden]'));
    const frame = requestAnimationFrame(() => (focusable().find(element => element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) || focusable()[0])?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && onCancelRef.current && !busyRef.current) { event.preventDefault(); onCancelRef.current(); return; }
      if (event.key !== 'Tab') return;
      const elements = focusable(); if (!elements.length) return;
      if (event.shiftKey && document.activeElement === elements[0]) { event.preventDefault(); elements.at(-1)?.focus(); }
      else if (!event.shiftKey && document.activeElement === elements.at(-1)) { event.preventDefault(); elements[0]?.focus(); }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('keydown', handleKeyDown); previous?.focus(); };
  }, []);

  const labels = pages.map((page, index) => {
    if (React.isValidElement<{ title?: string }>(page) && page.props.title) return page.props.title;
    return `Étape ${index + 1}`;
  });

  function validateCurrentPage() {
    const root = formRef.current?.querySelector<HTMLElement>(`[data-guided-page="${step}"]`);
    if (!root) return true;
    const invalid = [...root.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input,select,textarea')]
      .find(field => !field.disabled && !field.checkValidity());
    if (!invalid) return true;
    invalid.reportValidity();
    invalid.focus({ preventScroll: false });
    return false;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (busy) { event.preventDefault(); return; }
    if (!review) {
      event.preventDefault();
      if (validateCurrentPage()) setStep(current => Math.min(pages.length, current + 1));
      return;
    }
    const firstInvalidPage = pages.findIndex((_, index) => {
      const root = formRef.current?.querySelector<HTMLElement>(`[data-guided-page="${index}"]`);
      return [...(root?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input,select,textarea') || [])]
        .some(field => !field.disabled && !field.checkValidity());
    });
    if (firstInvalidPage >= 0) {
      event.preventDefault();
      setStep(firstInvalidPage);
      window.setTimeout(() => validatePageAt(formRef.current, firstInvalidPage), 0);
      return;
    }
    onSubmit(event);
  }

  const summary = review && formRef.current ? [...formRef.current.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input,select,textarea')]
    .filter(field => !field.disabled && field.type !== 'hidden' && field.type !== 'submit' && field.type !== 'button' && !field.closest('[hidden]:not([data-guided-page])'))
    .map(field => {
      const value = field instanceof HTMLInputElement && field.type === 'checkbox'
        ? (field.checked ? 'Oui' : 'Non')
        : field instanceof HTMLInputElement && field.type === 'file'
          ? [...(field.files || [])].map(file => file.name).join(', ') || 'Aucun fichier'
          : field instanceof HTMLSelectElement ? field.selectedOptions[0]?.textContent || '' : field.value;
      return { label: fieldLabel(field), value: value.trim() || '—' };
    }).filter(item => item.value !== '—') : [];

  return (
    <form
      ref={formRef}
      noValidate
      role={className.includes('document-form') || className.includes('action-modal') ? 'dialog' : undefined}
      aria-modal={className.includes('document-form') || className.includes('action-modal') ? true : undefined}
      aria-labelledby={title ? titleId : undefined}
      className={`guided-form ${className}`}
      onSubmit={handleSubmit}
    >
      <div className="sheet-drag-handle" aria-hidden="true" />
      {(title || description) && (
        <header className="guided-form-heading">
          <span className="guided-step-badge">Étape {step + 1} sur {totalSteps}</span>
          {title && <h2 id={titleId}>{title}</h2>}
          {description && <p>{description}</p>}
        </header>
      )}
      <div className="guided-progress-track" aria-hidden="true">
        <div className="guided-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>
      {error && <p className="document-error" role="alert">{error}</p>}
      <div className="guided-workspace">
        <ol className="guided-form-progress" aria-label="Progression du formulaire">
          {labels.map((label, index) => (
            <li key={label} className={index < step ? 'is-complete' : index === step ? 'is-current' : ''}>
              <button
                type="button"
                disabled={busy || index >= step}
                aria-current={index === step ? 'step' : undefined}
                onClick={() => setStep(index)}
              >
                <span className="guided-form-marker">{index < step ? <Check size={14} /> : index + 1}</span>
                <span>{label}</span>
              </button>
            </li>
          ))}
          <li className={review ? 'is-current' : ''}>
            <span className="guided-form-marker"><ClipboardCheck size={14} /></span>
            <span>Vérification</span>
          </li>
        </ol>
        <div className="guided-form-pages">
          {pages.map((page, index) => (
            <section key={index} data-guided-page={index} hidden={index !== step} aria-hidden={index !== step}>
              {page}
            </section>
          ))}
          {review && (
            <section className="guided-review" aria-labelledby={reviewId}>
              <div className="guided-review-intro">
                <span className="guided-review-icon"><ClipboardCheck size={18} /></span>
                <div>
                  <h3 id={reviewId}>Vérifiez les informations</h3>
                  <p>Relisez votre saisie avant de la transmettre.</p>
                </div>
              </div>
              {summary.length ? (
                <dl>
                  {summary.map((item, index) => (
                    <div key={`${item.label}-${index}`}>
                      <dt>{item.label}</dt>
                      <dd>{item.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="guided-review-empty">Aucune valeur à récapituler. Vous pouvez valider le formulaire.</p>
              )}
            </section>
          )}
        </div>
      </div>
      <footer className="guided-form-footer">
        <div>
          {step > 0 && (
            <button
              type="button"
              className="button button-outline"
              disabled={busy}
              onClick={() => setStep(current => Math.max(0, current - 1))}
            >
              <ArrowLeft size={15} /> Retour
            </button>
          )}
        </div>
        <div className="guided-form-footer-actions">
          {onCancel && (
            <button type="button" className="button button-quiet" disabled={busy} onClick={onCancel}>
              {cancelLabel}
            </button>
          )}
          <button type="submit" className="button button-primary" disabled={busy}>
            {review ? (
              <>{busy ? submittingLabel : submitLabel}<Check size={15} /></>
            ) : (
              <>Continuer<ArrowRight size={15} /></>
            )}
          </button>
        </div>
      </footer>
    </form>
  );
}

function validatePageAt(form: HTMLFormElement | null, index: number) {
  const root = form?.querySelector<HTMLElement>(`[data-guided-page="${index}"]`);
  const invalid = [...(root?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input,select,textarea') || [])]
    .find(field => !field.disabled && !field.checkValidity());
  invalid?.reportValidity();
  invalid?.focus({ preventScroll: false });
}
