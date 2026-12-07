// Local browser demo handlers for ISO 22000 / HACCP Food Safety registers.
// Keeps all demo data strictly in-memory / localStorage without affecting real API routes.

function initFoodSafety(s) {
  if (s.foodSafety) return s.foodSafety;
  const site0 = s.sites[0] || { id: 'site-1', name: 'Abidjan' };
  const actor0 = s.members[0] || { id: 'user-1', name: 'Alex Démo' };
  const actor1 = s.members[1] || actor0;
  const now = new Date().toISOString();

  const prod1 = {
    id: 'fs-prod-1',
    siteId: site0.id,
    siteName: site0.name,
    code: 'PRD-ALIM-01',
    revision: 1,
    name: 'Conditionnement poudre cacao export',
    description: 'Poudre de cacao alcalinisée conditionnée en sacs alimentaires 25 kg.',
    intendedUse: 'Ingrédient agroalimentaire prêt à la transformation industrielle.',
    targetConsumers: 'Industriels agroalimentaires (tous publics hors allergiques).',
    allergens: 'Traces possibles de lait et soja sur ligne adjacente.',
    packaging: 'Sac kraft multi-plis avec doublure PE alimentaire scellée.',
    storageConditions: 'Local sec < 25 °C, humidité relative < 65 %.',
    shelfLifeDays: 540,
    processSteps: [
      'Réception matière première',
      'Tamisage de sécurité',
      'Détection métallique (CCP)',
      'Ensachage & scellage',
      'Palettisation & expédition',
    ],
    ownerId: actor0.id,
    ownerName: actor0.name,
    supersedesId: null,
    isCurrent: true,
    createdBy: actor0.id,
    createdAt: now,
  };

  const hazard1 = {
    id: 'fs-haz-1',
    siteId: site0.id,
    productId: prod1.id,
    productCode: prod1.code,
    productName: prod1.name,
    productRevision: 1,
    code: 'DNG-CCP-01',
    revision: 1,
    processStepIndex: 2,
    processStep: 'Détection métallique (CCP)',
    hazardType: 'physical',
    hazardDescription: 'Présence de fragments métalliques issus de l’usure des broyeurs.',
    sourceOrCause: 'Rupture tamis ou pièce d’usure en amont.',
    severity: 5,
    probability: 3,
    riskScore: 15,
    controlType: 'ccp',
    controlMeasure: 'Passage 100 % au détecteur de métaux calibré avec éjection automatique.',
    decisionRationale: 'Étape ultime d’élimination avant fermeture définitive du sac.',
    criticalLimit: '{"minimum": 0, "maximum": 1.5, "unit": "mm"}',
    actionCriterion: 'Rejet automatique + blocage lot si test éprouvette non détecté.',
    monitoringMethod: 'Passage éprouvettes Fe 1,5 mm / Inox 2,0 mm toutes les 2 heures.',
    monitoringFrequency: 'Toutes les 2 heures',
    correctiveAction: 'Arrêt ligne, mise en quarantaine depuis le dernier contrôle conforme, repassage.',
    verificationMethod: 'Étalonnage annuel certifié + revue hebdomadaire des enregistrements.',
    ownerId: actor0.id,
    ownerName: actor0.name,
    supersedesId: null,
    isCurrent: true,
    assessmentStatus: 'validated',
    decisionNote: 'Plan CCP validé par l’équipe HACCP.',
    decidedBy: actor1.id,
    decidedByName: actor1.name,
    decidedAt: now,
    createdBy: actor0.id,
    createdAt: now,
  };

  const lot1 = {
    id: 'fs-lot-1',
    siteId: site0.id,
    productId: prod1.id,
    productCode: prod1.code,
    productName: prod1.name,
    lotCode: 'LOT-2026-0412',
    manufacturedAt: '2026-12-01',
    expiresAt: '2028-05-24',
    quantity: 4500,
    unit: 'kg',
    status: 'released',
    revision: 1,
    supersedesId: null,
    isCurrent: true,
    changeReason: 'Libération après contrôles CCP et laboratoire conformes.',
    createdBy: actor0.id,
    createdByName: actor0.name,
    createdAt: now,
  };

  const labPlan1 = {
    id: 'fs-lab-1',
    siteId: site0.id,
    productId: prod1.id,
    productCode: prod1.code,
    productName: prod1.name,
    hazardId: hazard1.id,
    hazardCode: hazard1.code,
    lotId: lot1.id,
    lotCode: lot1.lotCode,
    testName: 'Contrôle humidité & microbiologie lot fini',
    method: 'ISO 6579 / Humidimètre halogène',
    analyte: 'Humidité (%)',
    frequency: 'Chaque lot produit',
    unit: '%',
    minimumValue: 1,
    maximumValue: 5,
    ownerId: actor0.id,
    ownerName: actor0.name,
    active: true,
    createdAt: now,
    resultCount: 1,
    nonconformCount: 0,
    averageValue: 3.4,
    latestTestedAt: now,
    nextDueOn: '2026-12-20',
  };

  const prp1 = {
    id: 'fs-prp-1',
    siteId: site0.id,
    programType: 'cleaning',
    title: 'Plan de nettoyage & désinfection ligne ensachage',
    procedure: 'Nettoyage à sec quotidien + contrôle visuel et prélèvement surface hebdomadaire.',
    frequency: 'Quotidien',
    ownerId: actor0.id,
    ownerName: actor0.name,
    active: true,
    createdAt: now,
    recordCount: 1,
    nonconformCount: 0,
    latestPerformedAt: now,
    nextDueOn: '2026-12-10',
  };

  s.foodSafety = {
    products: [prod1],
    team: [
      {
        id: 'fs-team-1',
        siteId: site0.id,
        memberId: actor0.id,
        memberName: actor0.name,
        role: 'team_lead',
        status: 'active',
        expertise: 'Responsable Qualité & HACCP ISO 22000',
        responsibilities: 'Animation équipe HACCP, validation CCP et exercices de rappel.',
        version: 1,
        changeReason: 'Constitution initiale de l’équipe sécurité alimentaire.',
        createdBy: actor0.id,
        updatedBy: actor0.id,
        updatedByName: actor0.name,
        createdAt: now,
        updatedAt: now,
      },
    ],
    teamEvents: {},
    hazards: [hazard1],
    monitoring: {
      [hazard1.id]: [
        {
          id: 'fs-mon-1',
          siteId: site0.id,
          hazardId: hazard1.id,
          measuredValue: 1.2,
          unit: 'mm',
          observedAt: now,
          withinLimit: true,
          deviationNote: '',
          correction: '',
          recordedBy: actor0.id,
          recordedByName: actor0.name,
          recordedAt: now,
        },
      ],
    },
    lots: [lot1],
    lotLinks: [],
    recalls: [
      {
        id: 'fs-rec-1',
        siteId: site0.id,
        reference: 'SIM-RAP-2026-01',
        reason: 'Exercice annuel de simulation de rappel (objectif < 4 h)',
        status: 'exercise',
        startedAt: '2026-11-20T08:00:00Z',
        closedAt: '2026-11-20T09:42:00Z',
        durationSeconds: 6120,
        rootLotId: lot1.id,
        rootLotCode: lot1.lotCode,
        ownerId: actor0.id,
        ownerName: actor0.name,
        affectedLots: [{ ...lot1, direction: 'root' }],
        links: [],
        events: [
          {
            id: 'fs-rev-1',
            recallId: 'fs-rec-1',
            lotId: lot1.id,
            lotCode: lot1.lotCode,
            lotRevision: 1,
            eventType: 'closed',
            quantity: 4500,
            counterparty: 'Clients export test',
            note: 'Traçabilité amont et aval confirmée en 1 h 42 min.',
            occurredAt: '2026-11-20T09:42:00Z',
            actorName: actor0.name,
            evidence: [],
            removedEvidence: [],
          },
        ],
      },
    ],
    checks: [
      {
        id: 'fs-chk-1',
        siteId: site0.id,
        hazardId: hazard1.id,
        hazardCode: hazard1.code,
        checkType: 'verification',
        method: 'Test éprouvettes certifiées et revue registres CCP',
        result: 'effective',
        checkedOn: '2026-12-01',
        note: '100 % des contrôles bi-horaires conformes sur le mois.',
        evidenceReference: 'RAP-VERIF-CCP-2026-11',
        checkedBy: actor1.id,
        checkedByName: actor1.name,
        recordedAt: now,
      },
    ],
    labPlans: [labPlan1],
    labResults: {
      [labPlan1.id]: [
        {
          id: 'fs-lr-1',
          planId: labPlan1.id,
          siteId: site0.id,
          lotId: lot1.id,
          lotCode: lot1.lotCode,
          sampleReference: 'ECH-2026-412',
          sampledAt: '2026-12-01',
          testedAt: '2026-12-02',
          nextDueOn: '2026-12-20',
          resultValue: 3.4,
          resultText: 'Conforme (< 5 %)',
          verdict: 'conform',
          deviationNote: '',
          correctiveAction: '',
          evidenceReference: 'LAB-CERT-412',
          performedBy: actor0.id,
          performedByName: actor0.name,
          recordedAt: now,
        },
      ],
    },
    prpPrograms: [prp1],
    prpRecords: [
      {
        id: 'fs-prpr-1',
        programId: prp1.id,
        programTitle: prp1.title,
        programType: prp1.programType,
        siteId: site0.id,
        performedAt: now,
        nextDueOn: '2026-12-10',
        outcome: 'conform',
        note: 'Contrôle visuel propre et sec avant démarrage équipe matin.',
        correctiveAction: '',
        evidenceReference: 'CHK-NET-2026-12-06',
        performedBy: actor0.id,
        performedByName: actor0.name,
        recordedAt: now,
      },
    ],
  };
  return s.foodSafety;
}

export function demoFoodSafety(s, pathname, method, input, q) {
  const fs = initFoodSafety(s);
  const parts = pathname.split('/');
  const sub = parts[1];
  const assuranceWrite = sub === 'assurance' && ((['checks', 'lab-plans', 'prerequisite-programs', 'prerequisite-records'].includes(parts[2]) && !parts[3]) || (['lab-plans', 'prerequisite-programs'].includes(parts[2]) && parts[3] && parts[4] === 'retire' && !parts[5]) || (parts[2] === 'lab-plans' && parts[3] && parts[4] === 'results' && !parts[5]));
  const allowedWrite = (method === 'POST' && ((['products', 'team', 'hazards', 'lots', 'recalls'].includes(sub) && !parts[2]) || (sub === 'hazards' && parts[2] && ['monitoring', 'decision'].includes(parts[3]) && !parts[4]) || assuranceWrite)) || (method === 'PATCH' && sub === 'team' && parts[2] && !parts[3]);
  if (method !== 'GET' && !allowedWrite) throw new Error('Cette opération de sécurité alimentaire n’est pas simulée dans la démonstration.');
  const siteId = q.get('siteId') || input?.siteId || s.sites[0]?.id;
  const search = (q.get('search') || '').trim().toLowerCase();
  const siteName = (id) => s.sites.find((x) => x.id === id)?.name || s.sites[0]?.name || 'Site';
  const actor = s.actor || s.members[0] || { id: 'demo-user', name: 'Alex Démo' };
  const memberName = (id) => s.members.find((x) => x.id === id)?.name || actor.name;
  const now = new Date().toISOString();
  const limit = Number(q.get('limit') || 25);
  const offset = Number(q.get('offset') || 0);

  if (sub === 'products') {
    if (parts[2] && parts[3] === 'history') {
      const target = fs.products.find((p) => p.id === parts[2]);
      return target ? fs.products.filter((p) => p.code === target.code) : [];
    }
    if (parts[2] && method === 'GET') {
      const product = fs.products.find((p) => p.id === parts[2]);
      if (!product) throw new Error('Produit introuvable.');
      return product;
    }
    if (method === 'POST') {
      const prev = input.supersedesId ? fs.products.find((p) => p.id === input.supersedesId) : null;
      if (prev) prev.isCurrent = false;
      const item = {
        id: `fs-prod-${Date.now()}`,
        siteId,
        siteName: siteName(siteId),
        code: String(input.code || `PRD-${fs.products.length + 1}`),
        revision: prev ? prev.revision + 1 : 1,
        name: String(input.name || 'Nouveau produit'),
        description: String(input.description || ''),
        intendedUse: String(input.intendedUse || ''),
        targetConsumers: String(input.targetConsumers || ''),
        allergens: String(input.allergens || ''),
        packaging: String(input.packaging || ''),
        storageConditions: String(input.storageConditions || ''),
        shelfLifeDays: input.shelfLifeDays != null ? Number(input.shelfLifeDays) : null,
        processSteps: Array.isArray(input.processSteps) ? input.processSteps : ['Réception', 'Conditionnement'],
        ownerId: String(input.ownerId || actor.id),
        ownerName: memberName(input.ownerId || actor.id),
        supersedesId: prev?.id || null,
        isCurrent: true,
        createdBy: actor.id,
        createdAt: now,
      };
      fs.products.unshift(item);
      return item;
    }
    const items = fs.products.filter(
      (p) =>
        (!siteId || p.siteId === siteId) &&
        (!search || `${p.code} ${p.name}`.toLowerCase().includes(search)),
    );
    return { items: items.slice(offset, offset + limit), total: items.length };
  }

  if (sub === 'team') {
    if (parts[2] === 'eligible') return s.members;
    if (parts[2] && parts[3] === 'history') return fs.teamEvents[parts[2]] || [];
    if (method === 'POST') {
      const m = {
        id: `fs-team-${Date.now()}`,
        siteId,
        memberId: String(input.memberId || actor.id),
        memberName: memberName(input.memberId || actor.id),
        role: input.role || 'team_member',
        status: input.status || 'active',
        expertise: String(input.expertise || ''),
        responsibilities: String(input.responsibilities || ''),
        version: 1,
        changeReason: String(input.changeReason || 'Ajout membre'),
        createdBy: actor.id,
        updatedBy: actor.id,
        updatedByName: actor.name,
        createdAt: now,
        updatedAt: now,
      };
      fs.team.unshift(m);
      return m;
    }
    if (method === 'PATCH' && parts[2]) {
      const m = fs.team.find((x) => x.id === parts[2]);
      if (!m) throw new Error('Membre introuvable.');
      Object.assign(m, {
        role: input.role || m.role,
        status: input.status || m.status,
        expertise: input.expertise ?? m.expertise,
        responsibilities: input.responsibilities ?? m.responsibilities,
        changeReason: input.changeReason || m.changeReason,
        version: m.version + 1,
        updatedBy: actor.id,
        updatedByName: actor.name,
        updatedAt: now,
      });
      return m;
    }
    return fs.team.filter((m) => !siteId || m.siteId === siteId);
  }

  if (sub === 'hazards') {
    if (parts[2] && parts[3] === 'monitoring') {
      const list = fs.monitoring[parts[2]] || [];
      if (method === 'POST') {
        const rec = {
          id: `fs-mon-${Date.now()}`,
          siteId,
          hazardId: parts[2],
          measuredValue: Number(input.measuredValue || 0),
          unit: String(input.unit || ''),
          observedAt: String(input.observedAt || now),
          withinLimit: !input.deviationNote,
          deviationNote: String(input.deviationNote || ''),
          correction: String(input.correction || ''),
          recordedBy: actor.id,
          recordedByName: actor.name,
          recordedAt: now,
        };
        fs.monitoring[parts[2]] = [rec, ...list];
        return rec;
      }
      return { items: list.slice(offset, offset + limit), total: list.length, limit, offset };
    }
    if (parts[2] && parts[3] === 'decision' && method === 'POST') {
      const h = fs.hazards.find((x) => x.id === parts[2]);
      if (!h) throw new Error('Danger introuvable.');
      h.assessmentStatus = input.decision || 'validated';
      h.decisionNote = String(input.note || '');
      h.decidedBy = actor.id;
      h.decidedByName = actor.name;
      h.decidedAt = now;
      return h;
    }
    if (method === 'POST') {
      const prod = fs.products.find((p) => p.id === input.productId) || fs.products[0];
      const sev = Number(input.severity || 3);
      const prob = Number(input.probability || 2);
      const h = {
        id: `fs-haz-${Date.now()}`,
        siteId: prod?.siteId || siteId,
        productId: prod?.id || 'fs-prod-1',
        productCode: prod?.code || 'PRD-01',
        productName: prod?.name || 'Produit',
        productRevision: prod?.revision || 1,
        code: String(input.code || `DNG-${fs.hazards.length + 1}`),
        revision: 1,
        processStepIndex: Number(input.processStepIndex || 0),
        processStep: prod?.processSteps?.[Number(input.processStepIndex || 0)] || 'Étape 1',
        hazardType: input.hazardType || 'biological',
        hazardDescription: String(input.hazardDescription || ''),
        sourceOrCause: String(input.sourceOrCause || ''),
        severity: sev,
        probability: prob,
        riskScore: sev * prob,
        controlType: input.controlType || 'prp',
        controlMeasure: String(input.controlMeasure || ''),
        decisionRationale: String(input.decisionRationale || ''),
        criticalLimit: String(input.criticalLimit || ''),
        actionCriterion: String(input.actionCriterion || ''),
        monitoringMethod: String(input.monitoringMethod || ''),
        monitoringFrequency: String(input.monitoringFrequency || ''),
        correctiveAction: String(input.correctiveAction || ''),
        verificationMethod: String(input.verificationMethod || ''),
        ownerId: String(input.ownerId || actor.id),
        ownerName: memberName(input.ownerId || actor.id),
        supersedesId: null,
        isCurrent: true,
        assessmentStatus: 'proposed',
        decisionNote: null,
        decidedBy: null,
        decidedByName: null,
        decidedAt: null,
        createdBy: actor.id,
        createdAt: now,
      };
      fs.hazards.unshift(h);
      return h;
    }
    if (parts[2] && !parts[3]) {
      const hazard = fs.hazards.find((h) => h.id === parts[2]);
      if (!hazard) throw new Error('Danger introuvable.');
      return hazard;
    }
    const items = fs.hazards.filter((h) => (!siteId || h.siteId === siteId) && (!q.get('productId') || h.productId === q.get('productId')));
    return { items: items.slice(offset, offset + limit), total: items.length };
  }

  if (sub === 'lots') {
    if (parts[2] && parts[3] === 'trace') {
      const root = fs.lots.find((l) => l.id === parts[2]) || fs.lots[0];
      return { root, upstream: [], downstream: [], links: fs.lotLinks, truncated: false };
    }
    if (parts[2] && parts[3] === 'events') return [];
    if (method === 'POST') {
      const prod = fs.products.find((p) => p.id === input.productId) || fs.products[0];
      const lot = {
        id: `fs-lot-${Date.now()}`,
        siteId: prod?.siteId || siteId,
        productId: prod?.id || 'fs-prod-1',
        productCode: prod?.code || 'PRD-01',
        productName: prod?.name || 'Produit',
        lotCode: String(input.lotCode || `LOT-${Date.now().toString().slice(-4)}`),
        manufacturedAt: input.manufacturedAt || null,
        expiresAt: input.expiresAt || null,
        quantity: input.quantity != null ? Number(input.quantity) : null,
        unit: String(input.unit || 'kg'),
        status: 'active',
        revision: 1,
        supersedesId: null,
        isCurrent: true,
        changeReason: String(input.changeReason || 'Création lot démo'),
        createdBy: actor.id,
        createdByName: actor.name,
        createdAt: now,
      };
      fs.lots.unshift(lot);
      return lot;
    }
    const items = fs.lots.filter((l) => !siteId || l.siteId === siteId);
    return { items: items.slice(offset, offset + limit), total: items.length };
  }

  if (sub === 'recalls') {
    if (parts[2] && method === 'GET') return fs.recalls.find((r) => r.id === parts[2]) || fs.recalls[0];
    if (method === 'POST' && !parts[2]) {
      const rootLot = fs.lots.find((l) => l.id === input.rootLotId) || fs.lots[0];
      const rec = {
        id: `fs-rec-${Date.now()}`,
        siteId,
        reference: String(input.reference || `SIM-${fs.recalls.length + 1}`),
        reason: String(input.reason || 'Exercice de simulation'),
        status: input.status || 'exercise',
        startedAt: now,
        closedAt: null,
        durationSeconds: null,
        rootLotId: rootLot?.id || 'fs-lot-1',
        rootLotCode: rootLot?.lotCode || 'LOT-01',
        ownerId: actor.id,
        ownerName: actor.name,
        affectedLots: rootLot ? [{ ...rootLot, direction: 'root' }] : [],
        links: [],
        events: [],
      };
      fs.recalls.unshift(rec);
      return rec;
    }
    const items = fs.recalls.filter((r) => !siteId || r.siteId === siteId);
    return { items: items.slice(offset, offset + limit), total: items.length, limit, offset };
  }

  if (sub === 'assurance') {
    const kind = parts[2];
    if (!kind) {
      const filterSearch = (list, keys) =>
        list.filter(
          (row) =>
            (!siteId || !row.siteId || row.siteId === siteId) &&
            (!search || keys.some((k) => String(row[k] || '').toLowerCase().includes(search))),
        );
      const plans = filterSearch(fs.labPlans, ['testName', 'productName', 'analyte', 'method']);
      const programs = filterSearch(fs.prpPrograms, ['title', 'procedure', 'programType']);
      const checks = filterSearch(fs.checks, ['hazardCode', 'method', 'note']);
      const records = filterSearch(fs.prpRecords, ['programTitle', 'note', 'correctiveAction']);
      return {
        plans: plans.slice(offset, offset + limit),
        plansTotal: plans.length,
        programs: programs.slice(offset, offset + limit),
        programsTotal: programs.length,
        checks: checks.slice(offset, offset + limit),
        checksTotal: checks.length,
        prerequisiteRecords: records.slice(offset, offset + limit),
        prerequisiteRecordsTotal: records.length,
      };
    }
    if (kind === 'checks') {
      if (method === 'POST') {
        const h = fs.hazards.find((x) => x.id === input.hazardId) || fs.hazards[0];
        const c = {
          id: `fs-chk-${Date.now()}`,
          siteId,
          hazardId: h?.id || 'fs-haz-1',
          hazardCode: h?.code || 'DNG-01',
          checkType: input.checkType || 'verification',
          method: String(input.method || ''),
          result: input.result || 'effective',
          checkedOn: String(input.checkedOn || now),
          note: String(input.note || ''),
          evidenceReference: String(input.evidenceReference || ''),
          checkedBy: actor.id,
          checkedByName: actor.name,
          recordedAt: now,
        };
        fs.checks.unshift(c);
        return c;
      }
      return { items: fs.checks, total: fs.checks.length };
    }
    if (kind === 'lab-plans') {
      if (parts[3] && parts[4] === 'retire' && method === 'POST') {
        const plan = fs.labPlans.find((p) => p.id === parts[3]);
        if (!plan) throw new Error('Plan de laboratoire introuvable.');
        plan.active = false;
        return plan;
      }
      if (parts[3] && parts[4] === 'results') {
        const list = (fs.labResults[parts[3]] ||= []);
        if (method === 'POST') {
          const plan = fs.labPlans.find((p) => p.id === parts[3]);
          const lot = fs.lots.find((l) => l.id === input.lotId);
          const rec = {
            id: `fs-lres-${Date.now()}`,
            planId: parts[3],
            sampleReference: String(input.sampleReference || 'ECH-DEMO'),
            lotId: lot?.id || null,
            lotCode: lot?.lotCode || null,
            sampledAt: String(input.sampledAt || now),
            testedAt: String(input.testedAt || now),
            resultValue: input.resultValue != null ? Number(input.resultValue) : null,
            resultText: input.resultText ? String(input.resultText) : null,
            verdict: input.verdict || 'conform',
            deviationNote: String(input.deviationNote || ''),
            correctiveAction: String(input.correctiveAction || ''),
            nextDueOn: input.nextDueOn || null,
            evidenceReference: String(input.evidenceReference || ''),
            performedBy: actor.id,
            performedByName: actor.name,
            recordedAt: now,
          };
          list.unshift(rec);
          if (plan) {
            plan.resultCount = list.length;
            plan.nonconformCount = list.filter((r) => r.verdict === 'nonconform').length;
            plan.latestTestedAt = rec.testedAt;
            if (rec.nextDueOn) plan.nextDueOn = rec.nextDueOn;
          }
          return rec;
        }
        return { items: list.slice(offset, offset + limit), total: list.length, limit, offset };
      }
      if (parts[3] && method === 'GET') {
        return fs.labPlans.find((p) => p.id === parts[3]) || fs.labPlans[0];
      }
      if (method === 'POST') {
        const prod = fs.products.find((p) => p.id === input.productId) || fs.products[0];
        const haz = fs.hazards.find((h) => h.id === input.hazardId);
        const lot = fs.lots.find((l) => l.id === input.lotId);
        const plan = {
          id: `fs-lab-${Date.now()}`,
          siteId,
          productId: prod?.id || 'fs-prod-1',
          productCode: prod?.code || 'PRD-01',
          productName: prod?.name || 'Produit',
          hazardId: haz?.id || null,
          hazardCode: haz?.code || null,
          lotId: lot?.id || null,
          lotCode: lot?.lotCode || null,
          testName: String(input.testName || 'Analyse laboratoire'),
          method: String(input.method || ''),
          analyte: String(input.analyte || ''),
          frequency: String(input.frequency || 'Mensuel'),
          unit: String(input.unit || ''),
          minimumValue: input.minimumValue != null ? Number(input.minimumValue) : null,
          maximumValue: input.maximumValue != null ? Number(input.maximumValue) : null,
          ownerId: String(input.ownerId || actor.id),
          ownerName: memberName(input.ownerId || actor.id),
          active: true,
          createdAt: now,
          resultCount: 0,
          nonconformCount: 0,
          averageValue: null,
          latestTestedAt: null,
          nextDueOn: null,
        };
        fs.labPlans.unshift(plan);
        return plan;
      }
      return { items: fs.labPlans, total: fs.labPlans.length };
    }
    if (kind === 'lab-results' && parts[3]) {
      for (const list of Object.values(fs.labResults)) {
        const found = list.find((r) => r.id === parts[3]);
        if (found) return found;
      }
      return Object.values(fs.labResults)[0]?.[0] || null;
    }
    if (kind === 'prerequisite-programs') {
      if (parts[3] && parts[4] === 'retire' && method === 'POST') {
        const prp = fs.prpPrograms.find((p) => p.id === parts[3]);
        if (!prp) throw new Error('Programme prérequis introuvable.');
        prp.active = false;
        return prp;
      }
      if (method === 'POST') {
        const prp = {
          id: `fs-prp-${Date.now()}`,
          siteId,
          programType: input.programType || 'cleaning',
          title: String(input.title || 'Programme prérequis'),
          procedure: String(input.procedure || ''),
          frequency: String(input.frequency || 'Hebdomadaire'),
          ownerId: String(input.ownerId || actor.id),
          ownerName: memberName(input.ownerId || actor.id),
          active: true,
          createdAt: now,
          recordCount: 0,
          nonconformCount: 0,
          latestPerformedAt: null,
          nextDueOn: null,
        };
        fs.prpPrograms.unshift(prp);
        return prp;
      }
      return { items: fs.prpPrograms, total: fs.prpPrograms.length };
    }
    if (kind === 'prerequisite-records') {
      if (parts[3] && method === 'GET') {
        return fs.prpRecords.find((r) => r.id === parts[3]) || fs.prpRecords[0];
      }
      if (method === 'POST') {
        const prp = fs.prpPrograms.find((p) => p.id === input.programId);
        const rec = {
          id: `fs-prec-${Date.now()}`,
          siteId: prp?.siteId || siteId,
          programId: prp?.id || String(input.programId || ''),
          programTitle: prp?.title || 'Programme prérequis',
          programType: prp?.programType || 'other',
          performedAt: String(input.performedAt || now),
          outcome: input.outcome || 'conform',
          note: String(input.note || ''),
          correctiveAction: String(input.correctiveAction || ''),
          nextDueOn: input.nextDueOn || null,
          evidenceReference: String(input.evidenceReference || ''),
          performedBy: actor.id,
          performedByName: actor.name,
          recordedAt: now,
        };
        fs.prpRecords.unshift(rec);
        if (prp) {
          prp.recordCount += 1;
          if (rec.outcome === 'nonconform') prp.nonconformCount += 1;
          prp.latestPerformedAt = rec.performedAt;
          if (rec.nextDueOn) prp.nextDueOn = rec.nextDueOn;
        }
        return rec;
      }
      return { items: fs.prpRecords, total: fs.prpRecords.length };
    }
  }

  throw new Error('Cette opération de sécurité alimentaire n’est pas simulée dans la démonstration.');
}
