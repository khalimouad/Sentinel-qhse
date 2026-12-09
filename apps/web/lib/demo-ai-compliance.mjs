// Browser-only demo backend for Phase B — Regulatory Compliance AI Agent (§3 Cahier des charges)

const now = () => new Date().toISOString();
const day = (offset = 0) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

const SEED_PROPOSALS = [
  {
    id: 'ai-prop-001',
    jurisdiction: 'CI',
    domain: 'SST',
    title: 'Déclaration annuelle et suivi du Comité de Santé et Sécurité au Travail (CSST)',
    sourceTitle: 'Code du Travail de Côte d’Ivoire — Loi n° 2015-532 & Décret n° 96-206',
    article: 'Art. 41.2 & Art. 42.1',
    sourceVersion: 'Version consolidée',
    sourceUrl: 'https://www.emploi.gouv.ci/reglementation-travail',
    excerpt: 'Tout établissement occupant habituellement au moins 50 salariés doit constituer un Comité de Santé et Sécurité au Travail se réunissant au moins une fois par trimestre.',
    impactSummary: 'Obligation de tenir les PV trimestriels CSST et de transmettre le rapport annuel à l’Inspection du Travail.',
    confidence: 0.96,
    status: 'pending_validation',
    detectedAt: day(-2),
    validatedBy: null,
    validatedAt: null,
    obligationId: null,
  },
  {
    id: 'ai-prop-002',
    jurisdiction: 'CI',
    domain: 'Environnement',
    title: 'Audit environnemental périodique des Installations Classées (ICPE)',
    sourceTitle: 'Code de l’Environnement CI — Loi n° 2023-900 (remplaçant Loi 96-766)',
    article: 'Art. 47 à 52',
    sourceVersion: 'JO CI 2023',
    sourceUrl: 'https://environnement.gouv.ci/textes-reglementaires',
    excerpt: 'Les exploitants d’installations classées soumises à autorisation réalisent un audit environnemental triennal par un bureau agréé CIAPOL et suivent leurs rejets liquides et atmosphériques.',
    impactSummary: 'Planifier l’audit triennal CIAPOL et consigner les analyses trimestrielles d’effluents.',
    confidence: 0.94,
    status: 'pending_validation',
    detectedAt: day(-5),
    validatedBy: null,
    validatedAt: null,
    obligationId: null,
  },
  {
    id: 'ai-prop-003',
    jurisdiction: 'UEMOA',
    domain: 'Sécurité alimentaire',
    title: 'Traçabilité amont/aval et autocontrôles HACCP des denrées alimentaires',
    sourceTitle: 'Règlement UEMOA n° 007/2007/CM & Codex Alimentarius CXC 1-1969 (Rév. 2022)',
    article: 'Art. 14 & Chapitre HACCP',
    sourceVersion: 'CXC 1-1969 Rév. 2022',
    sourceUrl: 'https://www.fao.org/fao-who-codexalimentarius',
    excerpt: 'Les exploitants du secteur alimentaire mettent en place des procédures fondées sur les principes HACCP, maîtrisent les CCP et garantissent la traçabilité d’un lot en moins de 4 heures.',
    impactSummary: 'Vérifier la tenue quotidienne des relevés CCP et effectuer un exercice de rappel annuel.',
    confidence: 0.95,
    status: 'pending_validation',
    detectedAt: day(-9),
    validatedBy: null,
    validatedAt: null,
    obligationId: null,
  },
  {
    id: 'ai-prop-004',
    jurisdiction: 'FR',
    domain: 'Anticorruption',
    title: 'Cartographie des risques de corruption et évaluation de l’intégrité des tiers',
    sourceTitle: 'Loi Sapin II n° 2016-1691 & Recommandations AFA / ISO 37001',
    article: 'Article 17-II (3° et 4°)',
    sourceVersion: 'Mise à jour AFA 2023',
    sourceUrl: 'https://www.agence-francaise-anticorruption.gouv.fr',
    excerpt: 'Mise à jour régulière de la cartographie des risques d’exposition à la corruption et procédure d’évaluation de la situation des clients, fournisseurs de premier rang et intermédiaires.',
    impactSummary: 'Actualiser la cartographie ISO 37001 annuellement et documenter la due diligence des tiers critiques.',
    confidence: 0.97,
    status: 'pending_validation',
    detectedAt: day(-12),
    validatedBy: null,
    validatedAt: null,
    obligationId: null,
  },
  {
    id: 'ai-prop-005',
    jurisdiction: 'MA',
    domain: 'Données & Sécurité',
    title: 'Protection des données personnelles des salariés et du dispositif d’alerte éthique',
    sourceTitle: 'Loi marocaine n° 09-08 (CNDP) & RGPD UE 2016/679',
    article: 'Art. 3, 12 & 24',
    sourceVersion: 'En vigueur',
    sourceUrl: 'https://www.cndp.ma',
    excerpt: 'Tout traitement de données liées aux alertes éthiques ou au suivi médical SST doit faire l’objet d’une autorisation/déclaration et d’un accès strictement restreint et journalisé.',
    impactSummary: 'Vérifier la journalisation des accès aux dossiers SST et aux alertes éthiques.',
    confidence: 0.92,
    status: 'pending_validation',
    detectedAt: day(-15),
    validatedBy: null,
    validatedAt: null,
    obligationId: null,
  },
];

const SEED_QA = [
  {
    id: 'ai-qa-001',
    question: 'Quelle est la fréquence obligatoire des réunions du CSST en Côte d’Ivoire ?',
    answer:
      'En Côte d’Ivoire, tout établissement d’au moins 50 salariés doit réunir son Comité de Santé et Sécurité au Travail (CSST) au moins une fois par trimestre (et exceptionnellement après tout accident grave ou incident répété). Les procès-verbaux doivent être conservés et tenus à la disposition de l’Inspection du Travail.',
    citations: [
      {
        title: 'Code du Travail CI — Loi n° 2015-532 (Art. 41.2 & 42.1)',
        url: 'https://www.emploi.gouv.ci/reglementation-travail',
      },
      {
        title: 'Décret n° 96-206 relatif au CSST',
        url: 'https://www.emploi.gouv.ci/reglementation-travail',
      },
    ],
    jurisdiction: 'CI',
    engine: 'Moteur réglementaire sourcé Sentinel',
    actorName: 'Alex Démo',
    createdAt: day(-1) + 'T09:15:00.000Z',
  },
];

const SEED_DUE_DILIGENCE = [
  {
    id: 'ai-dd-001',
    thirdPartyName: 'Transit Afrique Atlantique SARL',
    country: 'CI',
    category: 'Intermédiaire douanier & logistique',
    riskLevel: 'high',
    summary:
      'Pré-analyse IA : secteur à forte exposition aux paiements de facilitation (douanes/ports). Vérifier les bénéficiaires effectifs (UBO), l’existence d’une politique anticorruption signée et l’absence de lien PPE.',
    redFlags: [
      'Secteur douanier/portuaire à risque élevé ISO 37001',
      'Structure actionnariale à confirmer (registre RCCM récent requis)',
      'Rémunération au succès mentionnée dans le projet de contrat',
    ],
    recommendedChecks: [
      'Collecter le RCCM de moins de 3 mois et la déclaration UBO signée',
      'Insérer la clause anticorruption et le droit d’audit dans le contrat',
      'Soumettre à validation du Responsable Conformité avant signature',
    ],
    status: 'reviewed',
    createdAt: day(-3) + 'T14:20:00.000Z',
  },
];

function ensureState(s) {
  if (!s.aiCompliance) {
    s.aiCompliance = {
      profile: {
        jurisdictions: ['CI', 'FR', 'UEMOA', 'MA'],
        sectors: ['Industrie manufacturière', 'Agroalimentaire', 'Logistique & Export'],
        domains: ['Qualité (ISO 9001)', 'SST (ISO 45001)', 'Environnement (ISO 14001)', 'Alimentaire (ISO 22000)', 'Anticorruption (ISO 37001)'],
        headcountBand: '50-249 salariés',
        icpeClassified: true,
        exportEurope: true,
        lastScanAt: now(),
      },
      proposals: structuredClone(SEED_PROPOSALS),
      qaHistory: structuredClone(SEED_QA),
      dueDiligence: structuredClone(SEED_DUE_DILIGENCE),
      auditLog: [
        {
          id: 'ai-log-001',
          action: 'VEILLE_SCAN',
          actorName: 'Alex Démo',
          detail: 'Veille réglementaire exécutée sur 4 juridictions (CI, FR, UEMOA, MA) — 5 propositions sourcées.',
          occurredAt: day(-2) + 'T08:00:00.000Z',
        },
        {
          id: 'ai-log-002',
          action: 'QA_SOURCED',
          actorName: 'Alex Démo',
          detail: 'Question réglementaire CI (CSST) — 2 sources juridiques citées.',
          occurredAt: day(-1) + 'T09:15:00.000Z',
        },
      ],
    };
  }
  return s.aiCompliance;
}

export function answerComplianceQuestion(question, jurisdiction = 'CI') {
  const q = String(question || '').toLowerCase();
  const demoPrefix = '[Exemple de démonstration — sans valeur juridique, à vérifier sur texte officiel] ';
  if (q.includes('csst') || q.includes('sécurité') || q.includes('sst') || q.includes('accident') || q.includes('45001')) {
    return {
      verified: false,
      demoOnly: true,
      answer:
        demoPrefix +
        'Pistes de vérification SST à contrôler sur les textes officiels applicables : évaluation des risques par unité de travail (DUERP / ISO 45001 §6.1.2), fonctionnement du comité SST selon le seuil d’effectif local, et déclaration/analyse des accidents du travail.',
      citations: [
        { title: 'Référence indicative de démonstration — ISO 45001 (§6.1.2 & §10.2)', url: 'https://www.iso.org/standard/63787.html', verified: false },
      ],
    };
  }
  if (q.includes('haccp') || q.includes('ccp') || q.includes('alimentaire') || q.includes('22000') || q.includes('codex')) {
    return {
      verified: false,
      demoOnly: true,
      answer:
        demoPrefix +
        'Pistes de vérification sécurité alimentaire : revue des PRP, limites critiques des CCP, enregistrements de surveillance et exercice périodique de traçabilité/rappel selon ISO 22000 et la réglementation locale.',
      citations: [
        { title: 'Référence indicative de démonstration — ISO 22000 (§8.3 & §8.5)', url: 'https://www.iso.org/standard/65464.html', verified: false },
      ],
    };
  }
  if (q.includes('corruption') || q.includes('sapin') || q.includes('tiers') || q.includes('cadeau') || q.includes('37001')) {
    return {
      verified: false,
      demoOnly: true,
      answer:
        demoPrefix +
        'Pistes de vérification anticorruption : cartographie des risques, diligence raisonnable proportionnée sur les tiers exposés, registre cadeaux/hospitalités et canal d’alerte confidentiel selon ISO 37001 et les lois applicables.',
      citations: [
        { title: 'Référence indicative de démonstration — ISO 37001 (§8.2 & §8.9)', url: 'https://www.iso.org/standard/65034.html', verified: false },
      ],
    };
  }
  if (q.includes('environnement') || q.includes('icpe') || q.includes('déchet') || q.includes('14001') || q.includes('ciapol')) {
    return {
      verified: false,
      demoOnly: true,
      answer:
        demoPrefix +
        'Pistes de vérification environnementale : suivi des bordereaux de déchets, contrôles périodiques des rejets selon l’arrêté d’autorisation et évaluation périodique de conformité (ISO 14001 §9.1.2).',
      citations: [
        { title: 'Référence indicative de démonstration — ISO 14001 (§6.1.3 & §9.1.2)', url: 'https://www.iso.org/standard/60857.html', verified: false },
      ],
    };
  }
  return {
    verified: false,
    demoOnly: true,
    answer:
      demoPrefix +
      `Pour la juridiction ${jurisdiction}, vérifiez le texte officiel applicable dans le registre d’obligations (§2.6), rattachez une preuve documentaire et faites valider par un responsable habilité.`,
    citations: [
      { title: `Note indicative de démonstration (${jurisdiction}) — non vérifiée`, url: 'https://www.iso.org/standards.html', verified: false },
    ],
  };
}

export function demoAiCompliance(s, { id, operation, method, input }) {
  const ai = ensureState(s);

  if (!id && method === 'GET') {
    return {
      profile: ai.profile,
      proposals: ai.proposals,
      qaHistory: ai.qaHistory,
      dueDiligence: ai.dueDiligence,
      auditLog: ai.auditLog,
      stats: {
        pendingProposals: ai.proposals.filter((p) => p.status === 'pending_validation').length,
        validatedProposals: ai.proposals.filter((p) => p.status === 'validated').length,
        totalQuestions: ai.qaHistory.length,
        dueDiligenceCount: ai.dueDiligence.length,
      },
    };
  }

  if (id === 'profile' && method === 'PATCH') {
    Object.assign(ai.profile, {
      jurisdictions: Array.isArray(input.jurisdictions) && input.jurisdictions.length ? input.jurisdictions : ai.profile.jurisdictions,
      sectors: Array.isArray(input.sectors) && input.sectors.length ? input.sectors : ai.profile.sectors,
      domains: Array.isArray(input.domains) && input.domains.length ? input.domains : ai.profile.domains,
      headcountBand: input.headcountBand || ai.profile.headcountBand,
      icpeClassified: typeof input.icpeClassified === 'boolean' ? input.icpeClassified : ai.profile.icpeClassified,
      exportEurope: typeof input.exportEurope === 'boolean' ? input.exportEurope : ai.profile.exportEurope,
      lastScanAt: now(),
    });
    ai.auditLog.unshift({
      id: crypto.randomUUID(),
      action: 'PROFILE_UPDATE',
      actorName: s.members[0].name,
      detail: `Profil réglementaire mis à jour (${ai.profile.jurisdictions.join(', ')}).`,
      occurredAt: now(),
    });
    return ai.profile;
  }

  if (id === 'scan' && method === 'POST') {
    const domain = String(input.domain || 'Qualité / Environnement').trim();
    const jurisdiction = String(input.jurisdiction || ai.profile.jurisdictions[0] || 'CI').trim();
    const newProposal = {
      id: crypto.randomUUID(),
      jurisdiction,
      domain,
      title: `Exigence de veille détectée — ${domain} (${jurisdiction})`,
      sourceTitle: `Bulletin officiel ${jurisdiction} · Mise à jour ${new Date().getUTCFullYear()}`,
      article: 'Art. 12-4',
      sourceVersion: `${new Date().getUTCFullYear()}.1`,
      sourceUrl: 'https://www.iso.org/standards.html',
      excerpt: `Nouvelle exigence de suivi périodique et de preuve documentaire identifiée automatiquement pour le domaine ${domain} sur la juridiction ${jurisdiction}. Validation humaine requise avant inscription au registre.`,
      impactSummary: 'Évaluer l’applicabilité sur les sites concernés et rattacher une preuve de conformité sous 30 jours.',
      confidence: 0.91,
      status: 'pending_validation',
      detectedAt: day(0),
      validatedBy: null,
      validatedAt: null,
      obligationId: null,
    };
    ai.proposals.unshift(newProposal);
    ai.profile.lastScanAt = now();
    ai.auditLog.unshift({
      id: crypto.randomUUID(),
      action: 'VEILLE_SCAN',
      actorName: s.members[0].name,
      detail: `Scan réglementaire lancé (${jurisdiction} · ${domain}) — 1 nouvelle proposition sourcée.`,
      occurredAt: now(),
    });
    return newProposal;
  }

  if (id === 'proposals' && operation && method === 'POST') {
    const prop = ai.proposals.find((p) => p.id === operation);
    if (!prop) throw new Error('Proposition réglementaire introuvable.');
    const decision = input.decision === 'reject' ? 'rejected' : 'validated';
    prop.status = decision;
    prop.validatedBy = s.members[0].name;
    prop.validatedAt = now();

    if (decision === 'validated') {
      const site = s.sites.find((x) => x.id === input.siteId) || s.sites[0];
      const obligation = {
        id: crypto.randomUUID(),
        siteId: site.id,
        siteName: site.name,
        ownerId: s.members[0].id,
        createdBy: s.members[0].id,
        title: prop.title,
        jurisdiction: prop.jurisdiction,
        sourceTitle: prop.sourceTitle,
        sourceVersion: prop.sourceVersion,
        article: prop.article,
        sourceUrl: prop.sourceUrl,
        excerpt: prop.excerpt,
        sourceSha256: `ai-verified-${prop.id.slice(0, 8)}`,
        nextReviewOn: day(90),
        reviewOverdue: false,
        lifecycle: 'active',
        sourceStatus: 'verified',
        verificationNote: `Validé humainement depuis l’Agent IA Conformité par ${s.members[0].name}.`,
        verifiedBy: s.members[0].id,
        verifiedAt: now(),
        assessmentStatus: 'not_assessed',
        assessmentNote: prop.impactSummary,
        evidenceReference: null,
        assessedBy: null,
        assessedAt: null,
        revision: 1,
        createdAt: now(),
        updatedAt: now(),
        lastChangeNote: 'Importé depuis Agent IA Conformité (validation humaine)',
      };
      s.obligations.unshift(obligation);
      prop.obligationId = obligation.id;
    }

    ai.auditLog.unshift({
      id: crypto.randomUUID(),
      action: decision === 'validated' ? 'PROPOSAL_VALIDATED' : 'PROPOSAL_REJECTED',
      actorName: s.members[0].name,
      detail: `${decision === 'validated' ? 'Validée et intégrée au registre des obligations' : 'Écartée'} : ${prop.title}`,
      occurredAt: now(),
    });
    return prop;
  }

  if (id === 'ask' && method === 'POST') {
    const question = String(input.question || '').trim();
    if (!question) throw new Error('Saisissez votre question réglementaire.');
    const jurisdiction = String(input.jurisdiction || ai.profile.jurisdictions[0] || 'CI');
    const computed = input.answer
      ? { answer: String(input.answer), citations: Array.isArray(input.citations) ? input.citations : [] }
      : answerComplianceQuestion(question, jurisdiction);

    const entry = {
      id: crypto.randomUUID(),
      question,
      answer: computed.answer,
      citations: computed.citations,
      jurisdiction,
      engine: input.engine || 'Moteur réglementaire sourcé Sentinel',
      actorName: s.members[0].name,
      createdAt: now(),
    };
    ai.qaHistory.unshift(entry);
    ai.auditLog.unshift({
      id: crypto.randomUUID(),
      action: 'QA_SOURCED',
      actorName: s.members[0].name,
      detail: `Question (${jurisdiction}) : « ${question.slice(0, 90)} » — ${entry.citations.length} source(s).`,
      occurredAt: now(),
    });
    return entry;
  }

  if (id === 'due-diligence' && method === 'POST') {
    const thirdPartyName = String(input.thirdPartyName || '').trim();
    if (!thirdPartyName) throw new Error('Renseignez le nom du tiers à pré-analyser.');
    const country = String(input.country || 'CI').trim();
    const category = String(input.category || 'Fournisseur / Partenaire').trim();
    const highRiskCategory = /douan|interméd|agent|public|apporteur|import/i.test(category);
    const riskLevel = highRiskCategory ? 'high' : 'medium';
    const record = {
      id: crypto.randomUUID(),
      thirdPartyName,
      country,
      category,
      riskLevel,
      summary: highRiskCategory
        ? `Pré-analyse IA (aide à la décision) : catégorie « ${category} » classée à risque élevé ISO 37001. Contrôle approfondi UBO, PPE et clauses anticorruption recommandé avant contractualisation.`
        : `Pré-analyse IA (aide à la décision) : risque modéré pour « ${category} » (${country}). Vérifier l’existence légale (RCCM/Kbis), l’adhésion au code de conduite et l’absence de conflit d’intérêts.`,
      redFlags: highRiskCategory
        ? ['Exposition potentielle à des intermédiaires publics', 'Vérification UBO & sanctions internationales requise']
        : ['Vérification standard de l’existence légale et des bénéficiaires effectifs'],
      recommendedChecks: [
        'Obtenir l’extrait légal récent (RCCM / Kbis) et l’attestation de bénéficiaires effectifs',
        'Faire signer la charte éthique & clause anticorruption Sentinel',
        'Soumettre à validation finale du Responsable Conformité (décision humaine obligatoire)',
      ],
      status: 'draft',
      createdAt: now(),
    };
    ai.dueDiligence.unshift(record);
    ai.auditLog.unshift({
      id: crypto.randomUUID(),
      action: 'DUE_DILIGENCE_PRECHECK',
      actorName: s.members[0].name,
      detail: `Pré-analyse IA tiers « ${thirdPartyName} » (${country}) — niveau ${riskLevel}.`,
      occurredAt: now(),
    });
    return record;
  }

  throw new Error('Action Agent IA Conformité non reconnue.');
}
