'use client';

import { useCallback, useEffect, useState } from 'react';

export type RelationType = 'many2one' | 'many2many' | 'one2many';

export type FieldOptionColor = 'emerald' | 'blue' | 'amber' | 'red' | 'purple' | 'slate';

export interface FieldOption {
  id: string;
  code: string;
  label: string;
  color?: FieldOptionColor;
  description?: string;
  active: boolean;
  system?: boolean;
}

export interface ModuleFieldDef {
  key: string;
  moduleId: string;
  moduleLabel: string;
  label: string;
  description: string;
  relationType: RelationType;
  apiLockedCodes?: boolean;
  options: FieldOption[];
}

export const MODULE_CATALOGS: { id: string; label: string; standard: string }[] = [
  { id: 'food-safety', label: 'Sécurité alimentaire', standard: 'ISO 22000' },
  { id: 'safety', label: 'Santé & Sécurité (SST)', standard: 'ISO 45001' },
  { id: 'equipment', label: 'Équipements & Compétences', standard: 'SOC-10 / 12' },
  { id: 'quality', label: 'Incidents, Risques & Audits', standard: 'ISO 9001' },
  { id: 'environment', label: 'Environnement', standard: 'ISO 14001' },
];

export const DEFAULT_MODULE_FIELDS: ModuleFieldDef[] = [
  // --- SÉCURITÉ ALIMENTAIRE ---
  {
    key: 'allergens',
    moduleId: 'food-safety',
    moduleLabel: 'Sécurité alimentaire',
    label: 'Allergènes déclarés',
    description: 'Sélection multiple d’allergènes majeurs et traces sur les fiches produits.',
    relationType: 'many2many',
    options: [
      { id: 'al-milk', code: 'Lait', label: 'Lait & produits laitiers', color: 'amber', active: true },
      { id: 'al-soy', code: 'Soja', label: 'Soja', color: 'amber', active: true },
      { id: 'al-gluten', code: 'Gluten', label: 'Céréales contenant du gluten', color: 'red', active: true },
      { id: 'al-peanut', code: 'Arachides', label: 'Arachides', color: 'red', active: true },
      { id: 'al-nuts', code: 'Fruits à coque', label: 'Fruits à coque', color: 'red', active: true },
      { id: 'al-egg', code: 'Œufs', label: 'Œufs', color: 'amber', active: true },
      { id: 'al-fish', code: 'Poissons', label: 'Poissons & crustacés', color: 'blue', active: true },
      { id: 'al-sulfite', code: 'Sulfites', label: 'Anhydride sulfureux & sulfites', color: 'purple', active: true },
      { id: 'al-sesame', code: 'Sésame', label: 'Graines de sésame', color: 'amber', active: true },
    ],
  },
  {
    key: 'default_process_steps',
    moduleId: 'food-safety',
    moduleLabel: 'Sécurité alimentaire',
    label: 'Modèles d’étapes de fabrication (Diagramme HACCP)',
    description: 'Lignes préremplies proposées lors de la création d’une nouvelle fiche produit.',
    relationType: 'one2many',
    options: [
      { id: 'ps-1', code: 'step_1', label: 'Réception des matières premières', color: 'blue', active: true },
      { id: 'ps-2', code: 'step_2', label: 'Stockage contrôlé', color: 'blue', active: true },
      { id: 'ps-3', code: 'step_3', label: 'Tamisage / Préparation', color: 'emerald', active: true },
      { id: 'ps-4', code: 'step_4', label: 'Traitement thermique ou Détection métallique (CCP)', color: 'red', active: true },
      { id: 'ps-5', code: 'step_5', label: 'Conditionnement & étiquetage', color: 'emerald', active: true },
      { id: 'ps-6', code: 'step_6', label: 'Expédition & traçabilité lot', color: 'purple', active: true },
    ],
  },
  {
    key: 'prp_types',
    moduleId: 'food-safety',
    moduleLabel: 'Sécurité alimentaire',
    label: 'Types de programmes prérequis (PRP)',
    description: 'Catégories ISO 22000 (codes API verrouillés, libellés et couleurs personnalisables).',
    relationType: 'many2one',
    apiLockedCodes: true,
    options: [
      { id: 'prp-clean', code: 'cleaning', label: 'Nettoyage-désinfection', color: 'emerald', active: true, system: true },
      { id: 'prp-pest', code: 'pest_control', label: 'Lutte contre les nuisibles', color: 'amber', active: true, system: true },
      { id: 'prp-hyg', code: 'personnel_hygiene', label: 'Hygiène du personnel', color: 'blue', active: true, system: true },
      { id: 'prp-all', code: 'allergen_management', label: 'Gestion des allergènes', color: 'red', active: true, system: true },
      { id: 'prp-def', code: 'food_defense', label: 'Food defense', color: 'purple', active: true, system: true },
      { id: 'prp-frd', code: 'food_fraud', label: 'Food fraud', color: 'purple', active: true, system: true },
      { id: 'prp-oth', code: 'other', label: 'Autre programme', color: 'slate', active: true, system: true },
    ],
  },
  {
    key: 'haccp_roles',
    moduleId: 'food-safety',
    moduleLabel: 'Sécurité alimentaire',
    label: 'Rôles de l’équipe HACCP',
    description: 'Fonctions attribuées aux membres de l’équipe de sécurité des denrées alimentaires.',
    relationType: 'many2one',
    apiLockedCodes: true,
    options: [
      { id: 'hr-lead', code: 'team_lead', label: 'Responsable de l’équipe HACCP', color: 'emerald', active: true, system: true },
      { id: 'hr-mem', code: 'team_member', label: 'Membre de l’équipe', color: 'blue', active: true, system: true },
      { id: 'hr-exp', code: 'technical_expert', label: 'Expert technique / Qualité', color: 'purple', active: true, system: true },
      { id: 'hr-alt', code: 'alternate', label: 'Suppléant', color: 'slate', active: true, system: true },
    ],
  },

  // --- SANTÉ & SÉCURITÉ (SST) ---
  {
    key: 'ppe_types',
    moduleId: 'safety',
    moduleLabel: 'Santé & Sécurité (SST)',
    label: 'Types d’équipements de protection (EPI)',
    description: 'Catalogue prédéfini des EPI attribuables aux salariés sur site.',
    relationType: 'many2one',
    options: [
      { id: 'ppe-helmet', code: 'Casque de sécurité', label: 'Casque de sécurité EN 397', color: 'blue', active: true },
      { id: 'ppe-gloves', code: 'Gants de protection', label: 'Gants anti-coupure / chimiques', color: 'amber', active: true },
      { id: 'ppe-glasses', code: 'Lunettes de protection', label: 'Lunettes / visière de sécurité', color: 'blue', active: true },
      { id: 'ppe-shoes', code: 'Chaussures S3', label: 'Chaussures de sécurité S3', color: 'emerald', active: true },
      { id: 'ppe-harness', code: 'Harnais antichute', label: 'Harnais antichute (travail hauteur)', color: 'red', active: true },
      { id: 'ppe-ear', code: 'Protection auditive', label: 'Bouchons / casque antibruit', color: 'purple', active: true },
      { id: 'ppe-vest', code: 'Gilet haute visibilité', label: 'Gilet haute visibilité', color: 'amber', active: true },
    ],
  },
  {
    key: 'work_permit_types',
    moduleId: 'safety',
    moduleLabel: 'Santé & Sécurité (SST)',
    label: 'Types de permis de travail SST',
    description: 'Permis spéciaux proposés lors de la préparation d’interventions à risques.',
    relationType: 'many2one',
    options: [
      { id: 'wp-hot', code: 'Point chaud', label: 'Permis de feu / Point chaud', color: 'red', active: true },
      { id: 'wp-height', code: 'Travail en hauteur', label: 'Travail en hauteur (> 2 m)', color: 'amber', active: true },
      { id: 'wp-conf', code: 'Espace confiné', label: 'Intervention en espace confiné', color: 'red', active: true },
      { id: 'wp-elec', code: 'Consignation électrique', label: 'Consignation électrique / LOTO', color: 'purple', active: true },
      { id: 'wp-lift', code: 'Levage', label: 'Opération de levage / manutention lourde', color: 'blue', active: true },
    ],
  },
  {
    key: 'work_units',
    moduleId: 'safety',
    moduleLabel: 'Santé & Sécurité (SST)',
    label: 'Unités de travail SST (DUERP)',
    description: 'Zones et unités de travail prédéfinies pour les risques SST et incidents.',
    relationType: 'many2one',
    options: [
      { id: 'wu-prod', code: 'Atelier production', label: 'Atelier production', color: 'blue', active: true },
      { id: 'wu-wh', code: 'Entrepôt logistique', label: 'Entrepôt & expéditions', color: 'amber', active: true },
      { id: 'wu-lab', code: 'Laboratoire contrôle', label: 'Laboratoire contrôle qualité', color: 'purple', active: true },
      { id: 'wu-maint', code: 'Maintenance', label: 'Atelier maintenance & utilités', color: 'red', active: true },
      { id: 'wu-admin', code: 'Bureaux', label: 'Bureaux administratifs', color: 'slate', active: true },
    ],
  },

  // --- ÉQUIPEMENTS & COMPÉTENCES ---
  {
    key: 'equipment_categories',
    moduleId: 'equipment',
    moduleLabel: 'Équipements & Compétences',
    label: 'Catégories d’équipements & instruments',
    description: 'Familles d’actifs soumis à étalonnage, vérification ou maintenance.',
    relationType: 'many2one',
    options: [
      { id: 'eq-scale', code: 'Balance', label: 'Balance & pont-bascule', color: 'blue', active: true },
      { id: 'eq-temp', code: 'Sonde température', label: 'Thermomètre & sonde étalonnée', color: 'emerald', active: true },
      { id: 'eq-metal', code: 'Détecteur métaux', label: 'Détecteur de métaux (CCP)', color: 'red', active: true },
      { id: 'eq-fire', code: 'Extincteur', label: 'Extincteur & RIA incendie', color: 'amber', active: true },
      { id: 'eq-pres', code: 'Manomètre', label: 'Manomètre & soupape pression', color: 'purple', active: true },
    ],
  },
  {
    key: 'competency_domains',
    moduleId: 'equipment',
    moduleLabel: 'Équipements & Compétences',
    label: 'Domaines de compétences & habilitations',
    description: 'Thématiques multiples pour les formations, évaluations et autorisations.',
    relationType: 'many2many',
    options: [
      { id: 'cd-haccp', code: 'HACCP', label: 'Hygiène & HACCP ISO 22000', color: 'emerald', active: true },
      { id: 'cd-sst', code: 'SST', label: 'Sauveteur Secouriste du Travail', color: 'red', active: true },
      { id: 'cd-fire', code: 'Incendie', label: 'Équipier première intervention incendie', color: 'amber', active: true },
      { id: 'cd-elec', code: 'Électrique', label: 'Habilitation électrique B1V/BR', color: 'purple', active: true },
      { id: 'cd-audit', code: 'Audit interne', label: 'Auditeur interne ISO 19011', color: 'blue', active: true },
      { id: 'cd-med', code: 'Médecine du travail', label: 'Médecine du travail (professionnel)', color: 'emerald', active: true },
    ],
  },

  // --- INCIDENTS, RISQUES & AUDITS ---
  {
    key: 'iso_standards',
    moduleId: 'quality',
    moduleLabel: 'Incidents, Risques & Audits',
    label: 'Référentiels & normes applicables',
    description: 'Normes sélectionnables sur les audits, diagnostics HLS et revues.',
    relationType: 'many2many',
    options: [
      { id: 'std-9001', code: 'ISO 9001:2015', label: 'ISO 9001:2015 · Qualité', color: 'blue', active: true },
      { id: 'std-45001', code: 'ISO 45001:2018', label: 'ISO 45001:2018 · SST', color: 'amber', active: true },
      { id: 'std-14001', code: 'ISO 14001:2015', label: 'ISO 14001:2015 · Environnement', color: 'emerald', active: true },
      { id: 'std-22000', code: 'ISO 22000:2018', label: 'ISO 22000:2018 · Alimentaire', color: 'purple', active: true },
      { id: 'std-37001', code: 'ISO 37001:2016', label: 'ISO 37001:2016 · Anticorruption', color: 'red', active: true },
    ],
  },
  {
    key: 'currencies',
    moduleId: 'quality',
    moduleLabel: 'Incidents, Risques & Audits',
    label: 'Devises de suivi des coûts',
    description: 'Devises disponibles pour chiffrer les coûts de non-qualité et incidents.',
    relationType: 'many2one',
    options: [
      { id: 'cur-xof', code: 'XOF', label: 'XOF — Franc CFA (UEMOA)', color: 'emerald', active: true },
      { id: 'cur-xaf', code: 'XAF', label: 'XAF — Franc CFA (CEMAC)', color: 'emerald', active: true },
      { id: 'cur-mad', code: 'MAD', label: 'MAD — Dirham marocain', color: 'blue', active: true },
      { id: 'cur-eur', code: 'EUR', label: 'EUR — Euro', color: 'blue', active: true },
      { id: 'cur-usd', code: 'USD', label: 'USD — Dollar US', color: 'purple', active: true },
      { id: 'cur-gbp', code: 'GBP', label: 'GBP — Livre sterling', color: 'slate', active: true },
    ],
  },

  // --- ENVIRONNEMENT ---
  {
    key: 'env_aspect_families',
    moduleId: 'environment',
    moduleLabel: 'Environnement',
    label: 'Familles d’aspects environnementaux',
    description: 'Catégories prédéfinies pour l’analyse environnementale ISO 14001.',
    relationType: 'many2one',
    options: [
      { id: 'env-energy', code: 'Énergie', label: 'Consommation électrique & carburant', color: 'amber', active: true },
      { id: 'env-water', code: 'Eau & effluents', label: 'Prélèvements d’eau & rejets liquides', color: 'blue', active: true },
      { id: 'env-waste', code: 'Déchets', label: 'Déchets industriels & dangereux', color: 'red', active: true },
      { id: 'env-air', code: 'Émissions air', label: 'Poussières, COV & gaz à effet de serre', color: 'purple', active: true },
      { id: 'env-soil', code: 'Sols & biodiversité', label: 'Stockage produits chimiques & sols', color: 'emerald', active: true },
    ],
  },
];

const STORAGE_PREFIX = 'sentinelle-module-fields-v1';
const EVENT_NAME = 'sentinelle:module-fields-changed';

function storageKey(tenantId: string) {
  return `${STORAGE_PREFIX}:${tenantId || 'default'}`;
}

export function loadModuleFields(tenantId: string): ModuleFieldDef[] {
  if (typeof window === 'undefined') return structuredClone(DEFAULT_MODULE_FIELDS);
  try {
    const raw = localStorage.getItem(storageKey(tenantId));
    if (!raw) return structuredClone(DEFAULT_MODULE_FIELDS);
    const saved = JSON.parse(raw) as Record<string, FieldOption[]>;
    return DEFAULT_MODULE_FIELDS.map((def) => ({
      ...def,
      options: Array.isArray(saved[def.key]) ? saved[def.key] : structuredClone(def.options),
    }));
  } catch {
    return structuredClone(DEFAULT_MODULE_FIELDS);
  }
}

export function saveModuleFieldOptions(
  tenantId: string,
  fieldKey: string,
  options: FieldOption[],
): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(storageKey(tenantId));
    const saved: Record<string, FieldOption[]> = raw ? JSON.parse(raw) : {};
    saved[fieldKey] = options;
    localStorage.setItem(storageKey(tenantId), JSON.stringify(saved));
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { tenantId, fieldKey } }));
  } catch {
    // ignore storage quota errors
  }
}

export function resetModuleFieldOptions(tenantId: string, fieldKey?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (!fieldKey) {
      localStorage.removeItem(storageKey(tenantId));
    } else {
      const raw = localStorage.getItem(storageKey(tenantId));
      const saved: Record<string, FieldOption[]> = raw ? JSON.parse(raw) : {};
      delete saved[fieldKey];
      localStorage.setItem(storageKey(tenantId), JSON.stringify(saved));
    }
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { tenantId, fieldKey } }));
  } catch {
    // ignore
  }
}

export function useModuleFields(tenantId: string) {
  const [fields, setFields] = useState<ModuleFieldDef[]>(() => loadModuleFields(tenantId));

  useEffect(() => {
    setFields(loadModuleFields(tenantId));
    const onChange = () => setFields(loadModuleFields(tenantId));
    window.addEventListener(EVENT_NAME, onChange);
    return () => window.removeEventListener(EVENT_NAME, onChange);
  }, [tenantId]);

  const updateFieldOptions = useCallback(
    (fieldKey: string, nextOptions: FieldOption[]) => {
      saveModuleFieldOptions(tenantId, fieldKey, nextOptions);
      setFields(loadModuleFields(tenantId));
    },
    [tenantId],
  );

  const resetField = useCallback(
    (fieldKey?: string) => {
      resetModuleFieldOptions(tenantId, fieldKey);
      setFields(loadModuleFields(tenantId));
    },
    [tenantId],
  );

  const getField = useCallback(
    (fieldKey: string): ModuleFieldDef | undefined => fields.find((f) => f.key === fieldKey),
    [fields],
  );

  const addOptionToField = useCallback(
    (fieldKey: string, label: string, color: FieldOptionColor = 'emerald') => {
      const clean = label.trim();
      if (!clean) return null;
      const current = loadModuleFields(tenantId).find((f) => f.key === fieldKey);
      if (!current) return null;
      const existing = current.options.find(
        (o) => o.label.toLowerCase() === clean.toLowerCase() || o.code.toLowerCase() === clean.toLowerCase(),
      );
      if (existing) {
        if (!existing.active) {
          updateFieldOptions(
            fieldKey,
            current.options.map((o) => (o.id === existing.id ? { ...o, active: true } : o)),
          );
        }
        return existing;
      }
      const created: FieldOption = {
        id: `${fieldKey}-${Date.now()}`,
        code: clean,
        label: clean,
        color,
        active: true,
      };
      updateFieldOptions(fieldKey, [...current.options, created]);
      return created;
    },
    [tenantId, updateFieldOptions],
  );

  return { fields, getField, updateFieldOptions, addOptionToField, resetField };
}
