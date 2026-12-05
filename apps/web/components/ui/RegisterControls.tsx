'use client';

import { Download, Ellipsis } from 'lucide-react';

export function RegisterExport({ disabled, onExport }: { disabled: boolean; onExport: () => void }) {
  return <details className="register-tools">
    <summary aria-label="Outils du registre"><Ellipsis size={20}/> Outils</summary>
    <button type="button" disabled={disabled} onClick={event => {
      event.currentTarget.closest('details')?.removeAttribute('open');
      onExport();
    }}><Download size={16}/> Exporter les résultats CSV</button>
  </details>;
}

export function RegisterPagination({ total, page, size, busy, onChange }: {
  total: number; page: number; size: number; busy: boolean; onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  return <div className="register-pagination">
    <span>{total} résultat(s){pages > 1 && ` · page ${page + 1} sur ${pages}`}</span>
    {pages > 1 && <div>
      <button type="button" className="button button-outline" disabled={busy || page === 0} onClick={() => onChange(page - 1)}>Précédent</button>
      <button type="button" className="button button-outline" disabled={busy || page + 1 >= pages} onClick={() => onChange(page + 1)}>Suivant</button>
    </div>}
  </div>;
}
