export interface ModuleMeta {
  plainTitle: string;
  isoBadge?: string;
  subtitle: string;
}

export const MODULE_META: Record<string, ModuleMeta> = {
  'Vue d’ensemble': {
    plainTitle: 'Votre journée QHSE',
    isoBadge: 'Pilotage',
    subtitle: 'Vos priorités, échéances et indicateurs clés en un coup d’œil.',
  },
  'Mes actions': {
    plainTitle: 'Plan d’actions unique',
    isoBadge: 'SOC-06',
    subtitle: 'Suivez toutes les actions reliées aux incidents, risques, audits et obligations.',
  },
  'Incidents & NC': {
    plainTitle: 'Signaler & traiter un problème',
    isoBadge: 'NC · ISO 9001 / 45001',
    subtitle: 'Déclarez un événement, analysez la cause et vérifiez que le problème est réglé.',
  },
  Audits: {
    plainTitle: 'Audits & vérifications terrain',
    isoBadge: 'ISO 19011',
    subtitle: 'Programme annuel, checklists par clauses, constats et rapports figés.',
  },
  Documents: {
    plainTitle: 'Procédures & documents maîtrisés',
    isoBadge: 'ISO 7.5',
    subtitle: 'Versions à jour, circuit auteur / vérificateur / approbateur et accusés de lecture.',
  },
  Conformité: {
    plainTitle: 'Lois & obligations applicables',
    isoBadge: 'Veille réglementaire',
    subtitle: 'Vérification des textes de référence et évaluation de conformité par site.',
  },
  Processus: {
    plainTitle: 'Cartographie & processus',
    isoBadge: 'ISO 9001',
    subtitle: 'Processus pilotes, indicateurs de performance, risques et procédures liées.',
  },
  Contexte: {
    plainTitle: 'Enjeux & acteurs clés',
    isoBadge: 'SWOT / PESTEL · Clause 4',
    subtitle: 'Facteurs internes/externes, parties intéressées et revues de direction.',
  },
  'Diagnostic HLS': {
    plainTitle: 'Auto-évaluation ISO',
    isoBadge: 'Diagnostic HLS',
    subtitle: 'Évaluez vos clauses une par une et convertissez chaque écart en action.',
  },
  Satisfaction: {
    plainTitle: 'Écoute clients & équipes',
    isoBadge: 'Clause 9.1.2',
    subtitle: 'Enquêtes de satisfaction et résultats consolidés par site.',
  },
  'Équipements & étalonnages': {
    plainTitle: 'Machines & appareils de mesure',
    isoBadge: 'Métrologie · Clause 7.1.5',
    subtitle: 'Inventaire, maintenances, étalonnages et rappels d’échéance.',
  },
  'Compétences & formations': {
    plainTitle: 'Formations & habilitations',
    isoBadge: 'Clause 7.2',
    subtitle: 'Suivi des habilitations, recyclages et évaluations de formation.',
  },
  Risques: {
    plainTitle: 'Maîtrise des risques',
    isoBadge: 'Matrice 5×5 · ISO 31000',
    subtitle: 'Cotation résiduelle, mesures de maîtrise, revues et actions liées.',
  },
  'Indicateurs SST': {
    plainTitle: 'Indicateurs Sécurité (SST)',
    isoBadge: 'TF / TG · ISO 45001',
    subtitle: 'Heures travaillées, accidents et taux de fréquence / gravité.',
  },
  'Risques SST': {
    plainTitle: 'Risques santé & sécurité',
    isoBadge: 'DUERP · ISO 45001',
    subtitle: 'Évaluation des risques professionnels par poste et unité de travail.',
  },
  'Santé au travail SST': {
    plainTitle: 'Suivi médical & aptitude',
    isoBadge: 'Confidentiel · SST-03',
    subtitle: 'Suivi administratif des visites médicales sans données cliniques exposées.',
  },
  'Entreprises extérieures SST': {
    plainTitle: 'Prestataires sur site',
    isoBadge: 'Plan de prévention · SST-03',
    subtitle: 'Agrément, assurances et documents de prévention des entreprises extérieures.',
  },
  'Équipements de protection SST': {
    plainTitle: 'Équipements de protection (EPI)',
    isoBadge: 'Dotations & contrôles · SST-03',
    subtitle: 'Remises, vérifications périodiques et retours d’EPI.',
  },
  'Fiches de sécurité SST': {
    plainTitle: 'Produits chimiques (FDS)',
    isoBadge: 'FDS · SST-03',
    subtitle: 'Registre des fiches de données de sécurité reliées aux documents publiés.',
  },
  'Participation SST': {
    plainTitle: 'Remontées terrain sécurité',
    isoBadge: 'Clause 5.4',
    subtitle: 'Signalements et suggestions des collaborateurs avec suivi de réponse.',
  },
  'Exercices d’urgence SST': {
    plainTitle: 'Exercices incendie & urgence',
    isoBadge: 'Clause 8.2',
    subtitle: 'Simulations d’évacuation, retours d’expérience et actions d’amélioration.',
  },
  'Visiteurs & entreprises SST': {
    plainTitle: 'Accueil des visiteurs',
    isoBadge: 'Entrées / sorties · SST-03',
    subtitle: 'Registre de présence, briefing sécurité et lien entreprises extérieures.',
  },
  'Permis de travail SST': {
    plainTitle: 'Permis de travaux à risque',
    isoBadge: 'Permis feu / hauteur · SST-03',
    subtitle: 'Autorisation, contrôles préalables et clôture des interventions à risque.',
  },
  Environnement: {
    plainTitle: 'Environnement & permis',
    isoBadge: 'ISO 14001',
    subtitle: 'Autorisations, aspects significatifs, consommations, émissions et déchets.',
  },
  'Sécurité alimentaire': {
    plainTitle: 'Hygiène & maîtrise alimentaire',
    isoBadge: 'HACCP · ISO 22000',
    subtitle: 'Produits, dangers PRP/PRPo/CCP, surveillance, lots et analyses.',
  },
  Anticorruption: {
    plainTitle: 'Éthique & anticorruption',
    isoBadge: 'Confidentiel · ISO 37001',
    subtitle: 'Tiers, diligences, cadeaux, conflits, dons et contrôles périodiques.',
  },
  'Cartographie anticorruption': {
    plainTitle: 'Cartographie anticorruption',
    isoBadge: 'Confidentiel · ISO 37001',
    subtitle: 'Exposition dédiée aux risques de corruption par processus et site.',
  },
  'Revue de direction': {
    plainTitle: 'Revues de direction ISO 9.3',
    isoBadge: 'HLS §9.3',
    subtitle: 'Synthèse consolidée des entrées QHSE, décisions tracées et PV signé PDF.',
  },
  'Agent IA Conformité': {
    plainTitle: 'Veille & Assistant IA sourcé',
    isoBadge: 'Agent IA · §3',
    subtitle: 'Veille réglementaire multi-juridictions avec validation humaine obligatoire et Q&A cité.',
  },
  'RSE (ISO 26000)': {
    plainTitle: 'Responsabilité sociétale (RSE)',
    isoBadge: 'ISO 26000',
    subtitle: 'Auto-évaluation des 7 questions centrales, indicateurs RSE et rapport PDF.',
  },
  'Gouvernance (ISO 37000)': {
    plainTitle: 'Gouvernance & continuité (PCA)',
    isoBadge: 'ISO 37000',
    subtitle: 'Délégations de pouvoirs, comités de gouvernance et plans de continuité d’activité.',
  },
  'Dispositifs médicaux (ISO 13485)': {
    plainTitle: 'Dispositifs médicaux & UDI',
    isoBadge: 'ISO 13485 / 14971',
    subtitle: 'Dossiers techniques, risques produit, traçabilité UDI < 2 h et matériovigilance.',
  },
  'Cosmétiques BPF (ISO 22716)': {
    plainTitle: 'Bonnes Pratiques Cosmétiques',
    isoBadge: 'ISO 22716 · BPF',
    subtitle: 'Matières premières, dossiers de lot & DIP, libération et cosmétovigilance.',
  },
  Paramètres: {
    plainTitle: 'Réglages de votre espace',
    isoBadge: 'Préférences',
    subtitle: 'Profil, organisation, sites autorisés, intégrations API, langue et administration.',
  },
};

export function getModuleMeta(page: string): ModuleMeta {
  return (
    MODULE_META[page] || {
      plainTitle: page,
      subtitle: 'Suivi opérationnel sur votre périmètre autorisé.',
    }
  );
}
