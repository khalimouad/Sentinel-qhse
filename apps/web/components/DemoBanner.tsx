'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, FlaskConical } from 'lucide-react';
import { demoPath, resetDemo } from '../lib/demo.mjs';

export default function DemoBanner() {
  const [active, setActive] = useState(false);
  useEffect(() => setActive(demoPath()), []);
  if (!active) return null;

  return <aside className="demo-disclosure" aria-label="Mode démonstration">
    <details>
      <summary><FlaskConical size={15} /> Mode démo <ChevronDown size={14} /></summary>
      <div className="demo-disclosure-content">
        <p>Vous utilisez des données fictives. Les signalements, actions et commentaires restent dans ce navigateur. Aucun fichier n’est envoyé.</p>
        <nav aria-label="Options de démonstration">
          <a href="/demo">Espace QHSE</a>
          <a href="/demo/admin">Administration fictive</a>
          <button type="button" onClick={() => {
            if (window.confirm('Effacer vos modifications de démonstration et restaurer les exemples ?')) resetDemo();
          }}>Réinitialiser</button>
          <a href="/">Quitter la démo</a>
        </nav>
      </div>
    </details>
  </aside>;
}
