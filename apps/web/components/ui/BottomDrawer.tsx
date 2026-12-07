'use client';

import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface BottomDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  kicker?: string;
  icon?: ReactNode;
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export default function BottomDrawer({
  open,
  title,
  subtitle,
  kicker,
  icon,
  busy = false,
  onClose,
  children,
}: BottomDrawerProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div onClick={(event) => event.stopPropagation()}>
        <section
          className="modal document-form bottom-drawer-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
        >
          <div className="sheet-drag-handle" aria-hidden="true" />
          <header className="bottom-drawer-header">
            <div className="bottom-drawer-title-row">
              {icon && <span className="bottom-drawer-icon">{icon}</span>}
              <div>
                {kicker && <span className="section-kicker">{kicker}</span>}
                <h2 id={titleId}>{title}</h2>
                {subtitle && <p className="bottom-drawer-subtitle">{subtitle}</p>}
              </div>
            </div>
            <button
              type="button"
              className="modal-close"
              aria-label="Fermer"
              disabled={busy}
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </header>
          <div className="bottom-drawer-body">{children}</div>
        </section>
      </div>
    </div>
  );
}

export { BottomDrawer };
