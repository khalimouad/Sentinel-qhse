# Référence de conception et inventaire UI Sentinel

## Captures approuvées

- Référence desktop : `.codex-attachments/420b646a-e34e-431b-8fcb-217359fb42d1/29f5503e-f51a-4e20-a02b-ace03480a4f4/66212.png`, JPEG 1280 × 720.
- Composition desktop/mobile : `.codex-attachments/420b646a-e34e-431b-8fcb-217359fb42d1/de528624-8727-4dd5-b5c8-ec3f2bc8fc95/66211.png`, JPEG 1280 × 853.

La référence montre une barre latérale marine d’environ 212 px (desktop 1280 px), une barre supérieure blanche de 58 px, un canvas gris bleuté, un espacement de 12–16 px entre cartes, des coins de 10–12 px, une navigation sélectionnée émeraude, des titres sans empattement denses et des cartes KPI en grille de quatre colonnes. Sur téléphone, l’interface passe à un tiroir de navigation, des KPI en deux colonnes et une barre de navigation fixe en bas avec une action centrale.

Les couleurs de cette description sont des mesures visuelles approximatives de la capture, pas un échantillonnage numérique des pixels : marine `#0d1b2e`, canvas `#f5f7fa`, surface `#ffffff`, texte `#172337`, bordure `#e3e8ef`, vert `#078653`. La feuille globale implémente ces tokens et les règles responsive en conservant les classes métier existantes. Les largeurs et densités au-delà des captures sont ajustées par CSS aux points 1200, 980, 700 et 390 px.

## Décisions de fidélité fonctionnelle

La capture est un exemple d’interface, pas une source de données. Sentinel expose déjà une synthèse métier différente. Le contrat `OverviewSummary` (`packages/contracts/src/index.ts`) contient actions, tâches personnelles, risques, obligations, documents, signalements, audits autorisés, notifications, nombre de sites et dates UTC. Il n’expose ni historique de tendances, ni taux global de conformité, ni matrice de risques agrégée, ni séries mensuelles. L’aperçu ne crée donc pas les graphiques de tendance, pourcentages ou données d’incidents de la maquette. Ses cartes utilisent les valeurs présentes; `null` reste un état réservé, et non zéro.

## Inventaire écran → composant → source et droits

Les mutations passent par les fonctions `api` existantes du proxy Next vers NestJS; aucune URL, méthode, payload, migration ou règle d’autorisation n’est modifiée par la refonte. Les composants métier conservent leurs formulaires, filtres, pagination, exports, pièces, historique, contrôles de concurrence et états d’erreur.

| Écran / groupe de navigation | Interface existante | Source et actions préservées | Garde UI visible |
|---|---|---|---|
| Vue d’ensemble / Accueil | `Dashboard.jsx`, `OverviewPage.tsx` | `overview` tenant/site, actualisation, priorités, clôture versionnée d’action, discussion, liens profonds | Données d’un site et d’un tenant; métriques nulles restent réservées |
| Mes actions | `ActionsPage.tsx` | Liste, filtres, recherche, pagination, export CSV, clôture/réouverture, discussion, efficacité et origine | Actions visibles sur sites autorisés; écriture selon rôle |
| Processus | `ProcessesPage.tsx`, `ProcessIndicators.tsx`, `ProcessIndicatorAlerts.tsx`, `ProcessMap.tsx` | Registre paginé, statut, formulaire processus, indicateurs, liens risques/documents | `context.canWrite`; lecture directe renvoyée à l’état restreint |
| Conformité | `ObligationsPage.tsx` | Vérification de source distincte de l’évaluation, échéances, historique, actions liées, recherche, filtres, CSV | `context.canWrite`; responsabilités de site inchangées |
| Risques / risques SST / cartographie anticorruption | `RisksPage.tsx` | Score métier, filtres, archivage/acceptation/traitement, revues, actions liées, CSV et deep links | `context.canWrite`; catégories initiales conservées |
| Audits | `AuditsPage.tsx`, `AuditProgrammePanel.tsx`, `AuditTemplatesPanel.tsx`, `AuditTeamPanel.tsx`, `AuditorQualificationsPanel.tsx`, `AuditReport.tsx`, `AuditReportDistribution.tsx` | Planification, programme, équipes, qualification, checklist, preuves, constats, rapport et navigation vers signalement | Règles de site/rôle de l’API maintenues |
| Documents | `DocumentsPage.tsx`, `DocumentDistribution.tsx`, `AttachmentsPanel.tsx` | Versions, soumission, revue, publication, accusés, diffusion, historique, envoi/téléchargement privés | Vérificateur, auteur et membres selon règles existantes |
| Incidents & NC | `ReportsPage.tsx`, `ActionEffectiveness.tsx`, `ActionDiscussion.tsx`, `AttachmentsPanel.tsx` | Déclaration, analyse, correction, causes, actions, efficacité indépendante, clôture, pièces et historique | Contrôles serveur préservés; contenu sensible reste borné par la portée API |
| Anticorruption | `EthicsPage.tsx`, `EthicsSummaryPanel.tsx`, `EthicsThresholds.tsx`, `PartyRelations.tsx`, `ThirdPartyDueDiligence.tsx`, `ThirdPartyActions.tsx`, `ControlTests.tsx`, `SupplierEvaluations.tsx` | Tiers, évaluations, cadeaux, conflits, dons, diligences, contrôles, décisions, relations et exports | Lecteurs exclus des vues d’écriture; portée tenant/site conservée |
| Contexte / diagnostic HLS | `ContextAnalysisPage.tsx`, `ContextFactorsPanel.tsx`, `ContextReviewsPanel.tsx`, `HlsDiagnosticsPage.tsx` | Revue, facteurs, clauses, décisions, historique, suggestions d’actions et deep links | Accès réservé au périmètre autorisé |
| Modules SST | `SafetyHealthPage.tsx`, `SafetyContractorsPage.tsx`, `SafetyParticipationPage.tsx`, `SafetyExercisesPage.tsx`, `SafetyPpePage.tsx`, `SafetySdsPage.tsx`, `SafetyVisitorsPage.tsx`, `SafetyWorkPermitsPage.tsx`, `SafetyMetricsPage.tsx` | Dossiers SST, participants, entreprises, exercices, EPI, FDS, visiteurs, permis et indicateurs | Permissions et filtrage de site existants |
| Modules qualité, environnement et compétences | `FoodSafetyProductsPage.tsx` avec panneaux lots/dangers/assurance, `EnvironmentalPermitsPage.tsx`, `EnvironmentalAspectsPage.tsx`, `EnvironmentalMonitoringPage.tsx`, `CompetenciesPage.tsx`, `EquipmentPage.tsx`, `SatisfactionPage.tsx` | Flux HACCP, permis/aspects/suivi environnemental, compétences, équipements et satisfaction | Site et rôle déterminés par le contexte et l’API |
| Notifications et discussions | `NotificationCenter.tsx`, `ActionDiscussion.tsx` | Compteur, notifications, liens vers dossiers, mentions, pièces et accusés | Visibilité filtrée par l’API; actions selon les droits |
| Administration plateforme | `PlatformAdmin.tsx`, `PlatformCompanyLists.tsx`, `PlatformInvitations.tsx`, `app/admin/page.tsx` | Organisations, membres, invitations, listes et administration existante | Espace séparé; vérification d’administration inchangée |
| Authentification / démo | `PasswordLogin.tsx`, `Recovery.tsx`, `ResetPassword.tsx`, routes `app/auth/*`, `DemoBanner.tsx`, `app/demo/*` | OIDC, session, MFA, récupération, réinitialisation, logout et mode démo séparé | Cookies et contrôles serveur inchangés; démo toujours signalée |

## Contrôles transversaux

- La navigation mobile propose Accueil, Actions, nouvelle action, Documents et Menu. L’action centrale ouvre le formulaire d’action existant et est désactivée si `context.canWrite` est faux. Le tiroir conserve tous les écrans existants, y compris ceux moins fréquents; Échap le ferme, le focus y est contenu puis restauré.
- Les formulaires partagés gardent le HTML sémantique et l’association libellé/champ existante; les champs reçoivent une cible tactile, une bordure cohérente et un focus visible. Les panneaux et tableaux utilisent une surface, une bordure et une hiérarchie cohérentes. Les tableaux larges défilent dans leur panneau, pas sur la page.
- Le bas de page mobile tient compte de `safe-area-inset-bottom`; les feuilles et dialogues restent défilables à hauteur de fenêtre et les notifications sont limitées à la hauteur visible.
- Les classes métier historiques n’ont pas été supprimées. La couche responsive s’ajoute à la feuille globale après inventaire des composants pour éviter de détacher un contrôle de sa logique.

## Écarts visibles connus par rapport à l’image

- L’aperçu traduit les libellés en français conformément au produit et ne copie pas le contenu fictif anglais de la maquette.
- La recherche globale illustrée n’a pas de handler transversal dans l’application; aucun champ de recherche factice n’est ajouté. Chaque registre conserve sa recherche réelle.
- Le site est actuellement sélectionné depuis la barre supérieure, tandis que la capture le place en bas du panneau latéral. Le contrôle existant est conservé à son emplacement fonctionnel pour éviter de dupliquer la sélection tenant/site.
- Les courbes, pourcentages de variation, matrice et lignes d’incident illustrés ne sont pas rendus sans données ou contrat de série historique.
- Captures de vérification Playwright : `artifacts/ui-redesign/desktop-1280x720.png` et `artifacts/ui-redesign/mobile-390x844.png`. Elles confirment la hiérarchie, les couleurs, la densité des cartes, le menu mobile et la barre basse aux dimensions des références. La comparaison pixel-à-pixel n’est pas pertinente pour les valeurs et modules différents du produit réel; aucune fidélité pixel parfaite n’est revendiquée.
- Écart de densité connu : les panneaux de synthèse métiers ont davantage de texte explicatif que les graphiques de la maquette, et leur hauteur varie avec les données et l’état vide réel. Les captures conservent ces états métier et ne les remplacent pas par des graphiques fictifs.
