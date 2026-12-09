// Browser-only demo backend for Phase C — ISO 37000 Governance & BCP/PCA (§2.5)

const day = (offset = 0) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

function ensureGov(s) {
  if (!s.governance) {
    s.governance = {
      delegations: [
        { id: 'gov-del-1', role: 'Directeur Général', holder: 'Alex Démo', scope: 'Engagements contractuels & investissements', threshold: 'Illimité (double signature > 50 M XOF)', validUntil: day(320), status: 'active' },
        { id: 'gov-del-2', role: 'Directeur d’Usine Abidjan', holder: 'Aïcha Exemple', scope: 'Achats opérationnels, maintenance & sécurité site', threshold: 'Jusqu’à 15 M XOF', validUntil: day(180), status: 'active' },
        { id: 'gov-del-3', role: 'Responsable Conformité & Éthique', holder: 'Camille Exemple', scope: 'Validation due diligence tiers & enquêtes alertes', threshold: 'Indépendance fonctionnelle (accès Conseil)', validUntil: day(365), status: 'active' },
      ],
      committees: [
        { id: 'gov-com-1', name: 'Comité Audit, Risques & Conformité', cadence: 'Trimestrielle', chair: 'Alex Démo', lastMeeting: day(-18), nextMeeting: day(72), quorumMet: true, keyDecision: 'Validation cartographie ISO 37001 et suivi des audits internes.' },
        { id: 'gov-com-2', name: 'Comité Direction QHSE & RSE', cadence: 'Mensuelle', chair: 'Aïcha Exemple', lastMeeting: day(-9), nextMeeting: day(21), quorumMet: true, keyDecision: 'Arbitrage budget EPI et plan d’économie d’eau.' },
      ],
      bcpPlans: [
        { id: 'gov-bcp-1', title: 'PCA — Rupture alimentation électrique / groupe électrogène', rto: '2 h', rpo: '15 min', owner: 'Aïcha Exemple', lastExercise: day(-45), nextExercise: day(135), status: 'tested' },
        { id: 'gov-bcp-2', title: 'PCA — Cyberincident & indisponibilité ERP / Qualité', rto: '4 h', rpo: '1 h', owner: 'Camille Exemple', lastExercise: day(-90), nextExercise: day(90), status: 'tested' },
        { id: 'gov-bcp-3', title: 'PCA — Crise sanitaire / rappel produit majeur', rto: '4 h', rpo: '0 min', owner: 'Alex Démo', lastExercise: day(-150), nextExercise: day(30), status: 'review_due' },
      ],
    };
  }
  return s.governance;
}

export function demoGovernance(s, { id, method, input }) {
  const gov = ensureGov(s);

  if (!id && method === 'GET') {
    return {
      delegations: gov.delegations,
      committees: gov.committees,
      bcpPlans: gov.bcpPlans,
      summary: {
        delegations: gov.delegations.length,
        committees: gov.committees.length,
        bcpTested: gov.bcpPlans.filter((b) => b.status === 'tested').length,
        bcpReviewDue: gov.bcpPlans.filter((b) => b.status === 'review_due').length,
      },
    };
  }

  if (id === 'delegations' && method === 'POST') {
    if (!input.role?.trim() || !input.holder?.trim()) throw new Error('Renseignez le poste et le titulaire.');
    const item = {
      id: crypto.randomUUID(),
      role: String(input.role).trim(),
      holder: String(input.holder).trim(),
      scope: String(input.scope || 'Périmètre opérationnel').trim(),
      threshold: String(input.threshold || 'Selon matrice interne').trim(),
      validUntil: input.validUntil || day(365),
      status: 'active',
    };
    gov.delegations.unshift(item);
    return item;
  }

  if (id === 'committees' && method === 'POST') {
    if (!input.name?.trim()) throw new Error('Renseignez le nom du comité.');
    const item = {
      id: crypto.randomUUID(),
      name: String(input.name).trim(),
      cadence: String(input.cadence || 'Trimestrielle'),
      chair: String(input.chair || s.members[0].name).trim(),
      lastMeeting: day(0),
      nextMeeting: input.nextMeeting || day(90),
      quorumMet: true,
      keyDecision: String(input.keyDecision || 'Compte rendu enregistré et diffusé.').trim(),
    };
    gov.committees.unshift(item);
    return item;
  }

  if (id === 'bcp' && method === 'POST') {
    if (!input.title?.trim()) throw new Error('Renseignez le scénario PCA/BCP.');
    const item = {
      id: crypto.randomUUID(),
      title: String(input.title).trim(),
      rto: String(input.rto || '4 h').trim(),
      rpo: String(input.rpo || '1 h').trim(),
      owner: String(input.owner || s.members[0].name).trim(),
      lastExercise: day(0),
      nextExercise: input.nextExercise || day(180),
      status: 'tested',
    };
    gov.bcpPlans.unshift(item);
    return item;
  }

  throw new Error('Opération ISO 37000 non reconnue.');
}
