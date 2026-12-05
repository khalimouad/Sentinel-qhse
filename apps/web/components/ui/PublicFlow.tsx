import type { ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';

export default function PublicFlow({ title, context, children }: {
  title: ReactNode;
  context?: string;
  children: ReactNode;
}) {
  return <main className="public-flow">
    <header className="public-flow-brand"><ShieldCheck size={24} aria-hidden="true" /> Sentinel QHSE</header>
    <div className="public-flow-layout">
      <header className="public-flow-heading">
        {context && <p>{context}</p>}
        <h1>{title}</h1>
      </header>
      <section className="public-flow-body">{children}</section>
    </div>
  </main>;
}
