// Browser-only demo backend for Phase C — ISO 22716 Cosmetics GMP (§2.10)

const day = (offset = 0) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

function ensureCosmetics(s) {
  if (!s.cosmetics) {
    s.cosmetics = {
      rawMaterials: [
        { id: 'cos-rm-1', code: 'MP-KAR-2604', name: 'Beurre de karité raffiné bio', supplier: 'Coopérative Korhogo', lot: 'KAR-26-088', coaVerified: true, status: 'released', receivedOn: day(-12) },
        { id: 'cos-rm-2', code: 'MP-VIT-2611', name: 'Tocophérol (Vitamine E)', supplier: 'BioActive Europe', lot: 'TOC-2026-14', coaVerified: false, status: 'quarantine', receivedOn: day(-2) },
      ],
      batches: [
        { id: 'cos-b-1', batchNumber: 'LOT-COS-26051', productName: 'Crème Hydratante Karité 200 ml', dipRef: 'DIP-KAR-001', quantity: 4500, microCheck: 'Conforme (< 100 UFC/g)', status: 'released', releasedBy: 'Camille Exemple', date: day(-8) },
        { id: 'cos-b-2', batchNumber: 'LOT-COS-26059', productName: 'Huile Sèche Éclat 100 ml', dipRef: 'DIP-HUI-004', quantity: 2200, microCheck: 'En cours labo', status: 'quarantine', releasedBy: null, date: day(-1) },
      ],
      deviations: [
        { id: 'cos-dev-1', reference: 'DEV-BPF-012', kind: 'Déviation BPF', batchNumber: 'LOT-COS-26051', summary: 'Température cuve émulsion à +2 °C pendant 4 min — impact stabilité vérifié nul.', status: 'closed', date: day(-10) },
      ],
    };
  }
  return s.cosmetics;
}

export function demoCosmetics(s, { id, operation, method, input }) {
  const cos = ensureCosmetics(s);

  if (!id && method === 'GET') {
    return {
      rawMaterials: cos.rawMaterials,
      batches: cos.batches,
      deviations: cos.deviations,
      summary: {
        rawQuarantine: cos.rawMaterials.filter((r) => r.status === 'quarantine').length,
        batchesReleased: cos.batches.filter((b) => b.status === 'released').length,
        batchesQuarantine: cos.batches.filter((b) => b.status === 'quarantine').length,
        openDeviations: cos.deviations.filter((d) => d.status !== 'closed').length,
      },
    };
  }

  if (id === 'raw-materials' && method === 'POST') {
    if (!input.name?.trim() || !input.lot?.trim()) throw new Error('Renseignez la matière première et le numéro de lot.');
    const item = {
      id: crypto.randomUUID(),
      code: String(input.code || `MP-${Date.now().toString().slice(-4)}`).toUpperCase(),
      name: String(input.name).trim(),
      supplier: String(input.supplier || 'Fournisseur qualifié').trim(),
      lot: String(input.lot).trim().toUpperCase(),
      coaVerified: Boolean(input.coaVerified),
      status: input.coaVerified ? 'released' : 'quarantine',
      receivedOn: day(0),
    };
    cos.rawMaterials.unshift(item);
    return item;
  }

  if (id === 'raw-materials' && operation && method === 'PATCH') {
    const rm = cos.rawMaterials.find((r) => r.id === operation);
    if (!rm) throw new Error('Matière première introuvable.');
    rm.status = input.status || 'released';
    rm.coaVerified = true;
    return rm;
  }

  if (id === 'batches' && method === 'POST') {
    if (!input.batchNumber?.trim() || !input.productName?.trim()) throw new Error('Renseignez le numéro de lot et le produit cosmétique.');
    const item = {
      id: crypto.randomUUID(),
      batchNumber: String(input.batchNumber).trim().toUpperCase(),
      productName: String(input.productName).trim(),
      dipRef: String(input.dipRef || 'DIP-COS-001').trim().toUpperCase(),
      quantity: Number(input.quantity || 1000),
      microCheck: String(input.microCheck || 'En cours labo'),
      status: 'quarantine',
      releasedBy: null,
      date: day(0),
    };
    cos.batches.unshift(item);
    return item;
  }

  if (id === 'batches' && operation && method === 'PATCH') {
    const batch = cos.batches.find((b) => b.id === operation);
    if (!batch) throw new Error('Lot cosmétique introuvable.');
    batch.status = 'released';
    batch.microCheck = 'Conforme';
    batch.releasedBy = s.members[0].name;
    return batch;
  }

  if (id === 'deviations' && method === 'POST') {
    if (!input.summary?.trim()) throw new Error('Décrivez la déviation BPF ou le cas de cosmétovigilance.');
    const item = {
      id: crypto.randomUUID(),
      reference: `DEV-BPF-${String(cos.deviations.length + 13).padStart(3, '0')}`,
      kind: String(input.kind || 'Déviation BPF'),
      batchNumber: String(input.batchNumber || cos.batches[0]?.batchNumber || '—'),
      summary: String(input.summary).trim(),
      status: 'open',
      date: day(0),
    };
    cos.deviations.unshift(item);
    return item;
  }

  throw new Error('Opération ISO 22716 non reconnue.');
}
