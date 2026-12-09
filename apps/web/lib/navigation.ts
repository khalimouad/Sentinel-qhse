export type NavIconKey =
  | 'dashboard'
  | 'actions'
  | 'incidents'
  | 'audits'
  | 'documents'
  | 'compliance'
  | 'processes'
  | 'context'
  | 'hls'
  | 'satisfaction'
  | 'equipment'
  | 'competencies'
  | 'risks'
  | 'safetyMetrics'
  | 'safetyRisks'
  | 'safetyHealth'
  | 'contractors'
  | 'ppe'
  | 'sds'
  | 'participation'
  | 'exercises'
  | 'visitors'
  | 'permits'
  | 'environment'
  | 'foodSafety'
  | 'ethics'
  | 'ethicsMap'
  | 'managementReview'
  | 'aiCompliance'
  | 'rse'
  | 'governance'
  | 'medicalDevices'
  | 'cosmetics'
  | 'settings';

export interface NavItem {
  label: string;
  shortLabel?: string;
  slug: string;
  icon: NavIconKey;
  readerVisible?: boolean;
  restricted?: boolean;
  restrictedNote?: string;
  outOfScopeInDemo?: boolean;
}

export interface NavHub {
  id: string;
  label: string;
  items: NavItem[];
}

export type AvailabilityStatus = {
  kind: 'live' | 'demo' | 'out-of-scope';
  label: string;
};

export const DEFAULT_PAGE = 'Vue d’ensemble';

export const NAV_HUBS: NavHub[] = [
  {
    id: 'today',
    label: 'Aujourd’hui',
    items: [
      {
        label: 'Vue d’ensemble',
        slug: 'vue-d-ensemble',
        icon: 'dashboard',
        readerVisible: true,
      },
      {
        label: 'Mes actions',
        slug: 'mes-actions',
        icon: 'actions',
        readerVisible: true,
      },
    ],
  },
  {
    id: 'quality',
    label: 'Qualité & Amélioration',
    items: [
      {
        label: 'Incidents & NC',
        slug: 'incidents-nc',
        icon: 'incidents',
        readerVisible: true,
      },
      {
        label: 'Audits',
        slug: 'audits',
        icon: 'audits',
      },
      {
        label: 'Documents',
        slug: 'documents',
        icon: 'documents',
        readerVisible: true,
      },
      {
        label: 'Conformité',
        slug: 'conformite',
        icon: 'compliance',
      },
      {
        label: 'Agent IA Conformité',
        shortLabel: 'Agent IA',
        slug: 'agent-ia-conformite',
        icon: 'aiCompliance',
      },
      {
        label: 'Revue de direction',
        shortLabel: 'Revue dir.',
        slug: 'revue-de-direction',
        icon: 'managementReview',
      },
      {
        label: 'Processus',
        slug: 'processus',
        icon: 'processes',
      },
      {
        label: 'Contexte',
        slug: 'contexte',
        icon: 'context',
      },
      {
        label: 'Diagnostic HLS',
        slug: 'diagnostic-hls',
        icon: 'hls',
      },
      {
        label: 'Satisfaction',
        slug: 'satisfaction',
        icon: 'satisfaction',
      },
      {
        label: 'Équipements & étalonnages',
        shortLabel: 'Équipements',
        slug: 'equipements-etalonnages',
        icon: 'equipment',
      },
      {
        label: 'Compétences & formations',
        shortLabel: 'Compétences',
        slug: 'competences-formations',
        icon: 'competencies',
      },
    ],
  },
  {
    id: 'risks',
    label: 'Risques',
    items: [
      {
        label: 'Risques',
        slug: 'risques',
        icon: 'risks',
      },
    ],
  },
  {
    id: 'safety',
    label: 'Santé & Sécurité',
    items: [
      {
        label: 'Indicateurs SST',
        shortLabel: 'Indicateurs',
        slug: 'indicateurs-sst',
        icon: 'safetyMetrics',
      },
      {
        label: 'Risques SST',
        slug: 'risques-sst',
        icon: 'safetyRisks',
      },
      {
        label: 'Santé au travail SST',
        shortLabel: 'Santé au travail',
        slug: 'sante-au-travail-sst',
        icon: 'safetyHealth',
        restricted: true,
        restrictedNote:
          'Registre sensible et confidentiel · accès réservé aux personnes habilitées sur ce site et journalisé.',
      },
      {
        label: 'Entreprises extérieures SST',
        shortLabel: 'Entreprises ext.',
        slug: 'entreprises-exterieures-sst',
        icon: 'contractors',
      },
      {
        label: 'Équipements de protection SST',
        shortLabel: 'EPI',
        slug: 'equipements-protection-sst',
        icon: 'ppe',
      },
      {
        label: 'Fiches de sécurité SST',
        shortLabel: 'FDS',
        slug: 'fiches-securite-sst',
        icon: 'sds',
      },
      {
        label: 'Participation SST',
        shortLabel: 'Participation',
        slug: 'participation-sst',
        icon: 'participation',
      },
      {
        label: 'Exercices d’urgence SST',
        shortLabel: 'Exercices d’urgence',
        slug: 'exercices-urgence-sst',
        icon: 'exercises',
      },
      {
        label: 'Visiteurs & entreprises SST',
        shortLabel: 'Visiteurs',
        slug: 'visiteurs-entreprises-sst',
        icon: 'visitors',
      },
      {
        label: 'Permis de travail SST',
        shortLabel: 'Permis de travail',
        slug: 'permis-travail-sst',
        icon: 'permits',
      },
    ],
  },
  {
    id: 'environment',
    label: 'Environnement & Alimentaire',
    items: [
      {
        label: 'Environnement',
        slug: 'environnement',
        icon: 'environment',
      },
      {
        label: 'Sécurité alimentaire',
        slug: 'securite-alimentaire',
        icon: 'foodSafety',
      },
    ],
  },
  {
    id: 'specialized',
    label: 'RSE & Filières spécialisées',
    items: [
      {
        label: 'RSE (ISO 26000)',
        shortLabel: 'RSE 26000',
        slug: 'rse-iso-26000',
        icon: 'rse',
      },
      {
        label: 'Gouvernance (ISO 37000)',
        shortLabel: 'Gouvernance',
        slug: 'gouvernance-iso-37000',
        icon: 'governance',
      },
      {
        label: 'Dispositifs médicaux (ISO 13485)',
        shortLabel: 'Médical 13485',
        slug: 'dispositifs-medicaux-13485',
        icon: 'medicalDevices',
      },
      {
        label: 'Cosmétiques BPF (ISO 22716)',
        shortLabel: 'Cosmétiques',
        slug: 'cosmetiques-iso-22716',
        icon: 'cosmetics',
      },
    ],
  },
  {
    id: 'ethics',
    label: 'Éthique & Administration',
    items: [
      {
        label: 'Anticorruption',
        slug: 'anticorruption',
        icon: 'ethics',
        restricted: true,
        restrictedNote:
          'Espace confidentiel ISO 37001 · l’accès et les décisions anticorruption sont restreints aux responsables habilités.',
      },
      {
        label: 'Cartographie anticorruption',
        shortLabel: 'Cartographie',
        slug: 'cartographie-anticorruption',
        icon: 'ethicsMap',
        restricted: true,
        restrictedNote:
          'Cartographie sensible ISO 37001 · réservée aux responsables habilités sur le périmètre sélectionné.',
      },
      {
        label: 'Paramètres',
        slug: 'parametres',
        icon: 'settings',
        readerVisible: true,
      },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_HUBS.flatMap((hub) => hub.items);

export function getVisibleHubs(canWrite: boolean): NavHub[] {
  if (canWrite) return NAV_HUBS;
  return NAV_HUBS.map((hub) => ({
    ...hub,
    items: hub.items.filter((item) => item.readerVisible),
  })).filter((hub) => hub.items.length > 0);
}

export function findNavItem(page: string): NavItem | undefined {
  return ALL_NAV_ITEMS.find((item) => item.label === page);
}

export function findHubForPage(page: string, hubs: NavHub[] = NAV_HUBS): NavHub | undefined {
  return hubs.find((hub) => hub.items.some((item) => item.label === page));
}

export function pageToHash(page: string): string {
  const item = findNavItem(page);
  return `#${item ? item.slug : 'vue-d-ensemble'}`;
}

export function hashToPage(hash: string): string | null {
  const cleaned = hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (!cleaned) return null;
  const item = ALL_NAV_ITEMS.find((entry) => entry.slug === cleaned);
  return item ? item.label : null;
}

export function getRestrictedNote(page: string): string | null {
  const item = findNavItem(page);
  if (!item?.restricted) return null;
  return (
    item.restrictedNote ||
    'Accès restreint et confidentiel · réservé aux responsables habilités.'
  );
}

export function getPageAvailability(page: string, demoMode: boolean): AvailabilityStatus {
  if (!demoMode) {
    return { kind: 'live', label: 'Espace connecté' };
  }
  const item = findNavItem(page);
  if (item?.outOfScopeInDemo) {
    return { kind: 'out-of-scope', label: 'Hors périmètre démo' };
  }
  return { kind: 'demo', label: 'Mode démo' };
}
