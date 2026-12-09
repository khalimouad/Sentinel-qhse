// Browser-only demo backend for Phase C — ISO 13485 & ISO 14971 Medical Devices (§2.9)

const day = (offset = 0) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

function ensureMedical(s) {
  if (!s.medicalDevices) {
    s.medicalDevices = {
      techFiles: [
        { id: 'md-tf-1', code: 'DT-MD-014', deviceName: 'Kit de perfusion stérile IV-200', deviceClass: 'Classe IIa', udiDi: '(01)03760123450012', version: 'v2.4', status: 'approved', updatedAt: day(-15) },
        { id: 'md-tf-2', code: 'DT-MD-021', deviceName: 'Capteur oxymétrie pédiatrique Ox-P1', deviceClass: 'Classe IIb', udiDi: '(01)03760123450029', version: 'v1.2', status: 'in_review', updatedAt: day(-4) },
      ],
      risks14971: [
        { id: 'md-r-1', deviceCode: 'DT-MD-014', hazard: 'Défaut d’intégrité barrière stérile', harm: 'Infection nosocomiale', severity: 5, probability: 2, residualAcceptable: true, controlMeasure: 'Test d’étanchéité 100 % en ligne + validation stérilisation EtO' },
        { id: 'md-r-2', deviceCode: 'DT-MD-021', hazard: 'Dérive capteur SpO2 sous faible perfusion', harm: 'Retard de prise en charge hypoxie', severity: 4, probability: 2, residualAcceptable: true, controlMeasure: 'Algorithme filtrage artefact + alarme débranchement' },
      ],
      udiLots: [
        { id: 'md-lot-1', udiPi: 'LOT-2026-0418A', deviceName: 'Kit de perfusion stérile IV-200', manufacturedOn: day(-22), expiryOn: day(700), quantity: 12000, clientsCount: 14, traceDrillMinutes: 38, status: 'released' },
        { id: 'md-lot-2', udiPi: 'LOT-2026-0502B', deviceName: 'Capteur oxymétrie pédiatrique Ox-P1', manufacturedOn: day(-6), expiryOn: day(1090), quantity: 850, clientsCount: 4, traceDrillMinutes: 25, status: 'quarantine' },
      ],
      vigilance: [
        { id: 'md-vig-1', reference: 'MAT-2026-003', deviceCode: 'DT-MD-014', reportType: 'PMS / Réclamation mineure', description: 'Étiquette carton secondaire partiellement décollée lors du transport.', authorityNotified: false, status: 'closed', reportedOn: day(-30) },
      ],
    };
  }
  return s.medicalDevices;
}

export function demoMedical(s, { id, method, input }) {
  const md = ensureMedical(s);

  if (!id && method === 'GET') {
    return {
      techFiles: md.techFiles,
      risks14971: md.risks14971,
      udiLots: md.udiLots,
      vigilance: md.vigilance,
      summary: {
        techFiles: md.techFiles.length,
        risksCount: md.risks14971.length,
        lotsReleased: md.udiLots.filter((l) => l.status === 'released').length,
        maxTraceMinutes: Math.max(...md.udiLots.map((l) => l.traceDrillMinutes), 0),
      },
    };
  }

  if (id === 'tech-files' && method === 'POST') {
    if (!input.code?.trim() || !input.deviceName?.trim()) throw new Error('Renseignez le code dossier et le nom du dispositif.');
    const item = {
      id: crypto.randomUUID(),
      code: String(input.code).trim().toUpperCase(),
      deviceName: String(input.deviceName).trim(),
      deviceClass: String(input.deviceClass || 'Classe IIa'),
      udiDi: String(input.udiDi || '(01)03760123459999').trim(),
      version: String(input.version || 'v1.0').trim(),
      status: 'in_review',
      updatedAt: day(0),
    };
    md.techFiles.unshift(item);
    return item;
  }

  if (id === 'risks' && method === 'POST') {
    if (!input.hazard?.trim() || !input.harm?.trim()) throw new Error('Renseignez le danger et le dommage ISO 14971.');
    const item = {
      id: crypto.randomUUID(),
      deviceCode: String(input.deviceCode || md.techFiles[0]?.code || 'DT-MD-001'),
      hazard: String(input.hazard).trim(),
      harm: String(input.harm).trim(),
      severity: Number(input.severity || 4),
      probability: Number(input.probability || 2),
      residualAcceptable: true,
      controlMeasure: String(input.controlMeasure || 'Mesure de maîtrise vérifiée').trim(),
    };
    md.risks14971.unshift(item);
    return item;
  }

  if (id === 'udi-lots' && method === 'POST') {
    if (!input.udiPi?.trim() || !input.deviceName?.trim()) throw new Error('Renseignez le numéro de lot UDI-PI et le dispositif.');
    const item = {
      id: crypto.randomUUID(),
      udiPi: String(input.udiPi).trim().toUpperCase(),
      deviceName: String(input.deviceName).trim(),
      manufacturedOn: day(0),
      expiryOn: input.expiryOn || day(730),
      quantity: Number(input.quantity || 1000),
      clientsCount: Number(input.clientsCount || 1),
      traceDrillMinutes: Number(input.traceDrillMinutes || 30),
      status: 'released',
    };
    md.udiLots.unshift(item);
    return item;
  }

  if (id === 'vigilance' && method === 'POST') {
    if (!input.description?.trim()) throw new Error('Décrivez le signalement de matériovigilance ou PMS.');
    const item = {
      id: crypto.randomUUID(),
      reference: `MAT-${new Date().getUTCFullYear()}-${String(md.vigilance.length + 1).padStart(3, '0')}`,
      deviceCode: String(input.deviceCode || md.techFiles[0]?.code || 'DT-MD-001'),
      reportType: String(input.reportType || 'Matériovigilance'),
      description: String(input.description).trim(),
      authorityNotified: Boolean(input.authorityNotified),
      status: 'open',
      reportedOn: day(0),
    };
    md.vigilance.unshift(item);
    return item;
  }

  throw new Error('Opération ISO 13485 non reconnue.');
}
