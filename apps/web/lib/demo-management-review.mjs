// Interactive demo backend for Management Reviews (ISO 9001 §9.3 / HLS)

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function ensureReviews(s) {
  if (!Array.isArray(s.managementReviews)) {
    const site = s.sites?.[0] || { id: 'site-1', name: 'Site principal' };
    s.managementReviews = [
      {
        id: 'mr-demo-1',
        siteId: site.id,
        siteName: site.name,
        title: `Revue de direction S1 ${new Date().getUTCFullYear()}`,
        periodLabel: `Janvier – Juin ${new Date().getUTCFullYear()}`,
        reviewDate: new Date().toISOString().slice(0, 10),
        standards: ['ISO 9001', 'ISO 45001', 'ISO 14001', 'ISO 22000'],
        chairperson: s.members?.[0]?.name || 'Alex Démo',
        participants: (s.members || []).map((m) => m.name).join(', '),
        status: 'draft',
        summary:
          'Système globalement maîtrisé. Renforcer le taux de clôture des actions prioritaires et la simulation de rappel HACCP.',
        inputs: {
          openActions: (s.actions || []).filter((a) => a.status === 'open').length,
          totalAudits: (s.audits || []).length,
          totalReports: (s.reports || []).length,
          totalRisks: (s.risks || []).length,
          totalObligations: (s.obligations || []).length,
          publishedDocs: (s.documents || []).length,
        },
        decisions: [
          {
            id: 'dec-demo-1',
            title: 'Planifier un exercice de rappel produit ISO 22000 (< 4 h) avant fin de trimestre',
            ownerId: s.members?.[0]?.id || '',
            ownerName: s.members?.[0]?.name || 'Alex Démo',
            dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
            actionId: null,
          },
          {
            id: 'dec-demo-2',
            title: 'Valider la mise à jour du registre des obligations réglementaires',
            ownerId: s.members?.[1]?.id || s.members?.[0]?.id || '',
            ownerName: s.members?.[1]?.name || 'Aïcha Exemple',
            dueDate: new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10),
            actionId: null,
          },
        ],
        signedBy: null,
        signedAt: null,
        signatureHash: null,
        createdAt: new Date().toISOString(),
      },
    ];
  }
  return s.managementReviews;
}

function liveInputs(s, siteId) {
  const bySite = (arr) => (siteId ? (arr || []).filter((x) => !x.siteId || x.siteId === siteId) : arr || []);
  return {
    openActions: bySite(s.actions).filter((a) => a.status === 'open').length,
    totalAudits: bySite(s.audits).length,
    totalReports: bySite(s.reports).length,
    totalRisks: bySite(s.risks).length,
    totalObligations: bySite(s.obligations).length,
    publishedDocs: (s.documents || []).length,
  };
}

export function demoManagementReview(s, pathname, method, input, q) {
  const reviews = ensureReviews(s);
  const parts = pathname.split('/'); // ['management-reviews', id?, sub?, decId?, act?]
  const id = parts[1];

  if (!id && method === 'GET') {
    const siteId = q.get('siteId') || '';
    const filtered = siteId ? reviews.filter((r) => r.siteId === siteId) : reviews;
    return { items: filtered, total: filtered.length, liveInputs: liveInputs(s, siteId) };
  }

  if (!id && method === 'POST') {
    const site = (s.sites || []).find((x) => x.id === input?.siteId) || s.sites?.[0];
    const row = {
      id: uid('mr'),
      siteId: site?.id || '',
      siteName: site?.name || 'Site',
      title: String(input?.title || 'Revue de direction').trim(),
      periodLabel: String(input?.periodLabel || '').trim(),
      reviewDate: String(input?.reviewDate || new Date().toISOString().slice(0, 10)),
      standards: Array.isArray(input?.standards) ? input.standards : ['ISO 9001'],
      chairperson: String(input?.chairperson || s.members?.[0]?.name || ''),
      participants: String(input?.participants || ''),
      status: 'draft',
      summary: String(input?.summary || ''),
      inputs: liveInputs(s, site?.id),
      decisions: [],
      signedBy: null,
      signedAt: null,
      signatureHash: null,
      createdAt: new Date().toISOString(),
    };
    reviews.unshift(row);
    return row;
  }

  const target = reviews.find((r) => r.id === id);
  if (!target) throw new Error('Revue de direction introuvable.');

  if (parts[2] === 'decisions' && !parts[3] && method === 'POST') {
    const owner = (s.members || []).find((m) => m.id === input?.ownerId) || s.members?.[0];
    const dec = {
      id: uid('dec'),
      title: String(input?.title || '').trim(),
      ownerId: owner?.id || '',
      ownerName: owner?.name || 'Responsable',
      dueDate: String(input?.dueDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)),
      actionId: null,
    };
    target.decisions.push(dec);
    return target;
  }

  if (parts[2] === 'decisions' && parts[3] && parts[4] === 'action' && method === 'POST') {
    const dec = target.decisions.find((d) => d.id === parts[3]);
    if (!dec) throw new Error('Décision introuvable.');
    if (!dec.actionId) {
      const actionId = uid('act-mr');
      s.actions.unshift({
        id: actionId,
        title: dec.title,
        origin: `Revue de direction · ${target.title}`,
        siteId: target.siteId,
        siteName: target.siteName,
        ownerId: dec.ownerId,
        ownerName: dec.ownerName,
        priority: 'high',
        status: 'open',
        dueDate: dec.dueDate,
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        reportId: null,
        riskId: null,
        obligationId: null,
      });
      dec.actionId = actionId;
    }
    return target;
  }

  if (parts[2] === 'finalize' && method === 'POST') {
    target.status = 'approved';
    target.signedBy = String(input?.signer || s.members?.[0]?.name || 'Direction');
    target.signedAt = new Date().toISOString();
    target.signatureHash = `sha256:${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`;
    return target;
  }

  throw new Error('Action non prise en charge sur la revue de direction.');
}
