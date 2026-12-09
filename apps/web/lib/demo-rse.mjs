// Browser-only demo backend for Phase C — ISO 26000 (RSE) (§2.8)

const now = () => new Date().toISOString();
const day = (offset = 0) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

const SEED_SUBJECTS = [
  { id: 'rse-1', code: 'QC1', name: 'Gouvernance de l’organisation', score: 78, maturity: 'Avancé', owner: 'Direction Générale', evidence: 'Charte de gouvernance, comité éthique & revue de direction', lastAssessed: day(-14) },
  { id: 'rse-2', code: 'QC2', name: 'Droits de l’Homme', score: 72, maturity: 'Structuré', owner: 'DRH & Conformité', evidence: 'Clause sociale fournisseurs, dispositif d’alerte anonyme', lastAssessed: day(-20) },
  { id: 'rse-3', code: 'QC3', name: 'Relations et conditions de travail', score: 84, maturity: 'Avancé', owner: 'DRH / SST', evidence: 'CSST actif, DUERP à jour, plan de formation annuel', lastAssessed: day(-10) },
  { id: 'rse-4', code: 'QC4', name: 'Environnement', score: 76, maturity: 'Avancé', owner: 'Resp. Environnement', evidence: 'Suivi énergie/eau/déchets ISO 14001 & bilan carbone Scope 1-2', lastAssessed: day(-12) },
  { id: 'rse-5', code: 'QC5', name: 'Loyauté des pratiques', score: 82, maturity: 'Avancé', owner: 'Resp. Conformité', evidence: 'Programme anticorruption ISO 37001 & due diligence tiers', lastAssessed: day(-8) },
  { id: 'rse-6', code: 'QC6', name: 'Questions relatives aux consommateurs', score: 74, maturity: 'Structuré', owner: 'Resp. Qualité', evidence: 'Enquêtes satisfaction, sécurité produits & réclamations', lastAssessed: day(-18) },
  { id: 'rse-7', code: 'QC7', name: 'Communautés et développement local', score: 64, maturity: 'En progrès', owner: 'Direction Site', evidence: 'Recrutement local, partenariats écoles techniques', lastAssessed: day(-25) },
];

const SEED_INDICATORS = [
  { id: 'rse-ind-1', domain: 'Social', label: 'Taux d’heures de formation / salarié', value: '24 h/an', target: '28 h/an', status: 'on_track', period: '2026' },
  { id: 'rse-ind-2', domain: 'Environnement', label: 'Taux de valorisation des déchets industriels', value: '71 %', target: '80 %', status: 'watch', period: '2026' },
  { id: 'rse-ind-3', domain: 'Éthique', label: 'Fournisseurs critiques signataires charte RSE', value: '88 %', target: '95 %', status: 'on_track', period: '2026' },
  { id: 'rse-ind-4', domain: 'Local', label: 'Part des achats auprès de PME locales', value: '42 %', target: '50 %', status: 'watch', period: '2026' },
];

function ensureRse(s) {
  if (!s.rse) {
    s.rse = {
      subjects: structuredClone(SEED_SUBJECTS),
      indicators: structuredClone(SEED_INDICATORS),
    };
  }
  return s.rse;
}

export function demoRse(s, { id, operation, method, input, action }) {
  const rse = ensureRse(s);

  if (!id && method === 'GET') {
    const avgScore = Math.round(rse.subjects.reduce((acc, item) => acc + item.score, 0) / rse.subjects.length);
    return {
      subjects: rse.subjects,
      indicators: rse.indicators,
      summary: {
        avgScore,
        advancedCount: rse.subjects.filter((x) => x.score >= 75).length,
        indicatorCount: rse.indicators.length,
        rseActionsCount: s.actions.filter((a) => String(a.origin || '').includes('RSE')).length,
      },
    };
  }

  if (id === 'subjects' && operation && method === 'PATCH') {
    const subj = rse.subjects.find((x) => x.id === operation);
    if (!subj) throw new Error('Question centrale ISO 26000 introuvable.');
    const score = Math.max(0, Math.min(100, Number(input.score ?? subj.score)));
    subj.score = score;
    subj.maturity = score >= 75 ? 'Avancé' : score >= 55 ? 'Structuré' : 'En progrès';
    if (input.evidence) subj.evidence = String(input.evidence).trim();
    subj.lastAssessed = day(0);
    return subj;
  }

  if (id === 'indicators' && method === 'POST') {
    if (!input.label?.trim() || !input.value?.trim()) throw new Error('Renseignez l’intitulé et la valeur de l’indicateur.');
    const item = {
      id: crypto.randomUUID(),
      domain: String(input.domain || 'Social'),
      label: String(input.label).trim(),
      value: String(input.value).trim(),
      target: String(input.target || '—').trim(),
      status: input.status === 'watch' ? 'watch' : 'on_track',
      period: String(input.period || new Date().getUTCFullYear()),
    };
    rse.indicators.unshift(item);
    return item;
  }

  if (id === 'actions' && method === 'POST') {
    const title = String(input.title || '').trim();
    if (!title) throw new Error('Renseignez le titre de l’action RSE.');
    const created = action(
      {
        title: `[ISO 26000 · RSE] ${title}`,
        siteId: input.siteId || s.sites[0].id,
        ownerId: input.ownerId || s.members[0].id,
        priority: input.priority || 'normal',
        dueDate: input.dueDate || day(45),
      },
      { origin: 'RSE ISO 26000' },
    );
    return created;
  }

  throw new Error('Opération ISO 26000 non reconnue.');
}
