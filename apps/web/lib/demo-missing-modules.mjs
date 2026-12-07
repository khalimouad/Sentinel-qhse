// Local browser demo handlers for the 4 remaining modules so 100% of Sentinel QHSE
// screens work interactively in /demo without "Cette opération n'est pas simulée".
// Strictly browser-only; never imported by API, auth, or database code.

const nowIso = () => new Date().toISOString();
const dayOffset = (offset = 0) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
const pageSlice = (items, q) => {
  const offset = Math.max(0, Number(q.get('offset') || 0));
  const limit = Math.min(100, Math.max(1, Number(q.get('limit') || 25)));
  return { items: items.slice(offset, offset + limit), total: items.length };
};

// ---------------------------------------------------------------------------
// 1. Santé au travail SST (safety-health)
// ---------------------------------------------------------------------------
function initSafetyHealth(s) {
  if (s.safetyHealth) return s.safetyHealth;
  const site0 = s.sites[0] || { id: 'site-1', name: 'Abidjan · Site fictif' };
  const m0 = s.members[0] || { id: 'u1', name: 'Alex Démo' };
  const m1 = s.members[1] || m0;
  const m2 = s.members[2] || m1;
  s.safetyHealth = {
    appointments: [
      {
        id: 'sh-apt-1',
        siteId: site0.id,
        siteName: site0.name,
        employeeId: m1.id,
        employeeName: m1.name,
        providerId: m0.id,
        providerName: m0.name,
        appointmentOn: dayOffset(5),
        state: 'scheduled',
        fitnessStatus: null,
        assessedOn: null,
        validUntil: null,
        cancelReason: null,
        createdAt: nowIso(),
      },
      {
        id: 'sh-apt-2',
        siteId: site0.id,
        siteName: site0.name,
        employeeId: m2.id,
        employeeName: m2.name,
        providerId: m0.id,
        providerName: m0.name,
        appointmentOn: dayOffset(-12),
        state: 'completed',
        fitnessStatus: 'fit',
        assessedOn: dayOffset(-12),
        validUntil: dayOffset(353),
        cancelReason: null,
        createdAt: nowIso(),
      },
    ],
  };
  return s.safetyHealth;
}

export function demoSafetyHealth(s, pathname, method, input, q) {
  const store = initSafetyHealth(s);
  const parts = pathname.split('/');
  const sub = parts[1];
  const cmd = parts[2];
  const siteId = q.get('siteId') || input.siteId || s.sites[0]?.id || '';
  const search = (q.get('search') || '').trim().toLowerCase();
  const memberName = (id) => s.members.find((m) => m.id === id)?.name || s.members[0]?.name || 'Membre';
  const siteName = (id) => s.sites.find((x) => x.id === id)?.name || s.sites[0]?.name || 'Site';

  if (sub === 'providers' && method === 'GET') {
    const provider = s.members[0];
    return provider
      ? [{ id: provider.id, name: provider.name, authorizationValidUntil: dayOffset(365) }]
      : [];
  }

  if (!sub && method === 'GET') {
    const items = store.appointments.filter(
      (a) =>
        (!siteId || a.siteId === siteId) &&
        (!search ||
          `${a.employeeName} ${a.providerName} ${a.appointmentOn}`.toLowerCase().includes(search)),
    );
    return pageSlice(items, q);
  }

  if (!sub && method === 'POST') {
    const row = {
      id: `sh-apt-${Date.now()}`,
      siteId,
      siteName: siteName(siteId),
      employeeId: String(input.employeeId || s.members[1]?.id || s.members[0]?.id),
      employeeName: memberName(input.employeeId),
      providerId: String(input.providerId || s.members[0]?.id),
      providerName: memberName(input.providerId),
      appointmentOn: String(input.appointmentOn || dayOffset(7)),
      state: 'scheduled',
      fitnessStatus: null,
      assessedOn: null,
      validUntil: null,
      cancelReason: null,
      createdAt: nowIso(),
    };
    store.appointments.unshift(row);
    return row;
  }

  if (sub && cmd === 'assessment' && method === 'POST') {
    const row = store.appointments.find((a) => a.id === sub);
    if (!row) throw new Error('Rendez-vous introuvable.');
    row.state = 'completed';
    row.assessedOn = String(input.assessedOn || dayOffset(0));
    row.fitnessStatus = String(input.fitnessStatus || 'fit');
    row.validUntil = String(input.validUntil || dayOffset(365));
    return row;
  }

  if (sub && cmd === 'cancel' && method === 'POST') {
    const row = store.appointments.find((a) => a.id === sub);
    if (!row) throw new Error('Rendez-vous introuvable.');
    row.state = 'cancelled';
    row.cancelReason = String(input.reason || 'other');
    return row;
  }

  if (method !== 'GET') throw new Error('Cette opération n’est pas simulée dans la démonstration.');
  return pageSlice(store.appointments, q);
}

// ---------------------------------------------------------------------------
// 2. Contexte & parties intéressées (context-analysis)
// ---------------------------------------------------------------------------
function initContextAnalysis(s) {
  if (s.contextAnalysis) return s.contextAnalysis;
  const site0 = s.sites[0] || { id: 'site-1', name: 'Abidjan · Site fictif' };
  const m0 = s.members[0] || { id: 'u1', name: 'Alex Démo' };
  const now = nowIso();
  s.contextAnalysis = {
    parties: [
      {
        id: 'ctx-party-1',
        groupId: 'ctx-party-grp-1',
        siteId: site0.id,
        siteName: site0.name,
        partyName: 'Clients industriels export',
        partyType: 'customer',
        needs: 'Respect strict des délais, traçabilité lot et certificats de conformité.',
        expectations: 'Zéro réclamation sécurité produit et réponse sous 24 h.',
        monitoring: 'Enquête annuelle + revue trimestrielle des réclamations.',
        ownerId: m0.id,
        ownerName: m0.name,
        reviewOn: dayOffset(60),
        reviewOverdue: false,
        revision: 1,
        createdAt: now,
      },
      {
        id: 'ctx-party-2',
        groupId: 'ctx-party-grp-2',
        siteId: site0.id,
        siteName: site0.name,
        partyName: 'Inspection du travail & autorités SST',
        partyType: 'regulator',
        needs: 'Conformité réglementaire SST et registre DUERP à jour.',
        expectations: 'Déclaration immédiate des accidents graves et suivi médical.',
        monitoring: 'Veille réglementaire mensuelle + audits internes.',
        ownerId: m0.id,
        ownerName: m0.name,
        reviewOn: dayOffset(45),
        reviewOverdue: false,
        revision: 1,
        createdAt: now,
      },
    ],
    factors: [
      {
        id: 'ctx-fac-1',
        groupId: 'ctx-fac-grp-1',
        siteId: site0.id,
        siteName: site0.name,
        framework: 'swot',
        category: 'strength',
        description: 'Équipe QHSE formée et digitalisation des registres multi-sites.',
        impact: 'Réactivité accrue lors des audits et traçabilité immédiate.',
        response: 'Maintenir le programme annuel de formation interne.',
        ownerId: m0.id,
        ownerName: m0.name,
        reviewOn: dayOffset(90),
        reviewOverdue: false,
        revision: 1,
        createdAt: now,
      },
      {
        id: 'ctx-fac-2',
        groupId: 'ctx-fac-grp-2',
        siteId: site0.id,
        siteName: site0.name,
        framework: 'swot',
        category: 'threat',
        description: 'Instabilité énergétique et variations de température sur la chaîne froide.',
        impact: 'Risque de rupture de conservation et d’arrêt de production.',
        response: 'Groupe électrogène secouru et contrôle automatisé.',
        ownerId: m0.id,
        ownerName: m0.name,
        reviewOn: dayOffset(30),
        reviewOverdue: false,
        revision: 1,
        createdAt: now,
      },
      {
        id: 'ctx-fac-3',
        groupId: 'ctx-fac-grp-3',
        siteId: site0.id,
        siteName: site0.name,
        framework: 'pestel',
        category: 'legal',
        description: 'Renforcement des exigences environnementales sur les rejets industriels.',
        impact: 'Mise à niveau des autorisations et contrôles périodiques.',
        response: 'Suivi trimestriel des permis et mesures laboratoire.',
        ownerId: m0.id,
        ownerName: m0.name,
        reviewOn: dayOffset(60),
        reviewOverdue: false,
        revision: 1,
        createdAt: now,
      },
    ],
    reviews: [
      {
        id: 'ctx-rev-1',
        groupId: 'ctx-rev-grp-1',
        siteId: site0.id,
        siteName: site0.name,
        meetingOn: dayOffset(-15),
        periodStart: dayOffset(-105),
        periodEnd: dayOffset(-15),
        participantIds: s.members.map((m) => m.id),
        participantNames: s.members.map((m) => m.name),
        agenda: 'Revue des indicateurs QHSE, audits internes, risques majeurs et ressources.',
        summary: 'Objectifs qualité atteints à 94 % ; 2 actions SST prioritaires maintenues.',
        decisions: 'Renforcer la fréquence des exercices d’urgence et valider le plan HACCP.',
        revision: 1,
        createdAt: now,
      },
    ],
    reviewActions: {},
  };
  return s.contextAnalysis;
}

export function demoContextAnalysis(s, pathname, method, input, q) {
  const store = initContextAnalysis(s);
  const parts = pathname.split('/');
  const sub = parts[1]; // parties | factors | reviews
  const id = parts[2];
  const cmd = parts[3];
  const siteId = q.get('siteId') || input.siteId || s.sites[0]?.id || '';
  const search = (q.get('search') || '').trim().toLowerCase();
  const memberName = (uid) => s.members.find((m) => m.id === uid)?.name || s.members[0]?.name || 'Membre';
  const siteName = (sid) => s.sites.find((x) => x.id === sid)?.name || s.sites[0]?.name || 'Site';

  if (sub === 'parties') {
    if (id && cmd === 'revisions' && method === 'GET') {
      const target = store.parties.find((p) => p.id === id);
      return store.parties.filter((p) => p.groupId === target?.groupId || p.id === id);
    }
    if (id && cmd === 'revisions' && method === 'POST') {
      const prev = store.parties.find((p) => p.id === id);
      const nextRev = (prev?.revision || 1) + 1;
      const item = {
        ...(prev || {}),
        ...input,
        id: `ctx-party-${Date.now()}`,
        groupId: prev?.groupId || id,
        siteId: input.siteId || prev?.siteId || siteId,
        siteName: siteName(input.siteId || prev?.siteId || siteId),
        ownerName: memberName(input.ownerId),
        revision: nextRev,
        reviewOverdue: false,
        createdAt: nowIso(),
      };
      store.parties.unshift(item);
      return { id: item.id, revision: item.revision };
    }
    if (!id && method === 'POST') {
      const gid = `ctx-party-grp-${Date.now()}`;
      const item = {
        id: `ctx-party-${Date.now()}`,
        groupId: gid,
        siteId,
        siteName: siteName(siteId),
        partyName: String(input.partyName || ''),
        partyType: String(input.partyType || 'customer'),
        needs: String(input.needs || ''),
        expectations: String(input.expectations || ''),
        monitoring: String(input.monitoring || ''),
        ownerId: String(input.ownerId || s.members[0]?.id),
        ownerName: memberName(input.ownerId),
        reviewOn: String(input.reviewOn || dayOffset(90)),
        reviewOverdue: false,
        revision: 1,
        createdAt: nowIso(),
      };
      store.parties.unshift(item);
      return item;
    }
    // Latest revision per groupId
    const seen = new Set();
    const latest = store.parties.filter((p) => {
      if (seen.has(p.groupId)) return false;
      seen.add(p.groupId);
      return (!siteId || p.siteId === siteId) && (!search || `${p.partyName} ${p.needs} ${p.expectations}`.toLowerCase().includes(search));
    });
    return pageSlice(latest, q);
  }

  if (sub === 'factors') {
    const fw = q.get('framework') || '';
    if (id && cmd === 'revisions' && method === 'GET') {
      const target = store.factors.find((f) => f.id === id);
      return store.factors.filter((f) => f.groupId === target?.groupId || f.id === id);
    }
    if (id && cmd === 'revisions' && method === 'POST') {
      const prev = store.factors.find((f) => f.id === id);
      const nextRev = (prev?.revision || 1) + 1;
      const item = {
        ...(prev || {}),
        ...input,
        id: `ctx-fac-${Date.now()}`,
        groupId: prev?.groupId || id,
        siteId: input.siteId || prev?.siteId || siteId,
        siteName: siteName(input.siteId || prev?.siteId || siteId),
        ownerName: memberName(input.ownerId),
        revision: nextRev,
        reviewOverdue: false,
        createdAt: nowIso(),
      };
      store.factors.unshift(item);
      return { id: item.id, revision: item.revision };
    }
    if (!id && method === 'POST') {
      const gid = `ctx-fac-grp-${Date.now()}`;
      const item = {
        id: `ctx-fac-${Date.now()}`,
        groupId: gid,
        siteId,
        siteName: siteName(siteId),
        framework: String(input.framework || 'swot'),
        category: String(input.category || 'strength'),
        description: String(input.description || ''),
        impact: String(input.impact || ''),
        response: String(input.response || ''),
        ownerId: String(input.ownerId || s.members[0]?.id),
        ownerName: memberName(input.ownerId),
        reviewOn: String(input.reviewOn || dayOffset(90)),
        reviewOverdue: false,
        revision: 1,
        createdAt: nowIso(),
      };
      store.factors.unshift(item);
      return item;
    }
    const seen = new Set();
    const latest = store.factors.filter((f) => {
      if (seen.has(f.groupId)) return false;
      seen.add(f.groupId);
      return (!siteId || f.siteId === siteId) && (!fw || f.framework === fw);
    });
    return pageSlice(latest, q);
  }

  if (sub === 'reviews') {
    if (id && cmd === 'revisions' && method === 'GET') {
      const target = store.reviews.find((r) => r.id === id);
      return store.reviews.filter((r) => r.groupId === target?.groupId || r.id === id);
    }
    if (id && cmd === 'revisions' && method === 'POST') {
      const prev = store.reviews.find((r) => r.id === id);
      const nextRev = (prev?.revision || 1) + 1;
      const item = {
        ...(prev || {}),
        ...input,
        id: `ctx-rev-${Date.now()}`,
        groupId: prev?.groupId || id,
        siteId: input.siteId || prev?.siteId || siteId,
        siteName: siteName(input.siteId || prev?.siteId || siteId),
        participantNames: (input.participantIds || []).map(memberName),
        revision: nextRev,
        createdAt: nowIso(),
      };
      store.reviews.unshift(item);
      return item;
    }
    if (id && cmd === 'actions') {
      if (method === 'POST') {
        const rev = store.reviews.find((r) => r.id === id);
        const act = {
          id: crypto.randomUUID(),
          title: String(input.title || 'Suite revue de direction'),
          origin: 'Revue de contexte',
          siteId: rev?.siteId || siteId,
          siteName: rev?.siteName || siteName(siteId),
          ownerId: String(input.ownerId || s.members[0]?.id),
          ownerName: memberName(input.ownerId),
          priority: input.priority || 'normal',
          status: 'open',
          dueDate: input.dueDate || null,
          version: 1,
          createdAt: nowIso(),
          updatedAt: nowIso(),
          reportId: null,
          riskId: null,
          obligationId: null,
        };
        s.actions.unshift(act);
        (store.reviewActions[id] ||= []).unshift(act);
        return act;
      }
      return store.reviewActions[id] || [];
    }
    if (id && method === 'GET') {
      return store.reviews.find((r) => r.id === id) || store.reviews[0];
    }
    if (!id && method === 'POST') {
      const gid = `ctx-rev-grp-${Date.now()}`;
      const item = {
        id: `ctx-rev-${Date.now()}`,
        groupId: gid,
        siteId,
        siteName: siteName(siteId),
        meetingOn: String(input.meetingOn || dayOffset(0)),
        periodStart: String(input.periodStart || dayOffset(-90)),
        periodEnd: String(input.periodEnd || dayOffset(0)),
        participantIds: input.participantIds || [s.members[0]?.id],
        participantNames: (input.participantIds || [s.members[0]?.id]).map(memberName),
        agenda: String(input.agenda || ''),
        summary: String(input.summary || ''),
        decisions: String(input.decisions || ''),
        revision: 1,
        createdAt: nowIso(),
      };
      store.reviews.unshift(item);
      return item;
    }
    const seen = new Set();
    const latest = store.reviews.filter((r) => {
      if (seen.has(r.groupId)) return false;
      seen.add(r.groupId);
      return !siteId || r.siteId === siteId;
    });
    return pageSlice(latest, q);
  }

  throw new Error('Cette opération n’est pas simulée dans la démonstration.');
}

// ---------------------------------------------------------------------------
// 3. Diagnostic HLS (hls-diagnostics)
// ---------------------------------------------------------------------------
function initHlsDiagnostics(s) {
  if (s.hlsDiagnostics) return s.hlsDiagnostics;
  const site0 = s.sites[0] || { id: 'site-1', name: 'Abidjan · Site fictif' };
  const m0 = s.members[0] || { id: 'u1', name: 'Alex Démo' };
  const now = nowIso();
  s.hlsDiagnostics = {
    diagnostics: [
      {
        id: 'hls-diag-1',
        siteId: site0.id,
        siteName: site0.name,
        standardTitle: 'ISO 9001 / ISO 45001 (Structure HLS)',
        standardEdition: 'Édition 2015 / 2018 · Démo',
        scope: 'Diagnostic initial des chapitres clés sur le site pilote.',
        reviewOn: dayOffset(30),
        revision: 1,
        hasSuccessor: false,
        createdAt: now,
        clauses: [
          {
            id: 'hls-cl-1',
            clauseRef: '4.1',
            title: 'Compréhension de l’organisme et de son contexte',
            assessmentStatus: 'compliant',
            justification: 'Analyse SWOT/PESTEL réalisée et revue annuellement.',
            evidenceReference: 'Revue de direction · DEMO-CTX-01',
            ownerId: m0.id,
          },
          {
            id: 'hls-cl-2',
            clauseRef: '6.1',
            title: 'Actions face aux risques et opportunités',
            assessmentStatus: 'partial',
            justification: 'Matrice des risques en place ; réévaluation SST à finaliser sur 1 atelier.',
            evidenceReference: 'Registre des risques · DEMO-RSK-01',
            ownerId: m0.id,
          },
          {
            id: 'hls-cl-3',
            clauseRef: '9.2',
            title: 'Audit interne',
            assessmentStatus: 'noncompliant',
            justification: 'Plan d’audit interne planifié mais non encore clôturé sur l’année.',
            evidenceReference: 'Programme d’audit · DEMO-AUD-01',
            ownerId: m0.id,
          },
        ],
      },
    ],
    suggestions: {},
  };
  return s.hlsDiagnostics;
}

function summarizeDiagnostic(d) {
  return {
    id: d.id,
    siteId: d.siteId,
    siteName: d.siteName,
    standardTitle: d.standardTitle,
    standardEdition: d.standardEdition,
    reviewOn: d.reviewOn,
    revision: d.revision,
    hasSuccessor: d.hasSuccessor,
    clauseCount: d.clauses.length,
    noncompliantCount: d.clauses.filter((c) => c.assessmentStatus === 'noncompliant').length,
    partialCount: d.clauses.filter((c) => c.assessmentStatus === 'partial').length,
    createdAt: d.createdAt,
  };
}

export function demoHlsDiagnostics(s, pathname, method, input, q) {
  const store = initHlsDiagnostics(s);
  const parts = pathname.split('/');
  const id = parts[1];
  const cmd = parts[2];
  const siteId = q.get('siteId') || input.siteId || s.sites[0]?.id || '';
  const memberName = (uid) => s.members.find((m) => m.id === uid)?.name || s.members[0]?.name || 'Membre';
  const siteName = (sid) => s.sites.find((x) => x.id === sid)?.name || s.sites[0]?.name || 'Site';

  if (!id && method === 'GET') {
    const items = store.diagnostics
      .filter((d) => !siteId || d.siteId === siteId)
      .map(summarizeDiagnostic);
    return pageSlice(items, q);
  }

  if (!id && method === 'POST') {
    const diag = {
      id: `hls-diag-${Date.now()}`,
      siteId,
      siteName: siteName(siteId),
      standardTitle: String(input.standardTitle || 'Référentiel interne'),
      standardEdition: String(input.standardEdition || 'V1'),
      scope: String(input.scope || ''),
      reviewOn: String(input.reviewOn || dayOffset(30)),
      revision: 1,
      hasSuccessor: false,
      createdAt: nowIso(),
      clauses: (input.clauses || []).map((c, idx) => ({
        ...c,
        id: `hls-cl-${Date.now()}-${idx}`,
      })),
    };
    store.diagnostics.unshift(diag);
    return diag;
  }

  const diag = store.diagnostics.find((d) => d.id === id);
  if (!diag) throw new Error('Diagnostic introuvable.');

  if (cmd === 'revisions' && method === 'POST') {
    diag.hasSuccessor = true;
    const next = {
      ...diag,
      id: `hls-diag-${Date.now()}`,
      standardTitle: String(input.standardTitle || diag.standardTitle),
      standardEdition: String(input.standardEdition || diag.standardEdition),
      scope: String(input.scope || diag.scope),
      reviewOn: String(input.reviewOn || diag.reviewOn),
      revision: diag.revision + 1,
      hasSuccessor: false,
      createdAt: nowIso(),
      clauses: (input.clauses || []).map((c, idx) => ({
        ...c,
        id: `hls-cl-${Date.now()}-${idx}`,
      })),
    };
    store.diagnostics.unshift(next);
    return next;
  }

  if (cmd === 'actions' && method === 'GET') {
    const clauseIds = new Set(diag.clauses.map((c) => c.id));
    return s.actions.filter((a) => a.hlsDiagnosticClauseId && clauseIds.has(a.hlsDiagnosticClauseId));
  }

  if (cmd === 'suggestions' && method === 'GET') {
    return store.suggestions[diag.id] || [];
  }

  if (cmd === 'clauses' && parts[3] && parts[4] === 'actions' && method === 'POST') {
    const clauseId = parts[3];
    const act = {
      id: crypto.randomUUID(),
      title: String(input.title || 'Action issue du diagnostic HLS'),
      origin: 'Diagnostic HLS',
      siteId: diag.siteId,
      siteName: diag.siteName,
      ownerId: String(input.ownerId || s.members[0]?.id),
      ownerName: memberName(input.ownerId),
      priority: input.priority || 'normal',
      status: 'open',
      dueDate: input.dueDate || null,
      version: 1,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      reportId: null,
      riskId: null,
      obligationId: null,
      hlsDiagnosticClauseId: clauseId,
    };
    s.actions.unshift(act);
    const list = (store.suggestions[diag.id] ||= []);
    const existing = list.find((x) => x.clauseId === clauseId);
    const ev = { decision: 'accepted', actorName: s.members[0]?.name || 'Alex Démo', occurredAt: nowIso(), actionTitle: act.title, reason: null };
    if (existing) {
      existing.decision = 'accepted';
      existing.actionId = act.id;
      existing.actionTitle = act.title;
      existing.actorName = ev.actorName;
      existing.history.unshift(ev);
    } else {
      list.push({ clauseId, decision: 'accepted', actionId: act.id, actionTitle: act.title, actorName: ev.actorName, reason: null, history: [ev] });
    }
    return act;
  }

  if (cmd === 'clauses' && parts[3] && parts[4] === 'suggestion' && parts[5] === 'ignore' && method === 'POST') {
    const clauseId = parts[3];
    const list = (store.suggestions[diag.id] ||= []);
    const existing = list.find((x) => x.clauseId === clauseId);
    const ev = { decision: 'ignored', actorName: s.members[0]?.name || 'Alex Démo', occurredAt: nowIso(), actionTitle: null, reason: String(input.reason || '') };
    if (existing) {
      existing.decision = 'ignored';
      existing.reason = ev.reason;
      existing.actorName = ev.actorName;
      existing.history.unshift(ev);
    } else {
      list.push({ clauseId, decision: 'ignored', actionId: null, actionTitle: null, actorName: ev.actorName, reason: ev.reason, history: [ev] });
    }
    return existing || list[list.length - 1];
  }

  if (method !== 'GET') throw new Error('Cette opération n’est pas simulée dans la démonstration.');
  return diag;
}

// ---------------------------------------------------------------------------
// 4. Satisfaction clients & collaborateurs (satisfaction)
// ---------------------------------------------------------------------------
function initSatisfaction(s) {
  if (s.satisfaction) return s.satisfaction;
  const site0 = s.sites[0] || { id: 'site-1', name: 'Abidjan · Site fictif' };
  const now = nowIso();
  s.satisfaction = {
    surveys: [
      {
        id: 'sat-surv-1',
        siteId: site0.id,
        kind: 'customer',
        title: 'Satisfaction clients T4 — exemple de démonstration',
        questions: [
          { id: 'q1', label: 'Votre satisfaction globale' },
          { id: 'q2', label: 'Qualité et conformité des livraisons' },
          { id: 'q3', label: 'Réactivité du support qualité' },
        ],
        status: 'open',
        createdAt: now,
      },
    ],
    summaries: {
      'sat-surv-1': {
        responses: 8,
        suppressed: false,
        questions: [
          { id: 'q1', label: 'Votre satisfaction globale', average: 4.5, distribution: { '4': 4, '5': 4 } },
          { id: 'q2', label: 'Qualité et conformité des livraisons', average: 4.6, distribution: { '4': 3, '5': 5 } },
          { id: 'q3', label: 'Réactivité du support qualité', average: 4.3, distribution: { '3': 1, '4': 4, '5': 3 } },
        ],
      },
    },
  };
  return s.satisfaction;
}

export function demoSatisfaction(s, pathname, method, input, q) {
  const store = initSatisfaction(s);
  const parts = pathname.split('/');
  const id = parts[1];
  const cmd = parts[2];
  const siteId = q.get('siteId') || input.siteId || s.sites[0]?.id || '';
  const search = (q.get('search') || '').trim().toLowerCase();

  if (!id && method === 'GET') {
    const items = store.surveys.filter(
      (x) => (!siteId || x.siteId === siteId) && (!search || x.title.toLowerCase().includes(search)),
    );
    return pageSlice(items, q);
  }

  if (!id && method === 'POST') {
    const survey = {
      id: `sat-surv-${Date.now()}`,
      siteId,
      kind: input.kind === 'collaborator' ? 'collaborator' : 'customer',
      title: String(input.title || 'Nouvelle enquête'),
      questions: Array.isArray(input.questions) ? input.questions : [],
      status: 'open',
      createdAt: nowIso(),
    };
    store.surveys.unshift(survey);
    store.summaries[survey.id] = { responses: 0, suppressed: true };
    return survey;
  }

  const survey = store.surveys.find((x) => x.id === id);
  if (!survey) throw new Error('Enquête introuvable.');

  if (cmd === 'summary' && method === 'GET') {
    return store.summaries[survey.id] || { responses: 0, suppressed: true };
  }

  if (cmd === 'invitations' && method === 'POST') {
    const count = Math.min(50, Math.max(1, Number(input.count || 5)));
    return Array.from({ length: count }, (_, i) => ({
      token: `demo-${survey.id.slice(-4)}-${Date.now().toString(36)}-${i + 1}`,
    }));
  }

  if (cmd === 'close' && method === 'POST') {
    survey.status = 'closed';
    return survey;
  }

  if (method !== 'GET') throw new Error('Cette opération n’est pas simulée dans la démonstration.');
  return survey;
}
