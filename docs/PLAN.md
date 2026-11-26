# Revue du plan — mise à jour du 29 octobre 2026

## Décisions confirmées

- SaaS développé sur mesure, commercialisable en Afrique et en Europe dès la V1.
- Next.js/React/TypeScript, API NestJS REST/OpenAPI, PostgreSQL et monolithe modulaire.
- Livraison progressive du socle, puis conformité/anticorruption et modules sectoriels.
- Toute décision réglementaire assistée par IA nécessite une validation humaine nommée et des références vérifiables.
- Pays précis, hébergeur, résidence, transferts autorisés, référentiels prioritaires et budget ne sont pas encore fixés. Aucun hébergement de production n’est provisionné.

## Écart constaté avant cette étape

Le dépôt contenait une interface Vite/React avec données d’illustration et actions dans `localStorage`. Il ne contenait ni API, ni base, ni identité vérifiée, ni isolation tenant. Le travail suivant doit donc commencer par les fondations SaaS avant d’étendre les écrans métier.

## Étape actuelle : fondations et premier parcours serveur

Code ajouté, en attente de compilation et de recette avec PostgreSQL :

- Monorepo npm : application Next.js, API NestJS TypeScript et contrats partagés.
- Organisations et juridictions configurables, annuaire d’identités, adhésions, rôles et périmètres de sites.
- Jetons d’accès OIDC vérifiés par l’API, code d’autorisation + PKCE côté web, cookies chiffrés HttpOnly, vérification d’origine sur mutations.
- Liste et création d’actions, clôture/réouverture, échéances, assignees, filtrage, export JSON des données chargées et consultation de l’historique.
- Transactions avec identité et tenant locaux à la connexion; RLS tenant/site; rôle SQL sans accès direct à l’annuaire; historique inséré par déclencheur dans la transaction métier.
- Détection des modifications concurrentes par version : un client obsolète reçoit HTTP 409.
- Configuration de développement locale explicite, migrations contrôlées par empreinte et fixtures pour deux organisations.

Vérification effectuée : trois tests de configuration et contrôles de syntaxe des fichiers compatibles avec Node. Restent à exécuter : installation/verrouillage des dépendances, compilation TypeScript/Next, migrations, tests PostgreSQL/HTTP et recette navigateur/SSO avec le fournisseur choisi.

## Suite du plan, dans l’ordre

### Incrément documentaire ajouté le 25 octobre

Le code du premier module documentaire complète maintenant le socle : documents texte par tenant/site, code unique, brouillons et versions, vérificateur et approbateur nommés et distincts de l’auteur, soumission avec contenu figé, validation en deux étapes, publication, retour motivé, archivage de la précédente publication et accusé de lecture idempotent. Les versions comportent une empreinte SHA-256, les dates de vérification/approbation et un historique attribué.

Le parcours Documents est relié à l’API. Les brouillons sont réservés aux participants; les publications et archives sont visibles aux utilisateurs autorisés du site. La migration `002_documents.sql` ajoute les tables, politiques et déclencheurs; relancer `db:migrate` puis `db:seed` pour disposer des trois responsables nécessaires dans les fixtures locales.

Six tests métier documentaires passent, en plus des trois tests de configuration. Les tests PostgreSQL ajoutés pour confidentialité des brouillons, immutabilité, accusés de lecture et remplacement d’une publication restent à exécuter. Les fichiers binaires, diffusion nominative avec relances, signatures via prestataire et retrait/archivage sans remplacement restent à compléter. L’approbation nominative actuelle n’est pas une intégration de signature électronique qualifiée.

### Incrément incidents et non-conformités

Le code ajoute les déclarations d’incident, presque-accident, non-conformité et réclamation; l’analyse des causes avec jusqu’à cinq pourquoi; la correction immédiate; le coût de non-qualité en devise; l’attribution d’un responsable et d’un vérificateur distincts; les actions correctives du plan unique et la décision motivée d’efficacité. La clôture exige des actions terminées et une validation du vérificateur désigné. Une action rouverte fait revenir automatiquement le signalement au plan d’actions et invalide son résultat d’efficacité, dans la même transaction.

La migration `003_reports.sql` ajoute tables, contraintes, politiques, historique et synchronisation des actions. Les membres « reader » peuvent déclarer sur leurs sites et consulter leurs propres signalements. Les managers/admins traitent ceux de leurs sites. Les actions et journaux liés suivent aussi la visibilité du signalement afin de ne pas révéler les déclarations d’autres personnes par le plan commun.

Six nouveaux tests locaux passent (15 au total). Les tests PostgreSQL couvrent usurpation de déclarant, sites, confidentialité, indépendance de la vérification et réouverture automatique; un test HTTP déroule le cycle complet. Ces tests d’intégration et le build restent à exécuter. Les photos/fichiers, notifications, diagramme Ishikawa, indicateurs SST et signalements anonymes/confidentiels ne sont pas ajoutés par cet incrément.

### Incrément pièces jointes privées

Le code ajoute stockage compatible S3, uploads temporaires par politique signée, vérification serveur des octets/taille/type/SHA-256 et copie finale distincte. Les téléchargements sont autorisés depuis le parent et signés pour 60 secondes. Les écrans Documents et Incidents permettent l’ajout de fichiers/photos, la finalisation/reprise d’un envoi, son annulation et le téléchargement. Limites initiales : 10 Mo et 20 fichiers actifs par parent.

La migration `004_attachments.sql` hérite des droits tenant/site/parent, protège l’historique et actualise les révisions et manifestes des parents. Les fichiers d’une version soumise sont figés. Les fichiers d’un signalement sont figés pendant sa vérification/clôture; un lecteur peut joindre à sa propre déclaration sans gagner le droit d’analyse. Un upload incomplet bloque soumission documentaire, démarrage d’analyse ou vérification d’efficacité jusqu’à finalisation/annulation.

Le profil Docker `storage` et `storage:init` configurent un MinIO local privé; la CI comprend désormais ses tests d’intégration. Dix tests d’intégrité/métadonnées et un test de configuration supplémentaires passent (26 tests locaux au total). La compilation et la recette PostgreSQL/MinIO/SSO/navigateur restent ouvertes. Les copies finales sont conservées après retrait de l’association pour l’audit. La finalisation passe maintenant par ClamAV INSTREAM avant copie en objet final; détection positive refuse le fichier et panne du scanner bloque la finalisation. Un outil de réconciliation report-only compare les objets S3 aux clés référencées en base et échantillonne les fichiers temporaires expirés, objets finaux sans référence et préfixes inconnus; il n’effectue aucune suppression. La politique de rétention/purge et l’export intégral restent à compléter.

### Incrément audits opérationnels — 26 octobre

Le menu Audits est relié à l’API et à la migration `005_audits.sql`. Il permet de planifier une mission par site/référentiel, périmètre et dates avec responsable d’audit et responsable audité distincts; préparer une checklist de 30 points maximum; figer ses questions au démarrage; documenter résultats et preuves; créer des non-conformités liées aux écarts et ouvrir leur suivi existant. La création du signalement et du lien est atomique et sérialisée avec les décisions de l’audit.

Seul le responsable d’audit désigné réalise la checklist et finalise; les managers/admins du site consultent et planifient. Les lecteurs n’accèdent pas à ce premier espace opérationnel. Toute finalisation exige une conclusion, des résultats justifiés et une non-conformité par écart. Le rapport JSON est figé dans la base et exportable, avec les identités, dates, preuves et liens. Finaliser l’audit ne clôture pas les non-conformités : leur analyse, actions et vérification indépendante conservent leur cycle existant. L’historique et les liens ne sont pas modifiables par le rôle applicatif.

La compilation de production via Docker passe désormais pour contrats, API et Web. Les migrations 054/055 et la recette PostgreSQL/navigateur restent à effectuer. Aucun test n’a été ajouté ou exécuté. Replanification, qualification, programme annuel, équipe d’auditeurs et modèles de checklist sont couverts par les incréments ci-dessous; pièces jointes et diffusion du rapport sont décrites dans les ajouts suivants.

### Suite audits : révision du plan et rapport imprimable

La migration `006_audit_replanning.sql` permet une révision motivée avant démarrage : titre, référentiel, périmètre, dates et responsables. La révision attendue et le verrou de ligne protègent les modifications concurrentes. Les managers/admins du site peuvent replanifier; le site, la checklist et le cycle de réalisation restent inchangés pendant cette opération. L’historique immuable distingue les replanifications et expose le motif et les valeurs avant/après. Une fois démarré, le plan est figé. Les participants sont revérifiés au démarrage.

Le rapport finalisé dispose maintenant d’une présentation imprimable via le navigateur, avec enregistrement PDF depuis son dialogue d’impression. Les nouvelles finalisations capturent les noms de l’organisation, du site et des personnes; les anciens snapshots restent inchangés et affichent leurs identifiants historiques. La vue imprimée ne mélange pas le contenu figé et les statuts actuels des non-conformités. Programme annuel, qualification, équipe d’auditeurs, modèles, pièces jointes et diffusion interne sont couverts par les incréments ci-dessous.

La compilation de production Docker des contrats, de l’API et du Web a été vérifiée. Aucun test supplémentaire n’a été ajouté ou exécuté. Les migrations restent à appliquer uniquement dans une base de développement dédiée; les recettes PostgreSQL et navigateur/impression demeurent ouvertes. Les dépendances ne sont pas installées sur l’hôte.

### Suite audits : modèles de checklist versionnés

La migration `007_audit_templates.sql` ajoute la bibliothèque par site et ses versions immuables, avec code, titre, référentiel/édition, description de changement, auteur/date et empreinte de checklist. Le menu Audits expose création/publication, nouvelle version, recherche, pagination et historique des 100 dernières versions. Les managers/admins sont limités à leurs sites autorisés; les lecteurs n’accèdent pas à cet espace.

Le responsable d’un audit planifié peut copier une version compatible du même site, avec confirmation de remplacement si une checklist existe. Les questions sont copiées sans résultats ni preuves avec de nouveaux identifiants. Le verrou de l’audit, sa révision attendue et l’écriture atomique de la provenance évitent l’écrasement concurrent ou une source fictive sans copie correspondante. Le rapport final conserve toutes les sources copiées; le contenu final de l’audit reste distinct et peut être adapté avant démarrage. Les modifications ultérieures du modèle ne se propagent jamais aux audits existants.

La migration `054_audit_programme_approval.sql` ajoute le programme annuel par site, objectifs, critères, ressources, budget, missions liées et révisions immuables après décision. La soumission fige un instantané des missions; approbation ou retour motivé exige une personne distincte du rédacteur et du soumetteur. Les révisions d’un programme décidé peuvent conserver des missions déjà commencées ou terminées, tandis qu’un programme initial ne lie que des missions planifiées.

La migration `055_audit_team.sql` ajoute l’équipe versionnée (co-auditeurs, experts, observateurs, traducteurs), la justification de chaque modification et un historique append-only. L’équipe peut être préparée tant que l’audit est planifié; pendant la mission, un membre actif peut être suspendu avec motif et remplacé par un co-auditeur habilité disposant d’une qualification non révoquée couvrant la mission. La qualification est vérifiée sous verrou et sa preuve est figée dans l’événement de remplacement. L’instantané initial et tous les changements d’équipe restent inclus au rapport final. Aucune personne ni qualification de démonstration n’est préchargée.

La migration `056_audit_template_lifecycle.sql` ajoute le retrait/restauration motivé d’un modèle par site et code, une révision attendue et un historique immuable. Les modèles retirés ne peuvent plus recevoir de nouvelle version ni être copiés dans un audit; leurs versions et audits déjà liés restent conservés. La migration `057_audit_template_sharing.sql` permet à un responsable ayant accès aux deux sites de partager une version précise au sein du même tenant. Le destinataire peut la consulter et l’appliquer seulement si le référentiel correspond; le partage est révocable, versionné et historisé. Les audits conservent l’identifiant source, la version, l’empreinte et le lien de partage dans leur traçabilité, même après révocation.

La migration `058_audit_attachments.sql` réutilise le stockage privé et la vérification d’intégrité existants pour joindre jusqu’à 20 fichiers de 10 Mo à un audit planifié ou en cours. Les fichiers suivent le tenant/site de l’audit; un envoi en attente empêche l’annulation ou la finalisation. La clôture fige dans le rapport la liste des fichiers vérifiés, leurs empreintes SHA-256 et le manifeste. Après finalisation, la consultation/téléchargement restent possibles mais l’association n’est plus modifiable. La migration `059_audit_report_distribution.sql` ajoute une diffusion interne nominative des rapports finalisés aux seuls responsables déjà habilités sur le site. La boîte de notifications est reliée au rapport; l’accusé de lecture et l’annulation motivée sont historisés. Aucun courriel n’est envoyé, aucun accès n’est élargi, et une diffusion annulée n’est pas réactivable dans cette version. La migration `060_control_test_attachments.sql` étend ce stockage privé aux essais anticorruption, avec capture immuable des fichiers au moment de leur validation. Les migrations 054–060 ne sont pas appliquées et aucune base active n’a été modifiée. Le build de production Docker des contrats, de l’API et du Web passe; les recettes PostgreSQL/navigateur restent à réaliser. Aucun test n’a été ajouté ou exécuté; SOC-07 reste à valider.

### Suite audits : planning annuel opérationnel — 28 octobre

Une vue annuelle affiche douze mois, les effectifs par statut et les missions en retard sur le périmètre tenant/site autorisé, avec filtres de recherche et de statut. Les missions sont sélectionnées par chevauchement de dates : les missions couvrant plusieurs mois figurent dans chacun, mais une seule fois au total annuel. Le filtre de mois agit sur la liste et n’altère pas la vue annuelle. La liste est maintenant paginée par 25 missions au lieu de s’arrêter aux 100 premières.

L’API `/audits/programme` calcule les compteurs sur tous les audits autorisés en une requête SQL, sans dépendre de la pagination; l’API de liste accepte les paramètres `year` et `month`. Les retards utilisent la date UTC serveur : début dépassé pour les missions planifiées, fin dépassée pour celles en cours, sans inclure les audits annulés/finalisés. Les compteurs sont actualisés après les mutations et à la demande. Aucun changement de schéma n’est nécessaire.

Ce planning ne remplace pas l’approbation d’un programme annuel. Objectifs/budgets annuels, approbation/révision de programme, qualification et équipe d’auditeurs restent à développer. Les contrôles de syntaxe des services/contrats compatibles avec Node et des espaces Git ont passé; aucun test n’a été ajouté ou exécuté. Compilation, requêtes PostgreSQL et navigateur demeurent à recetter.

### Suite audits : qualification du responsable d’audit

La migration `008_auditor_qualifications.sql` ajoute un registre par site/personne/référentiel, avec dates de validité, justificatif référencé, évaluation nominative et révocation motivée. Les managers/admins habilités évaluent une autre personne habilitée; aucune auto-attribution n’est permise. Évaluations et révocations sont conservées sans droit de modification/suppression pour le rôle applicatif. Le registre dispose d’un écran de saisie, consultation, filtres et pagination.

Les nouveaux démarrages exigent une qualification non révoquée, couvrant la période planifiée et valide à la date UTC, ainsi qu’une vérification humaine positive la plus récente. L’API et la base imposent ces conditions. Un verrou partagé par périmètre qualification/démarrage sérialise attribution, révocation et démarrage. La preuve choisie et ses noms sont figés au démarrage puis incorporés au rapport final. La migration `065_auditor_qualification_verification.sql` ajoute un contrôle humain indépendant avec méthode, résultat, source et constat append-only; seuls les résultats positifs les plus récents permettent un nouveau démarrage ou un remplacement. Les audits déjà démarrés avant migration n’obtiennent pas de preuve rétroactive; une révocation/expiration ultérieure n’altère pas la preuve historique et ne suspend pas automatiquement une mission en cours.

Aucune qualification n’est préchargée dans les fixtures. Deux personnes habilitées distinctes sont nécessaires pour l’attribution. Les justificatifs binaires privés des qualifications utilisent le stockage existant, avec vérification type/taille/SHA-256, historique des fichiers et gel dès qu’une vérification positive est enregistrée ou que l’audit démarre. Une vérification positive exige au moins un fichier prêt; les métadonnées des preuves sont figées dans les snapshots du démarrage et du rapport. Les relances restent à développer. Le contrôle d’authenticité/accréditation demeure une vérification humaine sourcée, sans interrogation automatique d’un registre externe. La migration `064_audit_team_replacements.sql` permet la suspension motivée d’un membre pendant une mission et son remplacement par un co-auditeur qualifié; la preuve, l’auteur et le motif sont conservés dans l’historique puis le rapport final. Les contrôles de syntaxe Node des services/contrats compatibles et des espaces Git passent. Aucun test ajouté ou exécuté; compilation, migration et recette PostgreSQL/navigateur restent ouvertes.

### Socle partagé : commentaires de suivi des actions — 29 octobre

La migration `009_action_comments.sql` ajoute des commentaires attribués, horodatés et non modifiables sur les actions du plan commun. L’API expose consultation paginée et ajout; le dialogue partagé est accessible depuis l’historique du plan d’actions et les actions correctives des signalements. Les managers/admins habilités ajoutent les commentaires; les lecteurs consultent uniquement ceux des actions déjà visibles dans leur périmètre. Les politiques reprennent aussi la confidentialité du signalement parent.

Les reprises du même envoi utilisent une clé d’idempotence par tenant/action/auteur; un contenu différent sous la même clé est refusé. Aucun droit UPDATE/DELETE sur les commentaires n’est accordé au rôle applicatif, et un déclencheur protège leur conservation. L’ajout ne modifie ni la version ni le statut de l’action, et ne remplace pas une preuve de vérification d’efficacité.

Les discussions append-only/idempotentes sont maintenant également disponibles directement sur les dossiers de signalement, de risque, d’obligation, d’audit, d’essai de contrôle, de processus, de document, de revue de contexte, de facteur SWOT/PESTEL, de partie intéressée, d’indicateur de processus, de programme annuel et de modèle d’audit. Pour les modèles partagés, l’écriture reste réservée à leur site source; aucun droit n’est élargi au site destinataire. Les migrations `073_context_review_comments.sql` à `078_audit_template_comments.sql` étendent progressivement le registre existant. La migration `111_record_comment_attachments.sql` ajoute les fichiers privés aux commentaires de dossier, avec les contrôles d’intégrité existants et une fenêtre d’ajout d’une heure réservée à l’auteur. La migration `112_record_comment_mentions.sql` ajoute les mentions internes et leurs reçus de lecture sans modifier le commentaire. La migration `113_action_comment_files_mentions.sql` étend ces deux fonctions aux commentaires du plan d’action : l’identité du parent reste contrainte par tenant/site, les fichiers héritent des droits du commentaire et les destinataires de mention doivent être habilités sur le site. Le parcours des commentaires d’action et de dossier partage le sélecteur de mentions et le panneau de pièces. La migration 113 a été appliquée depuis zéro sur un PostgreSQL jetable pour valider le schéma; cette base ne contient aucun tenant ni donnée métier. Elle n’a pas été appliquée à l’instance active. La compilation des contrats, le contrôle TypeScript API/Web et le build Web passent. Aucun test ajouté ou exécuté; restent la recette sous rôle applicatif restreint et la recette navigateur. L’export/rétention complets restent ouverts.

### Socle partagé : notifications internes transactionnelles

La migration `010_in_app_notifications.sql` ajoute les notifications d’attribution d’action et de commentaire adressé au responsable, hors auto-notification. Elles sont créées dans la transaction métier, avec déduplication par destinataire/type/source. Les anciennes données ne génèrent pas de notifications rétroactives. La cloche d’illustration est remplacée par un compteur et une boîte paginée réels, avec filtre non-lues, lecture individuelle et accès aux commentaires et au signalement éventuel.

Le destinataire doit rester autorisé à voir l’action; les politiques de notifications héritent de sa confidentialité tenant/site/signalement, même pour le décompte. La lecture est horodatée serveur et idempotente; les autres utilisateurs ne peuvent ni lire ni acquitter une notification. Le runtime ne peut pas en créer manuellement ni les supprimer. Le compteur utilise une actualisation périodique et au retour de fenêtre/onglet, pas du temps réel.

Les rappels d’échéance des documents, des indicateurs de processus, des risques et des obligations sont intégrés à la boîte interne. Les rappels de risque/obligation sont adressés au responsable et leur reçu est lié à la date de revue; une nouvelle échéance peut donc être rappelée. Les préférences internes permettent maintenant à chaque membre, par organisation, de masquer les attributions d’actions, commentaires, nouveaux documents ou rapports d’audit; les événements masqués sortent de la liste et du compteur sans effacer leur reçu. Les rappels d’échéance restent visibles. La migration `072_notification_preferences.sql` doit être appliquée et recettée en développement. E-mail/SMS/push et la file de livraison externe restent ouverts. Les migrations `062_process_indicator_reminder_receipts.sql` et `063_governance_review_reminder_receipts.sql` sont également à recetter sur une base de développement. Aucun test ajouté ou exécuté pour cet incrément; compilation, migration et recette PostgreSQL/navigateur restent à effectuer.

### Socle partagé : registre des risques opérationnels

La migration `011_risks.sql` ajoute un registre tenant/site avec responsable habilité, catégories, cotations initiale et résiduelle 1–5, mesures de maîtrise et échéance de revue. Les scores sont calculés dans PostgreSQL. La matrice de l’interface est agrégée sur tout le périmètre autorisé et les filtres métier, puis une case peut filtrer la liste paginée. Les revues dépassées utilisent la date UTC serveur. Les seuils de couleur sont initiaux et fixes; aucune acceptation n’est calculée automatiquement.

Les réévaluations et décisions exigent une révision attendue et un motif. L’acceptation est nominative, réservée à une personne distincte du responsable, avec actions terminées et revue non dépassée. L’archivage exige la fin des actions et un motif. Les risques acceptés/archivés sont figés jusqu’à réouverture. Une action rouverte remet automatiquement son risque en traitement et invalide l’acceptation courante dans la même transaction; l’historique conserve la preuve antérieure.

Les actions de traitement rejoignent le plan commun, ses commentaires et notifications. Leur visibilité hérite du risque, ce qui protège aussi les vues transversales et les compteurs de notifications. Les lecteurs n’ont pas accès au premier registre opérationnel. Les aperçus de risques du tableau de bord général restent explicitement illustratifs; le registre est connecté aux données de l’organisation.

Matrices configurables, déclinaisons DUERP/AMDEC et sectorielles, pièces jointes et export complet restent ouverts. Les rappels de revue des risques sont maintenant fournis dans la boîte de notifications. Les contrôles de syntaxe Node des services/contrats compatibles et des espaces Git passent; aucun test ajouté ou exécuté. Compilation, migration et recette PostgreSQL/navigateur demeurent à effectuer.

### Socle partagé : vue d’ensemble opérationnelle réelle

La route `/overview` agrège, en une requête SQL, toutes les données autorisées du tenant/site : actions et échéances, publications et accusés de lecture, signalements ouverts, audits planifiés/en cours et risques non archivés. Les compteurs ne dépendent pas des pages chargées. Les lecteurs ne reçoivent pas de compteurs d’audits/risques, et les actions/signalements conservent leur confidentialité sous RLS. Six actions ouvertes sont proposées par retard, priorité et échéance, avec accès au suivi et clôture à version attendue.

L’accueil retire les anciens pourcentages, graphiques, échéances et synthèses de risques fictifs. La conformité reste un aperçu distinct : aucun taux réglementaire n’est présenté comme calculé. Le menu d’actions reste limité aux 100 plus récentes; ses statistiques sont explicitement calculées sur les données chargées, et les anciens messages de tendance/synchronisation fictive ont été retirés. Les échéances utilisent la date UTC serveur; l’heure d’actualisation est affichée en Europe/Paris. Aucun changement de schéma n’est requis au-delà des migrations existantes.

Les contrôles de syntaxe Node des services/contrats compatibles et des espaces Git passent. Aucun test ajouté ou exécuté. Compilation, requête PostgreSQL et recette navigateur restent à vérifier. Le dernier workflow GitHub consulté (`40849026215`) n’a eu aucun runner et n’a exécuté aucune étape : aucun résultat de build ne peut en être déduit.

### Registre des obligations : premier parcours manuel

La migration `012_obligations.sql` ajoute les références par tenant/site : juridiction, texte, version/édition saisie, article, lien HTTPS et extrait figés avec empreinte SHA-256. Le menu Conformité remplace les exemples par le registre réel, avec recherche, filtres actif/archivé et évaluation, pagination et historique. La référence doit être vérifiée par un responsable distinct du créateur avant toute évaluation. Vérificateur et date sont attribués par le serveur; le contrôle humain n’est pas une certification automatique du domaine ou du texte.

Les évaluations sont humaines et nominatives, avec statut, conclusion/applicabilité, références de preuves, responsable et prochaine revue non dépassée. Une réévaluation conserve sa trace même si les valeurs sont identiques. L’archivage exige un motif; la réouverture remet la fiche à évaluer sans réécrire la référence historique. Les compteurs de l’accueil présentent les obligations actives enregistrées, les sources non vérifiées, les conclusions et retards, sans taux global. Les lecteurs n’accèdent pas à ce premier registre.

Les sources ne sont ni téléchargées ni inventées par l’application. Versionnement structuré/amendements, liens aux actions, pièces de preuve, connecteurs officiels, rappels, retrait de vérification et propositions IA restent à développer après choix des pays et sources. Les champs de version servent de citation explicite, sans prétendre à une base réglementaire exhaustive. Les contrôles de syntaxe Node des services/contrats compatibles et des espaces Git passent; aucun test ajouté ou exécuté. Compilation, migration et recette PostgreSQL/navigateur restent à effectuer.

### Obligations : actions de traitement et invalidation de l’évaluation

La migration `013_obligation_actions.sql` relie les obligations au plan commun. Une référence active et vérifiée peut recevoir des actions attribuées à des responsables habilités du site. La fiche expose consultation paginée, compteur complet des actions ouvertes, clôture/réouverture et commentaires. Les notifications orientent aussi vers l’obligation et l’action concernées. Une contrainte limite chaque action à une origine unique parmi signalement, risque et obligation; les FKs et politiques d’accès propagent le périmètre tenant/site/obligation aux vues transversales.

Une action ajoutée ou rouverte remet l’évaluation à effectuer et, si nécessaire, réactive une obligation archivée, dans la même transaction. La référence vérifiée demeure inchangée et la décision antérieure reste au journal. La clôture d’actions ne produit aucun verdict de conformité. Une conclusion conforme/non applicable et l’archivage exigent l’absence d’action ouverte, en plus des contrôles humains déjà présents. Les changements d’action incrémentent la révision de l’obligation; les écritures obsolètes sont refusées par l’API.

La synchronisation interne utilise des colonnes non modifiables par le runtime et un déclencheur étroit, sans permettre au client de réécrire une évaluation. Les contrôles de syntaxe Node des services/contrats compatibles et des espaces Git passent. Aucun test ajouté ou exécuté; compilation, migration et recette PostgreSQL/navigateur restent ouvertes.

### Prochaines étapes actualisées

Le code et le workflow de vérification sont publiés sur `khalimouad/Sentinel-qhse`, branche `main`. Le workflow inclut PostgreSQL 17, migrations, fixtures, tests métier, vérification des types, build et tests d’isolation/HTTP. Son premier lancement n’a exécuté aucune étape et n’a reçu aucun runner; la vérification reste ouverte. Le snapshot importé est identique au dépôt local (empreinte de l’arbre Git contrôlée).

1. **Terminer le socle pilote** : le journal de la base isolée `sentinel-test-postgres` confirme les migrations `001`–`112`; les migrations `110`–`112` viennent d’y être appliquées sans erreur. Cette base ne contient aucun tenant, site, action, commentaire ni mention métier. Recetter les migrations et les règles RLS avec un rôle applicatif non propriétaire, puis vérifier les parcours navigateur/SSO sans générer de faux dossiers.
2. **Fermer les écarts du socle partagé** : les pièces/mentions des commentaires de dossier et d’action sont codées (migrations `111`–`113`). Restent leur recette sous le rôle applicatif restreint et dans le navigateur, la livraison externe après configuration d’un fournisseur et d’adresses vérifiées, l’import réciproque de l’export tenant et le rejeu fidèle des triggers/historiques.
3. **Compléter le management intégré et la conformité** : garder les sources réglementaires saisies par les responsables jusqu’au choix des pays et sources officielles. Le diagnostic HLS, les compétences et habilitations, le registre des équipements, les évaluations/preuves fournisseurs et les enquêtes de satisfaction sont codés; leurs migrations sont présentes dans la base isolée, mais les recettes métier, RLS, stockage privé et navigateur restent à achever avant validation.
4. **Sécuriser le parcours anticorruption** : traiter les alertes anonymes dans un périmètre de stockage et des droits séparés du socle; compléter preuves et circuits multi-étapes des tiers, cadeaux, conflits, dons et contrôles.
5. **Construire la veille assistée** : uniquement après choix des pays, sources autorisées, corpus de référence, fournisseur IA et règles de conservation; conserver citations, version source, confiance et validation humaine pour chaque proposition.
6. **Déployer les modules sectoriels et mobiles** : séquencer agroalimentaire, SST, environnement, médical, cosmétique et RSE avec un pilote; concevoir le mode hors connexion avec conflits et reprise avant toute synchronisation terrain.

## Critères avant exploitation de production

Un tenant ne doit pouvoir accéder à aucune donnée ni pièce jointe d’un autre tenant; les restrictions de sites et d’enquêtes doivent aussi s’appliquer aux recherches, exports, notifications et outils d’administration. Vérifier restauration, export complet, performances, supervision, sauvegardes, sécurité OIDC et gestion des secrets. Le nom d’une région dans la base constitue une métadonnée, pas une preuve de résidence ou de conformité juridique.

La vue d’ensemble et les registres connectés présentent les données serveur autorisées. Les références réglementaires sont maintenant saisies et vérifiées par les responsables; aucun texte n’est préchargé et aucune veille automatique n’est connectée. Aucun taux global de conformité réglementaire n’est calculé.

## Administration de la plateforme — premier lot

La migration `014_platform_admin.sql`, les routes `/platform/*` et l’écran `/admin` ajoutent la création d’entreprises/sites, le rattachement d’identités du fournisseur configuré et la modification/suspension des rôles et accès par site. Le registre privé des opérateurs de plateforme est distinct des administrateurs d’entreprise. Les opérations sont motivées, journalisées et les modifications d’adhésion utilisent une révision attendue. Aucun droit de lecture globale des dossiers QHSE n’est ajouté.

La procédure d’amorçage et les limites sont documentées dans `docs/PLATFORM_ADMIN.md`. La création des identités chez le fournisseur, les invitations et la pagination détaillée des comptes restent à développer. Migration et isolation doivent encore être validées dans PostgreSQL avec des identités réelles.

## Administration — modification des entreprises et sites

La migration `015_platform_metadata.sql` et les formulaires de `/admin` permettent de modifier les métadonnées des entreprises/sites avec motif, révision attendue et journal avant/après atomique. Les verrous suivent l’ordre entreprise puis site et la fonction refuse un site extérieur à l’entreprise sélectionnée. Les droits plateforme restent distincts des droits métier. La migration et les conflits concurrents restent à valider dans PostgreSQL.

## Administration — recherche des comptes et historique paginé

La migration `016_platform_lists.sql` remplace les comptes et événements embarqués dans la fiche par deux listes indépendantes avec compteurs complets, recherche et filtres. L’interface affiche 25 lignes par page, conserve les filtres après les mutations et permet de consulter les valeurs avant/après de l’historique. Les fonctions SQL sont réservées aux opérateurs plateforme et ne donnent pas accès aux dossiers métier. Les sites restent chargés ensemble pour les habilitations. Exécution PostgreSQL et vérifications d’isolation restent nécessaires.

## Correction des chargements sans contexte utilisateur

Le diagnostic du déploiement a confirmé que seule la configuration de session est présente : l’URL de l’API et les paramètres OIDC ne sont pas encore renseignés. Le build web réussi ne signifie donc pas que le parcours connecté est opérationnel. L’accès HTTP automatisé au déploiement est en outre bloqué par Vercel Authentication dans cet environnement.

Le tableau de bord ne monte plus les modules métier tant que le contexte utilisateur n’est pas disponible. Il distingue chargement, connexion requise et indisponibilité avec motif et reprise. La vue d’ensemble traite aussi explicitement l’absence de contexte. Les requêtes du client ont un délai maximal (25 secondes, 70 pour confirmation de pièce jointe) tout en conservant l’annulation au changement de page. En production, le proxy renvoie un 503 explicite si l’API n’est pas configurée, au lieu de tenter localhost. L’API hébergée, PostgreSQL/migrations, OIDC et le premier administrateur restent nécessaires pour une utilisation réelle.

## Démonstration locale au navigateur

Les routes `/demo` et `/demo/admin` donnent accès à un utilisateur administrateur fictif, une entreprise et deux sites, sans API ni OIDC. Les modules présentent des exemples explicitement inventés. Le plan d’actions, les commentaires et la confirmation de lecture disposent d’écritures locales. Les autres workflows non simulés indiquent leur limite sans appel réseau de repli. Une bannière identifie le mode, permet de le quitter et de réinitialiser le stockage du navigateur. Les permissions serveur et le proxy réel ne sont pas modifiés. Voir `docs/DEMO.md`.

## Lot invitations — raccordement et recette locale

La migration 024, l'API et l'interface relient la demande à un envoi explicite, un état confirmé ou incertain, un rattachement et une réconciliation contrôlée. Un rôle PostgreSQL distinct vérifie les opérations du service ; l'API exige un administrateur plateforme du fournisseur configuré. Le projet fournisseur est figé dès la réservation. Une réconciliation incertaine vérifie le sujet et l'adresse confirmée auprès de Supabase, sans prétendre que le message a été livré. L'activation reste opt-in et nécessite les secrets et la recette réelle détaillés dans `docs/DEPLOIEMENT_PILOTE.md`.

### Recette avec propriétaire de base restreint

Une base locale vierge a été migrée sous `sentinelle_schema_owner` sans SUPERUSER ni BYPASSRLS. La migration 026 ajoute la politique SELECT nécessaire à l'INSERT dédupliqué des notifications, limitée au seul propriétaire et à l'acteur courant sur ses sites d'écriture. L'application conserve le cloisonnement par destinataire. Les tests de recette passent avec ce propriétaire ; ce résultat ne constitue pas une recette du projet Supabase hébergé.

## Socle — consultation du plan d'actions paginé

Le registre « Mes actions » charge maintenant les résultats par pages de 25, avec recherche par intitulé et filtres de statut et de site appliqués par l'API avant pagination. Le total reflète les résultats visibles dans le périmètre de l'utilisateur. Les actions plus anciennes sont accessibles, peuvent être clôturées ou rouvertes avec contrôle de version, et donnent accès à leur historique et à leurs commentaires. La réouverture d'une action liée rappelle que le dossier parent peut revenir en traitement. Le mode de démonstration applique les mêmes filtres.

L'export JSON est explicitement limité à la page affichée ; il ne constitue pas l'export complet du tenant ni un export PDF/Excel. L'historique reste limité aux 100 derniers événements. Une recette navigateur et l'export complet restent nécessaires. Le build complet et le test du filtrage et de la pagination en démonstration ont réussi.

## Socle — export des actions filtrées

L'API expose `GET /api/v1/actions/export`, avec les mêmes filtres de site, statut et intitulé et les mêmes politiques de sécurité que le registre. Une requête SQL unique fournit un instantané cohérent des actions visibles, indépendamment de la page affichée. Pour éviter une extraction partielle silencieuse ou trop volumineuse, l'API refuse plus de 10 000 résultats et demande d'affiner les filtres. Le client produit un fichier CSV UTF-8 avec BOM, séparateur point-virgule, échappement des champs et neutralisation des formules de tableur. La démonstration suit le même parcours.

Les tests API couvrent les restrictions d'entreprise et de site et la validation des filtres ; les tests du CSV couvrent les formules, guillemets et retours à la ligne. Le build complet et 31 tests unitaires ont réussi. Cet export concerne uniquement les actions ; l'export complet des données et fichiers, PDF, XLSX natif et la recette navigateur restent à réaliser.

## Socle et conformité — exports des registres risques et obligations

Les registres des risques et des obligations proposent un export CSV de tous les résultats correspondant aux filtres actifs, y compris le site et la cellule de cotation sélectionnée pour les risques. Les API réutilisent les autorisations d'accès des registres et les politiques RLS ; un lecteur et une identité sans appartenance à l'entreprise ne peuvent pas exporter ces données. L'export est produit depuis un instantané SQL, limité à 10 000 lignes avec refus explicite au-delà. Le CSV UTF-8 protège les champs contre les formules de tableur. La démonstration accepte les mêmes filtres principaux.

La compilation complète, les tests unitaires et les tests HTTP ciblés des droits et filtres ont réussi sur une base locale. L'export reste limité aux champs affichés dans le registre ; il ne contient pas les pièces jointes, le journal complet ni les fichiers liés. La recette navigateur, le PDF, le XLSX natif et l'export global restent ouverts.

## Lot 2 — analyse Ishikawa des incidents et non-conformités

Les migrations 028 et 029 ajoutent six familles de causes au dossier : main-d'œuvre, méthodes, machines, matières, milieu et mesures. L'analyse est facultative, modifiable uniquement durant les phases d'analyse, soumise au contrôle de révision et enregistrée avec le journal existant. Les anciennes demandes API qui ne fournissent pas ce champ conservent les données antérieures. La validation interdit les familles inconnues et limite chaque champ à 1 000 caractères.

Les migrations ont été appliquées localement et sur le projet Supabase de test ; son conseiller de sécurité ne signale aucun avertissement. Le build complet et les 31 tests d'intégration locaux ont réussi, dont le parcours de non-conformité, la vérification indépendante, la concurrence, les droits et les pièces jointes sous un propriétaire de schéma restreint. La recette navigateur et l'utilisation avec les identités réelles restent à effectuer. La présentation est actuellement en français ; l'interface anglaise demeure à compléter.

## Lot 2 — consultation documentaire et lectures confirmées

Le registre documentaire charge les documents autorisés par pages de 25, avec recherche et filtre de site côté serveur. Les documents au-delà des 100 plus récents restent accessibles. Pour chaque version publiée ou archivée, les responsables habilités du site peuvent consulter les accusés de lecture horodatés, avec pagination. Les lecteurs ne peuvent pas consulter la liste des autres personnes ; les confirmations restent idempotentes. Cette vue montre les lectures reçues : elle ne détermine pas encore une population cible ni les personnes à relancer.

Le build complet et un test API/PostgreSQL du circuit publication, lecture, contrôle de rôle, isolation d'entreprise et pagination ont réussi. Une recette navigateur reste à réaliser. La diffusion ciblée et les relances par courriel restent ouvertes ; SOC-01 n'est pas encore validée.

## Lot 2 — registre et export des signalements

La liste des incidents, presque-accidents, non-conformités et réclamations est paginée par 25. Les filtres de titre, statut et site sont appliqués avant pagination et respectent les politiques de confidentialité des signalements. Un export CSV reprend tous les résultats visibles correspondant aux filtres, sans les pièces jointes ni le journal complet ; au-delà de 10 000 lignes, il refuse l'export et demande d'affiner les filtres. Les cellules sont échappées et les formules de tableur neutralisées.

Le build complet et les tests API/PostgreSQL ciblés ont réussi : 27 signalements sur deux pages, absence de doublons, filtre de statut, visibilité limitée au propre signalement d'un lecteur, export correspondant et refus d'un autre tenant. La recette navigateur et l'export intégral des données et fichiers restent à réaliser.

## Lot 2 — vérification d'efficacité des actions

Une vérification nominative peut être enregistrée pour une action clôturée, par un responsable habilité du site distinct de son responsable. Résultat et preuve sont obligatoires ; une clé d'idempotence permet de reprendre le même envoi. La vérification est liée à la version de l'action. Une réouverture conserve l'historique mais rend la vérification non courante. L'historique est paginé et hérite des restrictions tenant, site et dossier parent. Les décisions sont immuables et une version d'action ne peut recevoir qu'une décision ; pour une nouvelle décision, l'action doit être rouverte puis clôturée.

La migration 030 est installée sur le projet Supabase de test ; RLS est forcée et le rôle applicatif ne peut pas modifier les preuves. Le conseiller de sécurité Supabase ne signale aucun avertissement. Le build et les 34 tests d'intégration locaux ont réussi, y compris séparation des rôles, idempotence, changement de version et isolation d'entreprise. Le parcours à l'écran est accessible depuis le plan d'actions ; le mode démonstration permet seulement de consulter un historique vide. L'interface anglaise, la recette navigateur, les pièces justificatives et les relances restent à réaliser. Cette vérification ne déclenche pas automatiquement la clôture ou la réouverture des dossiers parents.

## Lot 2 — diffusion ciblée des documents

La migration 031 ajoute une liste nominative de destinataires liée à une version publiée. Un responsable habilité peut ajouter jusqu'à 100 comptes actifs autorisés sur le site par demande ; les doublons sont ignorés et une demande contenant un destinataire non autorisé est refusée intégralement. Les ajouts sont conservés avec leur auteur et date, sans modification ni suppression par le rôle applicatif. Les responsables du site consultent une liste paginée et le nombre de lectures confirmées ; les confirmations déjà enregistrées sont rapprochées automatiquement. Les versions archivées conservent la liste mais ne peuvent recevoir de nouveaux destinataires.

Cette étape ne transmet aucun message et ne retire pas les droits de lecture existants : notifications et relances, annulation motivée d'une affectation et recette navigateur restent à développer. Le mode démonstration affiche une liste vide et ne simule pas l'ajout. La migration est appliquée sur Supabase de test, avec RLS forcée et aucune alerte du conseiller de sécurité. Le build et 34 tests d'intégration locaux réussissent, dont destinataire hors entreprise, absence d'écriture partielle, doublon, confidentialité et confirmation de lecture.

## Lot 2 — notifications de diffusion documentaire

Chaque ajout d'un autre destinataire à une version publiée crée, dans la même transaction, une notification interne. Les ajouts répétés ne créent pas de doublon. La boîte de réception et son compteur combinent désormais les notifications d'actions et de documents ; ouvrir une notification conduit au document et marque la notification comme lue. L'utilisateur ne voit que ses notifications, tant qu'il conserve l'accès au site et que la version reste publiée. Le remplacement de la version masque la notification historique sans supprimer sa trace. Une auto-affectation ne crée pas de notification.

La migration 032 est installée sur Supabase de test ; RLS est forcée, l'application ne peut pas créer directement ces notifications et le conseiller de sécurité ne signale aucun avertissement. Le build et 34 tests d'intégration locaux ont réussi, dont création sous un propriétaire PostgreSQL sans contournement RLS, doublon, lecture, confidentialité et remplacement de version. La recette navigateur, les relances et les courriels restent ouverts ; aucune notification n'a été envoyée à un utilisateur réel pendant cette recette.

## Lot 2 — annulation motivée de diffusion

Un responsable habilité peut annuler un destinataire d'une version publiée en indiquant un motif. L'annulation est ajoutée au journal avec son auteur et sa date, et conserve toute confirmation de lecture antérieure. Les compteurs distinguent affectations actives et historiques. La notification associée est masquée dès l'annulation ; les accès documentaires existants ne changent pas. Une clé d'idempotence permet de reprendre le même envoi ; une affectation annulée ne peut pas être réactivée sur cette version dans ce premier parcours.

La migration 033 est installée sur Supabase de test, avec RLS forcée et aucune alerte du conseiller de sécurité. Le build et les 34 tests d'intégration locaux ont réussi, dont restriction des rôles, reprise, conservation d'un accusé, compteur actif et notification masquée. La recette navigateur, la réaffectation explicite, les relances et les courriels restent à réaliser.

## Lot 2 — relances documentaires internes

Un responsable habilité peut relancer manuellement un destinataire actif qui n'a pas confirmé la version publiée. La relance apparaît dans la boîte de notifications interne, avec accès au document ; elle est enregistrée avec son auteur et sa date, affichée dans le suivi de diffusion et limitée à une par destinataire sur 24 heures. La même clé d'envoi permet une reprise sans doublon. Après confirmation, annulation ou remplacement de version, la notification n'apparaît plus au destinataire ; le responsable conserve la trace. Aucune auto-relance n'est permise.

La migration 034 est installée sur Supabase de test ; RLS est forcée et le conseiller de sécurité ne signale aucun avertissement. Le build et 34 tests d'intégration locaux ont réussi, dont rôle, reprise, fréquence, lecture et masquage après confirmation. Cette étape ne programme pas de relance automatique et n'envoie aucun courriel ; le traitement différé, les préférences, le fournisseur de messagerie, la recette navigateur et les comptes réels restent ouverts.

## Lot 2 — sélection des destinataires et historique de relance

L'interface recherche les comptes actifs habilités sur le site du document ; les personnes déjà affectées, y compris celles dont l'affectation a été annulée, sont exclues de cette sélection. Les résultats sont paginés et la sélection reste visible entre les pages. Les responsables peuvent consulter, pour chaque destinataire, l'historique paginé des relances avec auteur, date et lecture de la notification. Ces consultations appliquent les permissions de l'entreprise et du site ; elles ne créent ni relance ni courriel.

Le build, les tests du mode démonstration et les 34 tests d'intégration locaux ont réussi. Les tests API ciblés couvrent recherche, exclusion après affectation, restriction aux responsables et isolation d'entreprise. Aucune migration n'est nécessaire. La recette navigateur et l'intégration de messagerie restent ouvertes.

## Priorité recentrée — premier bloc métier anticorruption

Conformément à la demande de l'utilisateur, les prochains développements privilégient les parcours métier de conformité et d'anticorruption, puis les modules sectoriels ; les finitions et approfondissements transverses seront traités ensuite. Les règles d'isolation existantes restent appliquées.

La migration 035 et le menu Anticorruption ajoutent un premier registre persistant de tiers, évaluations liées à un tiers, cadeaux/invitations et conflits d'intérêts. Les fiches comprennent site, responsable, analyse, risque, statut et date de revue ; les cadeaux comportent un montant et une devise. Les modifications sont historisées et soumises à une révision attendue. L'interface permet la création, consultation et mise à jour. Une évaluation doit référencer un tiers du même site.

La migration est appliquée sur Supabase de test ; le build et le test API/PostgreSQL local incluant dix tiers et les quatre types de fiche ont réussi. Ce premier registre ne couvre pas encore questionnaires structurés, seuils et circuits d'approbation, décisions indépendantes, dons, sanctions/PEP, pièces justificatives, export ou bilinguisme. L'API hébergée reste à déployer ; le mode démonstration présente des listes vides et ne simule pas les écritures. Les exigences AC-03 et AC-04 ne sont pas encore validées.

## Anticorruption — questionnaires, dons et décisions

Les évaluations de tiers comportent désormais un premier questionnaire structuré de cinq questions, versionné : bénéficiaires effectifs, liens publics, politique anticorruption, faits défavorables et intermédiaires. Les réponses sont conservées avec le dossier et son historique. Le risque reste saisi par un responsable ; aucune conclusion automatique n'est produite.

Un registre des dons et parrainages complète les cadeaux et conflits. Les évaluations et déclarations peuvent recevoir une décision motivée d'approbation, de refus ou d'approbation conditionnelle, avec auteur et date. Les migrations 036 et 037 sont appliquées à Supabase de test. Le build et 35 tests d'intégration locaux réussissent, dont questionnaire, décision, concurrence et don. Les seuils paramétrables, circuits multi-étapes, listes sanctions/PEP, justificatifs, export et recette navigateur restent à développer. L'API hébergée et les comptes réels restent à mettre en service.

## Anticorruption — cartographie et contrôles

La catégorie de risque « corruption » utilise le registre de risques existant : cotations initiale et résiduelle, responsable, revue et actions de traitement. Les dimensions processus, fonction et pays sont saisissables et exportées. Depuis l'espace Anticorruption, un accès ouvre la cartographie filtrée ; la création depuis cette vue propose la catégorie corruption.

Un registre de contrôles anticorruption permet de documenter une mesure et de la lier à un risque de corruption du même site, puis d'enregistrer une décision motivée. La migration 038 est appliquée sur Supabase de test. Le build et 35 tests d'intégration locaux réussissent, notamment création d'un risque, liaison d'un contrôle, action de traitement et décision. Les essais d'efficacité structurés, les règles et fréquences paramétrables, les tableaux consolidés et la recette navigateur restent à développer ; le sélecteur de risques liés propose actuellement les 100 plus récents du site. L'API hébergée reste à mettre en service.

## Anticorruption — essais d'efficacité des contrôles

Un contrôle peut recevoir des essais planifiés avec date et vérificateur habilité. Le vérificateur désigné renseigne une date de réalisation, un résultat (efficace, partiel ou non efficace), une conclusion et une référence de preuve ; le résultat reste consultable sur le contrôle. Les essais sont paginés, leur création accepte une clé de reprise et une version terminée n'est plus modifiable. Le contrôle peut déjà être associé à un risque de corruption, lui-même relié au plan d'actions.

La migration 039 installe les essais planifiés avec date, vérificateur désigné, résultat, conclusion et référence de preuve; une clé permet la reprise sans doublon. La migration `060_control_test_attachments.sql` étend le stockage privé aux essais : fichiers vérifiés par taille/type/empreinte, limite de 20, blocage de la finalisation lorsqu'un envoi est en attente et capture immuable des noms, empreintes et manifeste au moment de la validation. L'écran permet d'ajouter, consulter et télécharger les pièces avant/après finalisation; aucune donnée n'est préchargée. La migration `061_control_test_frequency.sql` ajoute une cadence de 1 à 60 mois par contrôle. À la fin d'un essai, le serveur crée le suivant dans la même transaction, à partir de la date de réalisation et du vérificateur désigné; la référence à l'essai source garantit l'unicité et la traçabilité. La fréquence 0 désactive les prochaines générations; un contrôle clôturé n'en planifie pas. Aucun essai périodique n'est créé avant configuration d'une fréquence et complétion d'un premier essai. Les migrations 060–061 ne sont pas appliquées. Le build de production Docker des contrats, de l’API et du Web passe. La consolidation et la recette navigateur restent à développer; les règles de fréquence et l’isolation SQL sont à vérifier sur une base de développement. Aucun test n'a été ajouté ou exécuté.

## Anticorruption — actions correctives issues des essais

Un essai de contrôle terminé avec résultat partiel ou non efficace peut générer une action corrective avec responsable, priorité et échéance. L'action apparaît dans le plan d'actions commun et dans l'essai ; son état et son historique suivent les mécanismes existants. Une clé d'envoi permet une reprise sans doublon. Le lien conserve le périmètre du contrôle et ses restrictions de visibilité.

La migration 040 est appliquée sur Supabase de test. Le build et 35 tests d'intégration locaux ont réussi, notamment création, reprise, accès restreint, présence dans le plan et clôture. La recette navigateur, les justificatifs binaires et l'API hébergée restent à finaliser. La création d'une action ne modifie pas automatiquement le résultat historique de l'essai.

## Anticorruption — vue consolidée métier

L'espace Anticorruption présente des indicateurs calculés sur les données autorisées du site ou de l'entreprise : tiers enregistrés et sans évaluation, évaluations sans décision ou à revoir, déclarations, contrôles, essais en retard ou non efficaces et actions correctives ouvertes. Ces chiffres sont calculés côté serveur sur l'ensemble du périmètre, indépendamment des pages affichées ; la date de référence des retards est UTC. Ils ne constituent pas un taux de conformité. Les cartes permettent d'accéder aux registres correspondants et sont actualisées après les opérations de contrôle depuis cette page.

La synthèse anticorruption dispose de filtres de dates appliqués côté serveur aux dates de création des fiches et aux dates prévues des essais; les retards restent calculés à la date UTC courante. L'export CSV reprend les compteurs filtrés, le périmètre et l'instantané, avec neutralisation des formules de tableur. La synthèse signale maintenant les essais planifiés échus, avec contrôle, site, date et vérificateur, et renvoie vers le registre. L'alerte est calculée à la consultation et cesse à la réalisation ou au reclassement de l'essai; aucun courriel ni rappel périodique n'est émis. Aucune migration n'est requise. Tests PostgreSQL des filtres/agrégats, recette navigateur et API hébergée restent à réaliser.

## Anticorruption — seuils de validation des cadeaux et dons

Les administrateurs peuvent définir des seuils par site, type (cadeau ou don) et devise. Une décision portant sur un montant strictement supérieur au seuil actif requiert un administrateur ; au seuil ou en dessous, un responsable habilité peut décider. Les règles sont versionnées et la décision conserve la référence et le montant du seuil utilisé. Aucune conversion de devise n'est effectuée ; si aucune règle n'est configurée pour le type et la devise, la décision reste possible sans seuil, ce qui est indiqué dans la fiche.

Le montant et la devise sont obligatoires avant décision et peuvent être ajoutés à une fiche existante. Une modification ultérieure du montant ou de la devise remet la fiche à traiter et invalide la décision précédente, conservée dans l'historique. Les migrations 041 et 042 sont appliquées sur Supabase de test. Le build et 35 tests d'intégration locaux ont réussi, y compris versions, reprise, égalité au seuil, dépassement pour cadeaux et dons et changement de montant. Ce premier circuit ne remplace pas des circuits multi-étapes, délégations ou règles légales préconfigurées ; ils restent à développer. L'API hébergée et la recette navigateur restent nécessaires.

## Anticorruption — dossiers liés aux tiers

Les cadeaux, conflits d'intérêts et dons peuvent être associés à un tiers du même site ; les évaluations restent obligatoirement liées à un tiers. La fiche tiers présente une liste paginée et filtrable des évaluations et déclarations liées, avec leur état et décision, et permet d'ouvrir chaque dossier. Le choix du tiers lors de la création propose actuellement les 100 tiers les plus récents du site.

La migration 043 est appliquée sur Supabase de test. Le build et 35 tests d'intégration locaux ont réussi, dont création des quatre types de dossiers liés, filtre, isolation et refus d'un tiers inexistant. Les liens ne sont pas encore modifiables après création ; la recherche complète des tiers, les justificatifs et la recette navigateur restent à développer. L'API hébergée reste nécessaire pour les comptes réels.

## Anticorruption — profil et suivi des tiers

La fiche tiers comprend le type de relation, l'immatriculation, le contact, l'activité et une description des bénéficiaires effectifs ou de la structure de propriété. La création et la modification sont enregistrées dans l'historique existant. La fiche affiche la dernière évaluation créée, sa décision et sa prochaine revue ; elle ne conclut pas automatiquement à la conformité ou à l'actualité de l'évaluation après une modification du profil.

La migration 044 est appliquée sur Supabase de test. Le build et les 35 tests d'intégration locaux ont réussi, dont création et modification du profil, validation de l'adresse et lecture de la dernière évaluation. La collecte de preuves, les données sanctions/PEP, les évaluations sur dix tiers en recette et la recette navigateur restent à réaliser. L'API hébergée reste nécessaire pour les comptes réels.

## Management intégré — processus et indicateurs

Un registre des processus permet de renseigner code, catégorie, pilote, finalité, entrées et sorties, puis de lier des risques et documents du même site. Les fiches sont modifiables avec contrôle de révision et historique ; elles peuvent être archivées. Les liens sont conservés et leur sélection propose actuellement les 100 éléments les plus récents du site.

Chaque processus peut recevoir des indicateurs avec unité, objectif, sens (au moins/au plus), fréquence et responsable. Les mesures datées sont conservées, et la dernière est comparée à l'objectif. Les objectifs courants sont importables et exportables en CSV paginé au format d’import; l’export ne contient pas les mesures ni les versions antérieures. Les objectifs sont révisables sans écraser l’historique. Les fréquences mensuelle, trimestrielle et annuelle alimentent maintenant des rappels internes acquittables, sans tâche périodique ni courriel. La fréquence « autre » reste manuelle.

Les migrations historiques 045 et 046 ont été installées sur Supabase de test. Le build et 36 tests d'intégration locaux ont réussi, dont création d'un processus, liens à un risque et un document, refus d'un lien intersite, deux mesures et calcul d'atteinte. Les interactions, la vue graphique, l'import/export CSV et l'impression PDF depuis le navigateur sont maintenant développés dans les incréments ci-dessous. Les rappels d'échéance des indicateurs mensuels, trimestriels et annuels sont visibles dans la boîte de notifications du responsable; l'accusé est conservé par période de mesure, et le rappel réapparaît après la mesure suivante. La migration `062_process_indicator_reminder_receipts.sql` est à appliquer uniquement en base de développement dédiée. La fréquence « autre » reste manuelle. Un second export CSV contient toutes les versions d'objectif et leurs mesures, y compris une ligne pour les versions sans mesure. La recette navigateur et la recette métier restent à faire. L'API hébergée reste nécessaire pour les comptes réels.

## Cartographie — interactions entre processus

La migration `047_process_interactions.sql` ajoute des relations directionnelles entre processus actifs d'un même site : « alimente », « soutient » et « contrôle ». Les relations sont immuables après création, attribuées à leur auteur et listées depuis les deux fiches concernées. Les clés étrangères composites et les politiques RLS imposent le même tenant et le même site; l'API refuse les relations vers un processus archivé, les auto-liens et les doublons. La fiche processus permet de saisir le processus cible et une description.

Cet incrément complète les interactions SOC-03 sans valider l'exigence complète. Les règles d'isolation SQL et la recette PostgreSQL/navigateur restent à valider sur une base de développement dédiée; aucune base active n'est modifiée par cet incrément.

## Cartographie — vue graphique par site

L'API `GET /processes/map` retourne en une réponse les processus et interactions visibles d'un site, filtrés par statut et recherche. La requête est limitée à 100 processus et signale explicitement les résultats supplémentaires. La vue répartit les processus en couloirs Management, Réalisation et Support, dessine les relations orientées et permet d'ouvrir une fiche depuis le diagramme. Elle ne crée ni ne précharge de données.

La vue, l'export CSV des processus/interactions/liens, l'import de ce format et l'impression A3 paysage/enregistrement PDF depuis le navigateur sont développés. L'import présente un aperçu, cible un site choisi, vérifie les pilotes et la présence des risques/documents liés puis écrit en transaction. Il n'importe que des données explicitement présentes dans le fichier. Limites : 500 processus et 5 000 relations/liens. Le build courant, l'essai sur une base de développement et la recette navigateur/métier SOC-03 restent à faire.

## Indicateurs — révision des objectifs

La migration `048_process_indicator_revisions.sql` transforme les objectifs immuables en chaînes de versions. Une révision crée une nouvelle ligne qui référence son prédécesseur; la version antérieure et ses mesures restent consultables. L'API sérialise la création de révisions, refuse les mises à jour obsolètes et limite les nouvelles mesures à l'objectif courant. L'interface permet de réviser un objectif et de consulter ses versions et mesures sans réécrire l'historique. Aucun indicateur ou mesure n'est préchargé.

La migration, la recette de concurrence et la vérification de l'affichage des séries historiques restent à effectuer dans une base de développement dédiée.

## Indicateurs — import CSV et référentiel

La migration `049_process_indicator_standards.sql` ajoute un champ référentiel/norme à chaque version d'objectif. L'écran permet de le renseigner à la création et à la révision. L'import CSV accepte jusqu'à 500 lignes, vérifie l'en-tête, les formats, les champs requis et les doublons intra-fichier, puis transmet un lot transactionnel à l'API; le responsable est sélectionné parmi les habilités du site. Aucun fichier exemple avec des valeurs métier ni aucune donnée n'est préchargé.

L'export CSV des objectifs courants utilise le même en-tête que l'import, parcourt toutes les pages et neutralise les valeurs susceptibles d'être interprétées comme des formules; il ne contient ni mesures ni versions antérieures. Un export historique séparé couvre chaque version et chaque mesure par une requête bornée au processus; les champs textuels sont neutralisés pour les tableurs. La migration accorde explicitement au rôle runtime le droit d’insertion limité à la nouvelle colonne référentiel. Elle n'a pas été appliquée, et import/export n'ont pas été exercés sur une base de développement. L'export des processus/relations et la recette SOC-03/SOC-09 restent ouverts.

## SOC-04 — registre des parties intéressées

La migration `050_interested_parties.sql` et le module `context-analysis` ajoutent un registre par site : type de partie, besoins, attentes, mode de surveillance, responsable habilité et date de revue. Chaque révision crée un nouvel enregistrement lié au précédent; les lignes sont immuables, les mises à jour concurrentes sont sérialisées et les listes/historiques respectent l’accès au site. L’écran permet la saisie, la recherche, la pagination, la revue échue et la consultation des versions. Aucune partie intéressée n’est préchargée.

La compilation de production locale a réussi. Les migrations et les contrôles d’isolation restent à vérifier en base de développement. La revue formelle de contexte est décrite plus bas; la validation métier SOC-04 reste à effectuer.


### SOC-04 — analyses SWOT et PESTEL

La migration `051_context_factors.sql` et les vues/API ajoutent les catégories SWOT (forces, faiblesses, opportunités, menaces) et PESTEL (politique, économique, social, technologique, environnemental, légal). Chaque facteur est lié à un effet, une réponse prévue, un responsable habilité et une date de revue. Les révisions sont append-only, conservées par cadre, et les catégories incohérentes sont refusées par l’API et la base. Aucun facteur n’est préchargé.

La compilation de production locale passe. La migration n’a pas été appliquée; la revue formelle de direction et la recette métier complète restent à effectuer.


### SOC-04 — compte rendu versionné de revue du contexte

La migration `052_context_reviews.sql` ajoute des comptes rendus par site avec date et période, participants membres du site, ordre du jour, synthèse, décisions et suites à donner. À la création, l’API fige un instantané des parties intéressées et facteurs SWOT/PESTEL réellement enregistrés; il contient leurs identifiants, versions et échéances. Le snapshot est calculé en une seule requête afin que totaux et listes partagent le même instant de lecture. Les listes sont bornées à 100 éléments et signalent la troncature, tandis que les totaux restent exacts. Une révision conserve l’instantané d’origine et ne réécrit pas les comptes rendus antérieurs. L’interface permet la consultation de l’instantané et de l’historique. Aucun contenu n’est préchargé.

Le build de production local (contrats, API et Next.js) a réussi. La migration n’a pas été exécutée; la recette de la validation des participants, du snapshot et des révisions en base de développement reste nécessaire.

## Management intégré — revue de direction (SOC-08)

Le compte rendu de revue capture, dans une lecture SQL cohérente par site, les parties intéressées, facteurs SWOT/PESTEL et indicateurs existants des actions, signalements, audits, risques, obligations et processus. Les totaux restent exacts même lorsque les listes de détail sont bornées. Les versions conservent la capture initiale. Les suites peuvent être créées comme actions du plan commun, avec responsable, priorité et échéance, et restent consultables depuis toutes les versions du compte rendu. Un rendu imprimable multi-page exportable en PDF reprend la version sélectionnée, les indicateurs capturés, les listes avec leur statut de troncature et les actions liées.

La migration `053_management_review_actions.sql` ajoute le lien de périmètre vers le compte rendu et maintient la contrainte d'origine unique des actions, notamment pour les liens existants vers signalements, risques, obligations et essais de contrôle. Elle n'est pas appliquée. La compilation de production locale a réussi; aucune donnée réelle ni base active n'a été modifiée. SOC-08 reste à recetter sur une base de développement puis dans le navigateur, y compris l'exactitude des agrégats et le lien avec le plan commun.

### Audits — programme annuel versionné, soumis et approuvé (SOC-07)

Le planning annuel de synthèse reste distinct des missions opérationnelles. Un programme annuel par site contient objectifs, critères/méthode, ressources, budget/devise et des missions planifiées existantes; le serveur vérifie le périmètre et fige le détail des missions à la soumission. Le brouillon est modifiable avec contrôle de concurrence; sa soumission fige son contenu et ses missions. Le circuit conserve les versions et exige une décision motivée d'une personne habilitée distincte de l'auteur et du soumissionnaire. Un programme retourné ou approuvé peut être révisé en version append-only, puis soumis de nouveau. Aucune mission ni aucun budget fictif n'est créé.

Les migrations `054_audit_programme_approval.sql` à `059_audit_report_distribution.sql` ainsi que les migrations `064_audit_team_replacements.sql` à `066_auditor_qualification_attachments.sql` ne sont pas appliquées. Les routes et panneaux programme annuel, qualification, équipe, cycle de vie et partage des modèles, pièces jointes privées et diffusion interne ciblée des rapports sont développés; le build de production local a réussi. Les scénarios PostgreSQL/navigateur et concurrence ne sont pas recettés. SOC-07 reste non validée; qualifications avancées, programme pluriannuel et rapports de gouvernance restent hors de ce lot.

### Suite audits : rappels d’expiration des qualifications

La migration `067_auditor_qualification_reminder_receipts.sql` ajoute un rappel interne pour l’auditeur qualifié, à partir de 30 jours avant l’échéance jusqu’à la fin de validité. La boîte de notifications affiche l’échéance et conserve l’accusé de lecture append-only par qualification et date de validité; les qualifications révoquées sont exclues. Aucun envoi de courriel ni tâche périodique n’est ajouté : le rappel est calculé à la consultation, comme les autres rappels internes. La migration n’est pas appliquée et le build Docker ainsi que la recette PostgreSQL/navigateur restent à vérifier.

### Documents : retrait motivé d’une publication sans remplacement

La migration `068_document_publication_withdrawal.sql` ajoute un statut de retrait distinct de l’archivage après remplacement. Un responsable peut retirer la publication courante avec un motif obligatoire si aucun circuit de nouvelle version n’est en cours. La décision attend la révision courante, est inscrite dans l’historique immuable, conserve la version et ses pièces en consultation, et permet ensuite d’ouvrir une nouvelle version. La fonctionnalité est présente dans l’API et l’écran Documents. Migration et recette PostgreSQL/navigateur restent à faire; aucune donnée n’a été ajoutée.

### Socle fichiers : contrôle antivirus avant publication de la pièce jointe

L’envoi d’un fichier reste en attente jusqu’à ce que l’API lise l’objet temporaire, le transmette en flux au daemon ClamAV via `INSTREAM`, puis vérifie les octets SHA-256 existants avant sa promotion. Le fichier contaminé est rejeté et l’objet temporaire nettoyé; si le scanner est indisponible ou retourne une réponse inexploitable, la finalisation échoue sans rendre le fichier téléchargeable. L’API exige `CLAMAV_HOST` quand le stockage S3 est configuré. Le service ClamAV est isolé dans le profil Docker `storage`; son port n’est publié que sur loopback dans `compose.yaml` et reste privé au réseau Sentinel dans `compose.sentinel.yaml`. Le tag de l’image est `clamav/clamav:1.5`, recommandé comme tag de fonctionnalité par la documentation ClamAV; cette image nécessite une mémoire importante. Aucun scanner n’a été démarré et aucun fichier n’a été envoyé pendant ce travail. La configuration ClamAV, la signature EICAR en recette locale et la politique de conservation/purge restent à vérifier. La réconciliation report-only nécessite un essai avec un stockage et une base de développement.

### Socle technique : correctifs des dépendances

L’audit du lockfile identifiait quatre avis (deux hauts sur `multer`, deux modérés sur `js-yaml`). Des overrides compatibles avec les plages déclarées par NestJS 11 et Swagger épinglent les versions corrigées `multer` 2.5.0 et `js-yaml` 5.5.0. L’audit npm du lockfile retourne désormais zéro vulnérabilité. Un `npm ci` propre dans Docker a installé 271 paquets et signalé zéro vulnérabilité; le build de production des contrats, de l’API et du Web passe. Aucun test n’a été exécuté.

### INT-02 — première tranche d’export tenant

L’API ajoute `GET /api/v1/exports/tenant`, réservé à un administrateur tenant ayant l’accès à tous les sites et une adhésion active. L’archive ZIP contient les tables métier `app` portant une clé tenant en JSONL, les tables étant ordonnées par dépendances FK et chaque flux par clé primaire; l’export échoue explicitement si une table n’a pas de clé primaire. Le manifeste version 10 décrit les colonnes, valeurs par défaut, colonnes générées et colonnes d’identité, contraintes primaires/étrangères/uniques/CHECK/exclusion, index uniques, triggers et empreintes SHA-256 de leurs fonctions, politiques RLS et état RLS, métadonnées de l’organisation et membres avec rôles/périmètres/état actif/révision, ainsi que les pièces jointes prêtes depuis le stockage privé. L’export refuse de figer un tenant avec un transfert encore `pending` ou une pièce `ready` sans objet de stockage. La migration `069_tenant_export_scope.sql` établit les fonctions d’autorisation et d’export des membres; la migration `070_tenant_export_membership_state.sql` ajoute état actif et révision puis exige l’adhésion active pour autoriser l’export. Elles ne sont pas appliquées. La génération utilise une transaction `REPEATABLE READ` et `row_security=off` : PostgreSQL fait échouer l’opération si la RLS masquerait des lignes, afin d’éviter une archive silencieusement partielle. La génération refuse également si une table n’est pas lisible et vérifie taille et SHA-256 des fichiers pendant leur lecture. L’interface authentifiée expose le téléchargement aux responsables et le proxy conserve le type MIME et le nom de fichier tout en diffusant le flux. Aucun fichier fictif ni enregistrement n’est ajouté.

Cette tranche ne suffit pas à valider INT-02 : l’import réciproque, l’interface d’import et la résolution des identités/clés étrangères restent à réaliser. Les triggers d’historique réattribuent des événements à l’acteur d’import; leur traitement fidèle et explicite est un prérequis de l’import et aucun rejeu brut ne doit les contourner. Migration et recette sur PostgreSQL et objet S3 restent nécessaires; les exports Excel/Word/PDF sont aussi ouverts. Le build API passe sous Node 18; le build Web exige Node ≥20.9 et n’a pas pu être exécuté dans l’environnement Node 18. Aucune migration ni base active n’a été touchée.

Un inspecteur hors ligne `npm run export:inspect -- <archive.zip>` accepte les formats v9 et v10 et vérifie chemins/entrées ZIP, limites de taille, encodage/JSONL, correspondance des colonnes au manifeste (avec projection documentée des clés privées des pièces jointes), cohérence du tenant, références d’identité, unicité des clés primaires/uniques, résolution des clés étrangères, manifeste des tables et correspondance des pièces `ready` aux fichiers. Le format v10 ajoute, pour chaque trigger, l’identité et le propriétaire de sa fonction, son mode `SECURITY DEFINER` et l’empreinte SHA-256 de sa définition. Le précontrôle de restauration exige désormais v10 et compare ces empreintes avec les fonctions présentes sur la cible; un export v9 reste inspectable mais ne peut pas passer ce précontrôle. Cela détecte le changement du corps d’une fonction même si le nom et la définition du trigger n’ont pas changé. L’inspecteur expose les correspondances de sites/membres, les références d’identité par table/colonne/membre et les références directes de site, chacune avec son nombre d’occurrences et son lien vers le membre/site cible de même identifiant, colonnes insérables/calculées/identity, règles de reconstruction des clés privées des pièces jointes, ordre d’insertion, cycles FK et triggers actifs. Il n’ouvre aucune connexion et n’écrit rien en base. L’import et une stratégie fidèle de rejeu de ces triggers/historiques ne sont toujours pas implémentés; `restoreReady` reste obligatoirement faux. Le suivi en mémoire est plafonné à un million de tuples.

`npm run export:plan -- <archive.zip> <tenant-uuid>` ajoute un précontrôle avec la configuration locale `.env.sentinel`. Il refuse les URLs hors réseau local, exige le rôle restreint `sentinelle_app`, démarre une transaction `READ ONLY`, active `row_security=off` pour faire échouer le contrôle si la RLS masque des lignes, exige l’administrateur local complet, compare les métadonnées du tenant (y compris sa date de création), membres (y compris le nom et l’état complet), colonnes, contraintes primaires/étrangères/uniques/CHECK/exclusion, définitions d’index uniques, triggers et empreintes des fonctions qui les exécutent, politiques et état RLS, puis distingue les lignes déjà identiques des collisions de clé primaire ou UNIQUE. Les correspondances membres/sites sont explicites et les membres absents ou dont le nom, le rôle, le périmètre, l’état actif ou la révision diffère, ainsi que les sites absents ou dont le nom/pays diffère, sont signalés. Les index simples `NULLS NOT DISTINCT` sont comparés avec `IS NOT DISTINCT FROM`. Pour les index uniques partiels ou à expressions valides, des tables temporaires copient les index PostgreSQL correspondants; les lignes existantes du tenant puis les lignes candidates y sont insérées afin que PostgreSQL évalue lui-même prédicats, expressions, collations et opérateurs. Ces écritures temporaires restent dans la transaction en lecture seule et disparaissent à sa fermeture. Les index invalides/non prêts et ceux dépendant de `object_key`, absent de l’archive pour les objets privés, restent explicitement bloquants. Le précontrôle marque aussi les membres dont l’UUID existe mais dont le nom, le rôle, le périmètre, l’état ou la révision diffère comme `mismatch` dans les correspondances de membres et de références; il fait de même pour les sites dont le nom ou le pays diffère. Ces références sont exclues des mappings vérifiés. Le rapport expose maintenant un blocker structuré par trigger actif (`table`, nom, définition, état et fonction empreinte) afin de déterminer et revoir une stratégie de rejeu pour chacun; cette liste reste bloquante et ne constitue pas une implémentation du rejeu. Pour chaque clé étrangère métier entre tables exportées, le précontrôle compte les références déjà présentes sur la cible et celles résolues par une ligne prévue de l’archive; une différence de schéma parent empêche de confirmer cette résolution. Les cycles FK sont décrits contrainte par contrainte : un cycle entièrement différable est admissible si le futur import exécute `SET CONSTRAINTS ALL DEFERRED`; les contraintes non différables du cycle bloquent le précontrôle. La sortie garde `restoreReady:false`, car l’import n’existe pas. Cette commande exige une archive v10, ne restaure aucune ligne et n’a pas encore été exécutée; les migrations 069–070 et une cible locale dédiée sont des prérequis.


### SOC-12 — registre d’équipements

Registre site par site avec propriétaire habilité, criticité, traçabilité append-only des événements d’entretien/contrôle et échéances. L’écran permet inventaire, recherche, historique et preuves privées. Les rappels au responsable sont calculés à la consultation dans le centre de notifications, 30 jours avant et après échéance; l’accusé de lecture est lié à l’événement et à sa date d’échéance. Migrations `085`–`087`, ainsi que `110_safety_ppe_attachments.sql`, sont appliquées dans la base isolée; aucune donnée métier n’y est présente. Le build de production Docker contrats/API/Web passe. Recette RLS sous rôle applicatif, stockage/antivirus et navigateur restent ouvertes; SOC-12 n’est pas validée.


### SOC-13 — enquêtes de satisfaction

Parcours client et collaborateur, questionnaire immuable, liens anonymes à usage unique et agrégats à partir de cinq réponses. Le verrou partagé de l’enquête sérialise l’envoi avec sa clôture : aucune réponse n’est acceptée après la clôture validée. Le responsable peut créer, distribuer et clôturer une enquête. Le formulaire répond sans session utilisateur; les réponses ne peuvent pas être lues directement via le rôle applicatif. Migration `088` appliquée dans `sentinel-test-postgres`, sans création d’enquête ni de réponse. La recette sécurité/confidentialité, PostgreSQL avec rôle applicatif et navigateur reste à faire; SOC-13 demeure non validée.


### SOC-11 — preuves binaires d’évaluation fournisseur

Les évaluations fournisseur acceptent maintenant des pièces privées via le stockage sécurisé existant. L’évaluateur dispose d’une fenêtre de dépôt d’une heure; les responsables du site consultent ensuite l’historique. Le contrôle antivirus et l’intégrité des fichiers sont hérités du socle. Les migrations `089` et `090` ajoutent les pièces et le lien facultatif à un audit terminé avec rapport finalisé du même site. La migration `091_supplier_complaint_links.sql` relie les réclamations du workflow incidents/NC à un fournisseur du même site; elles sont listées depuis la fiche fournisseur et gardent le traitement existant (analyse, actions, efficacité). Le lien ne peut pas être modifié et bloque le reclassement du tiers. Les migrations `089`–`091` sont appliquées dans `sentinel-test-postgres`, sans donnée métier; la recette métier, rôle applicatif, stockage/antivirus et navigateur reste ouverte.


### SOC-11 — rattachement à un audit finalisé

La migration `090_supplier_evaluation_audit_link.sql` ajoute une référence facultative vers un audit opérationnel terminé avec rapport finalisé sur le même site. La contrainte étrangère contrôle tenant et site; un trigger refuse les références vers un audit non terminé ou dépourvu de rapport. L’API vérifie le lien avant insertion et l’écran ne propose que les rapports finalisés du site, tout en gardant un champ distinct pour les références externes. Migration appliquée dans `sentinel-test-postgres`; la recette de bout en bout reste ouverte.


### SOC-11 — réclamations fournisseurs dans le workflow commun

La migration `091_supplier_complaint_links.sql` ajoute un lien facultatif entre une réclamation du registre incidents/NC et un fournisseur existant du même site. Le serveur vérifie le type de signalement et le périmètre; un déclencheur SQL impose les mêmes règles, rend l’association immuable et empêche de reclasser un tiers encore lié à des évaluations ou réclamations. Le formulaire propose les fournisseurs du site aux responsables habilités. La fiche fournisseur liste les réclamations liées et permet d’ouvrir leur dossier existant, avec historique, pièces, actions correctives et contrôle d’efficacité. Migration appliquée dans la base isolée; recette PostgreSQL/RLS et navigateur à réaliser.


### SOC-10 — évaluation de l’efficacité d’une formation

La migration `092_competency_training_effectiveness.sql` relie une évaluation append-only à une formation antérieure de même compétence, du même membre et du même site. Le résultat d’efficacité est structuré (efficace, partielle, inefficace), et la base garantit la cohérence de la référence, l’ordre chronologique et une seule évaluation d’efficacité par formation. Le formulaire propose les formations terminées du membre et conserve la conclusion et la preuve de l’évaluation. Migration appliquée dans la base isolée; recette PostgreSQL/RLS et navigateur à réaliser.

### ENV-03 — registre des permis environnementaux

Le registre par site conserve l’autorisation, l’émetteur, la juridiction, le responsable et la preuve. Les renouvellements ajoutent des versions immuables reliées au permis remplacé; les rappels d’échéance sont limités au permis courant et adressés à son responsable dans les 30 jours ou après expiration. La boîte de notifications en conserve l’accusé et ouvre le permis concerné. Migration `093_environmental_permits.sql` préparée sans exécution; recette PostgreSQL/RLS et navigateur à effectuer.

### ENV-01 — analyse des aspects et impacts

Le registre relie activité, aspect, impact, étape de cycle de vie et conditions normales, anormales ou d’urgence. Gravité et fréquence/probabilité sont notées de 1 à 5, le score est calculé en base et chaque fiche explicite son seuil; l’existence d’une obligation légale rend l’aspect significatif. Les révisions append-only préservent les anciennes évaluations. Migration `094_environmental_aspects.sql` préparée sans exécution; recette PostgreSQL/RLS, navigateur et validation du barème par le métier restent à faire.

### ENV-02 — suivi des performances et situations environnementales

Le journal append-only enregistre les consommations, émissions, déchets avec référence de bordereau et situations d’urgence avec description et réponse. Les unités et périodes sont explicites; l’application n’additionne pas des grandeurs hétérogènes. Le calcul CO₂e est optionnel et n’est disponible qu’avec un facteur d’émission et sa source renseignés. Les urgences peuvent être reliées à un aspect courant du site. Migration `095_environmental_monitoring.sql` préparée sans exécution; recette PostgreSQL/RLS et navigateur à effectuer.

### SST-01 — évaluation des risques professionnels

Le registre commun demande pour les nouveaux risques SST l’unité de travail, le poste, la situation dangereuse et les personnes exposées. Il conserve les cotations et mesures de prévention existantes, et l’écran ISO 45001 édite un document imprimable fondé sur les fiches non archivées. Les fiches plus anciennes sont conservées et peuvent être complétées à leur réévaluation. Migration `096_safety_risk_work_context.sql` préparée sans exécution; recette PostgreSQL/navigateur et validation métier du DUERP restent ouvertes.

### SST-02 — accidents, arbre des causes et indicateurs

Les déclarations incident/presque-accident peuvent être marquées SST et classées (premiers soins, soins médicaux, arrêt, décès), avec unité de travail, personnes touchées et jours perdus. L’analyse offre un arbre hiérarchique sans cycle, requis avant le plan d’actions. Un registre mensuel append-only des heures travaillées fonde les TF/TG; les taux restent indisponibles lorsqu’un mois de la période est manquant. Les agrégats ignorent les signalements SST encore au statut initial « reported » et incluent ceux passés en analyse ou dans une étape ultérieure. Migrations `097_safety_report_fields.sql` à `099_safety_cause_tree.sql` préparées sans exécution; recette PostgreSQL/RLS, navigateur et validation des formules restent ouvertes.

### SST-03 — permis de travail (premier sous-parcours)

Registre des permis pour travaux à chaud, espace confiné, électricité, hauteur, excavation et autres travaux. Dossier avec entreprise extérieure, intervenants, superviseur, horaires, dangers, protections/EPI et plan d’urgence. Les décisions sont versionnées sans écrasement et l’autorisation doit venir d’une autre personne que l’auteur du brouillon. Migration `100_safety_work_permits.sql` préparée sans application; recette base/navigateur ouverte. Visites, EPI, santé, FDS, urgences et participation ne sont pas encore couverts.

### SST-03 — accueil des entreprises extérieures et visiteurs

Ajout d’un planning par site avec entreprise, visiteur, hôte habilité, objet, consignes d’urgence et créneau. Les heures d’entrée/sortie sont générées par le serveur; la base journalise chaque transition sans modification de l’historique et impose l’accusé de communication des consignes avant l’entrée. Migration `101_safety_visitors.sql` préparée, non appliquée. La qualification des entreprises et les autres volets SST-03 restent ouverts.

### SST-03 — attribution et inspection des EPI

Le registre par site suit le porteur, l’identifiant de l’EPI, sa référence normative, sa mise à disposition et l’échéance d’inspection. Les inspections, retours et retraits sont conservés dans une chaîne append-only; un EPI non conforme est retiré des affectations actives. La base sérialise les attributions concurrentes d’une même étiquette. La migration `102_safety_ppe.sql` ajoute le registre et `108_safety_register_reminder_receipts.sql` les rappels d’inspection append-only. La migration `110_safety_ppe_attachments.sql` relie des pièces binaires privées à chaque opération; les contrôles d’accès suivent le porteur et le site, et l’association n’altère pas l’historique métier. Le code des migrations est présent; recette PostgreSQL sous rôle applicatif et navigateur reste nécessaire.

### SST-03 — registre des fiches de données de sécurité

Les dossiers produit/FDS relient une version précise du circuit documentaire avec fournisseur, emplacement, dangers, responsable et prochaine revue. Les révisions sont append-only et l’écran signale les échéances à 30 jours ou dépassées. La migration `103_safety_sds.sql` n’est pas appliquée. Aucun document FDS n’est préchargé.

### SST-03 — exercices d’urgence et comptes rendus

Planification par site avec scénario et objectifs, compte rendu avec date, participants, atteinte des objectifs, temps d’évacuation et constats. Les versions de plan et réalisation sont immuables; une action corrective éventuelle est créée atomiquement dans le plan commun, avec lien vers l’exercice. Migration `104_safety_emergency_exercises.sql` préparée, non appliquée.

### SST-03 — participation et remontées terrain

Un canal nominatif permet aux membres de déclarer des dangers ou propositions; l’auteur suit sa saisie et seuls les responsables habilités du site traitent les dossiers. Les autres lecteurs ne voient pas les saisines d’autrui. Une réponse peut créer une action commune dans la même transaction. Migration `105_safety_participation.sql` préparée, non appliquée; le parcours n’est pas anonyme.

### SST-03 — évaluation des entreprises extérieures

Registre versionné des prestataires, périmètre, risque, assurance, qualification sécurité et preuve documentaire. L’évaluation initiale reste en attente; toute décision requiert un responsable indépendant et un motif. Les nouvelles visites SST sélectionnent une entreprise approuvée/conditionnelle avec assurance valide pendant le créneau et conservent son lien. Migration `106_safety_contractors.sql` non appliquée; les anciennes visites sans lien ne sont pas modifiées.

### SST-03 — santé au travail et confidentialité des aptitudes

Planification administrative par un responsable et publication d’un résultat limité au statut d’aptitude et sa validité, sans diagnostic ni note clinique. Les résultats sont séparés du planning et leur RLS limite la lecture au salarié et au professionnel désigné; l’employeur ne reçoit que l’état administratif du rendez-vous. Le professionnel exige une habilitation active « Médecine du travail » dans le registre des compétences. Migration `107_safety_health_visits.sql` préparée, non appliquée; tests d’accès négatif et validation métier restent à réaliser.


## Rappels SST des échéances individuelles

Le centre de notifications calcule désormais les échéances de révision FDS (30 jours avant et après échéance, au propriétaire), d’assurance sous-traitant (au responsable, seulement pour un dossier courant approuvé ou conditionnel) et de contrôle EPI (au porteur, tant que l’EPI est attribué). Les accusés sont append-only et liés au type, à l’enregistrement, au destinataire et à la date d’échéance; une nouvelle échéance peut donc ressortir. L’ouverture conduit au registre SST correspondant. Les rendez-vous et résultats de santé au travail sont volontairement exclus des notifications communes afin que les responsables ne reçoivent aucun signal sur des résultats médicaux. Migration `108_safety_register_reminder_receipts.sql` préparée, non exécutée. Compilation et recette PostgreSQL/RLS/navigateur restent à effectuer.

### SST-03 — notification de remontée immédiate

Une remontée SST marquée immédiate produit une alerte interne sans contenu sensible, adressée aux seuls managers/admins ayant accès au site, hors déclarant. L’alerte suit la révision du signalement et sort de la boîte quand elle est remplacée; l’accusé de lecture est protégé. L’ouverture conduit au registre avec les protections RLS du dossier. L’écran rappelle que ce canal interne ne remplace pas les consignes locales ou les secours. Migration `109_safety_participation_urgent_notifications.sql` préparée, non exécutée; recette d’isolation et navigateur restent ouvertes.

Le flux de participation SST a été étendu pour avertir le déclarant lorsqu’un responsable répond. La revue du SQL a aussi corrigé la condition qui aurait bloqué les déclarants lecteurs lors de l’émission d’une alerte immédiate; l’insertion est vérifiée à partir du rôle du destinataire et de son droit de site. Les avis restent génériques, privés au destinataire et valides seulement pour la révision courante. Migration 109 amendée, non appliquée; recette sous vrais rôles PostgreSQL requise.


Le contrôle d’habilitation des professionnels de santé retient maintenant uniquement la dernière inscription pour la compétence normalisée « Médecine du travail », à la fois lors de la planification et au dépôt du résultat. Une ancienne autorisation encore dans ses dates ne subsiste pas après son remplacement par une version plus récente. Migration 107 ajustée, non appliquée; recette SQL/RLS toujours requise.
Le résultat d’aptitude revalide également l’accès du professionnel au site au moment de l’examen; retirer son habilitation de site après planification empêche une saisie ultérieure. Migration 107 ajustée, non exécutée.

### Permis de travail SST — invariance et échéance

La base empêche maintenant une révision d’autorisation/clôture/annulation de modifier le contenu opérationnel du permis. Une autorisation est refusée après la fin de validité, vérifiée à l’horloge PostgreSQL et dans l’API. Migration `100_safety_work_permits.sql` ajustée, non exécutée; recette de transition nécessaire.

### Entreprises extérieures SST — décision sur dossier figé

L’approbation ou la suspension d’un sous-traitant ne peut plus modifier les données opérationnelles du dossier soumis; le déclencheur compare la nouvelle version à la version pending précédente. Une correction/renouvellement doit créer une nouvelle version en attente d’un avis indépendant. Migration `106_safety_contractors.sql` ajustée, non appliquée; recette SQL/API nécessaire.

### Ergonomie des opérations SST

Les contrôles et retours EPI ainsi que les décisions de permis utilisent maintenant des formulaires intégrés avec champs obligatoires, dates et observations relisibles avant envoi. Les données transmises et les règles métier ne changent pas. Typecheck Web validé; recette navigateur des migrations SST reste à effectuer.

### Formulaires de transition SST

Les transitions du registre visiteurs (accueil sécurité/entrée, sortie et annulation) utilisent un formulaire intégré et conservent le motif ou les observations requis. Le typecheck Web passe; aucune migration ni donnée de visite n’a été ajoutée.

### Annulation des exercices SST

L’annulation d’un exercice demande maintenant son motif dans un formulaire intégré. Les parcours visiteurs, permis, EPI et exercices ne reposent plus sur des boîtes `prompt` pour leurs transitions; typecheck Web validé. Les recettes navigateur et SQL restent nécessaires.

### Revue de sécurité — accusés de notifications SST

La garde de la migration 109 compare maintenant aussi le type de notification lors de l’acquittement; le destinataire ne peut pas réécrire `kind` en même temps que `read_at`. Migration toujours préparée sans application. Compilation API en cours; recette SQL négative à exécuter en base de développement.

### Annulation des rendez-vous SST

Le formulaire d’annulation utilise maintenant des motifs administratifs contrôlés et libellés en français, conformes aux valeurs acceptées par l’API; la saisie libre codée en anglais a été retirée. Typecheck Web validé. Aucune donnée médicale ou migration n’a été touchée.

### Décisions sur les entreprises extérieures SST

L’approbation, l’approbation conditionnelle et la suspension utilisent un formulaire avec motif requis; les conditions sont explicitement demandées pour une décision conditionnelle. Typecheck Web validé; la règle d’indépendance et le dossier figé restent imposés par l’API et la migration 106 non appliquée.

### Confidentialité des événements de santé au travail

La migration 107 borne maintenant `event_note` aux codes administratifs d’annulation; l’événement de réalisation doit garder une note vide. Les responsables qui lisent l’état administratif ne peuvent donc pas recevoir de texte médical libre par cette table. Migration non appliquée; recettes SQL/RLS à exécuter en développement.

### Garde des transitions — permis et visiteurs

Les permis SST doivent maintenant commencer comme brouillons initiaux; toute autorisation/clôture/annulation exige un motif non vide. Les transitions d’entrée/sortie/annulation des visites refusent également un motif vide au niveau SQL. Migrations 100–101 amendées avant application; compilation API en cours et recette directe des contraintes à faire en développement.

### Garde SQL des comptes rendus d’exercice SST

La migration 104 impose maintenant que la réalisation ne précède pas le jour planifié. Une action corrective liée doit être d’origine « Exercice SST », relever du même site, avoir un responsable toujours habilité et une échéance au jour de l’exercice ou après. La migration n’est pas appliquée; recette SQL de contournement à réaliser.

### Validation SQL de l’arbre des causes SST

La migration 099 valide désormais côté PostgreSQL la forme des nœuds, l’unicité des identifiants, la racine unique, la présence des parents et l’absence de cycles/déconnexions, en plus de la limite de 40 causes. L’invariant ne dépend plus uniquement de la validation API. Migration non appliquée; recettes SQL/RLS à effectuer en développement.

### Chargement concurrent des versions documentaires SST

Les formulaires FDS et entreprises extérieures ignorent désormais les réponses tardives lorsqu’un autre document a été sélectionné entre-temps. Le sélecteur ne peut ainsi plus associer une version chargée pour l’ancien choix au nouveau document. Typecheck Web validé; aucune donnée ni migration modifiée.

### Recherche et pagination des registres SST

Les listes FDS et entreprises extérieures proposent maintenant une recherche serveur et des pages de 25 dossiers; l’API borne la taille de page et renvoie le total utile à la navigation. Les indicateurs globaux du registre des entreprises restent calculés sur tout le site. Builds API/Web et contrôle de patch en cours.

### Navigation des registres EPI et participation SST

Les listes d’opérations EPI et de signalements SST proposent maintenant recherche serveur et pagination de 25 enregistrements. Le total et le nombre de dossiers courants sont séparés; la visibilité des signalements reste soumise à la RLS existante. Build API, typecheck Web et contrôle de patch validés.

### Navigation des exercices et rendez-vous SST

Les exercices d’urgence et le planning de santé au travail sont paginés par 25 avec recherche serveur. La recherche santé ne porte que sur les noms et dates; les champs d’aptitude restent hors de la recherche et les règles RLS ne changent pas. Build API, typecheck Web et contrôle de patch validés.

### Navigation des visites et permis SST

Les registres de visites et permis disposent d’une recherche serveur et d’une pagination de 25 lignes, avec total filtré. La recherche des visites exclut les consignes d’urgence; celle des permis exclut les dangers, mesures et plans d’urgence. Builds API/Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Historique paginé des heures SST

Le registre des relevés mensuels utilise maintenant une pagination API de 25 lignes et un total exact, enlevant la troncature silencieuse à 500 relevés. Les filtres site/période et les calculs des indicateurs restent identiques. Builds API/Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Navigation des enquêtes de satisfaction

La liste des enquêtes n’est plus plafonnée à 100 : elle propose recherche serveur sur titre/type/état, pagination par 25 et total exact. Les résultats anonymes et leurs règles de seuil ne changent pas. Builds API/Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Sélecteurs de liens anticorruption

Les formulaires de tiers et de contrôles anticorruption peuvent désormais rechercher les tiers et risques de corruption du site dans le serveur. Cela permet de sélectionner une fiche au-delà des 100 résultats les plus récents sans élargir le périmètre d’accès. Typecheck Web, build API et contrôle de patch validés; aucune donnée ni migration modifiée.

### Recherche élargie des liens anticorruption

Les sélecteurs de tiers et de risques liés interrogent maintenant les fiches correspondantes par recherche serveur; les anciennes fiches au-delà des 100 plus récentes sont accessibles en affinant le titre. La sélection reste limitée au site et aux risques de corruption. Typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Version Node de développement

Ajout de `.nvmrc` à la version minimale Node 22.14 exigée par le workspace et ajout de l’instruction `nvm use` au démarrage local. Le build complet contrats/API/Web passe sous Node 22.23.4; Node 18 de l’environnement échoue comme prévu sur Next.js. Aucun test ou accès base effectué.

### Sélecteurs anticorruption et changement de site

Un changement de site vide immédiatement les résultats et les recherches des sélecteurs de tiers/risques avant leur rechargement. Le contrôle API du site reste la validation finale. Typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Contrat de création des enquêtes

Le DTO de création satisfaction partage maintenant uniquement le site et le type avec le filtre de liste; les paramètres de recherche et pagination restent propres à GET. Le build API et le contrôle de patch passent. Aucune donnée ni migration modifiée.

### Pagination de la cartographie des processus

La cartographie visuelle accepte maintenant l’offset et expose une navigation de 100 processus par page. Le graphe précise que seules les interactions entre processus visibles sur la page sont tracées; la liste tabulaire et le détail conservent l’accès complet. Build API, typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Navigation des échéances d’indicateurs de processus

La synthèse des mesures échues ne se limite plus aux 500 premières : total exact et pagination serveur de 25 entrées ajoutés, avec filtres du site conservés. Build API, typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Recherche des éléments liés aux processus

Les formulaires peuvent rechercher par titre les risques/documents du site et les processus actifs cibles, au lieu de dépendre des 100 premières fiches. Les contrôles API de site et de liaison demeurent appliqués. Build API, typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Navigation du registre des aspects environnementaux

L’interface consomme maintenant la pagination API de 25 aspects au lieu de charger les 100 premiers; total et compteurs restent calculés sur la recherche complète. Build API, typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Pagination de l’inventaire des équipements

L’écran utilise désormais les pages API de 25 équipements et conserve le total filtré; recherche, changement de site et création replacent la liste en première page. Build API, typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Pagination des permis environnementaux

L’inventaire des autorisations consomme les pages API de 25 permis; les compteurs restent établis sur tous les résultats filtrés. Changement de site/recherche et ouverture d’un permis initial replacent la liste en première page. Typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Navigation du suivi environnemental

Le registre des relevés est paginé par 25 résultats avec un total filtré distinct des compteurs du site; le sélecteur d’aspects liés aux urgences propose une recherche serveur pour accéder aux fiches anciennes. Build complet contrats/API/Web sous Node 22 et contrôle de patch validés; aucune donnée ni migration modifiée.

### Pagination des compétences et recherche des formations associées

L’historique des compétences et habilitations consomme maintenant les pages API de 25 dossiers. Le formulaire d’évaluation peut rechercher parmi les formations du membre sélectionné, au lieu de se limiter aux 100 plus récentes. Typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Pagination des diagnostics HLS

La liste des diagnostics HLS utilise les offsets déjà pris en charge par l’API, à raison de 25 fiches par page. Le changement de site revient à la première page; la consultation d’un diagnostic reste affichée lors de la navigation. Typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Recherche des preuves documentaires SST

Les formulaires d’évaluation des entreprises extérieures et des FDS recherchent maintenant les documents du site par code ou intitulé au lieu de charger les 100 premiers à l’ouverture de l’écran. La preuve déjà liée reste sélectionnable lors d’une révision même si elle ne correspond pas à la recherche courante. Typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Chargement complet des missions du programme annuel

Le sélecteur des missions réelles du programme annuel parcourt maintenant toutes les pages annoncées par le registre au lieu de s’arrêter à 200 audits. Il détecte un total modifié ou une page vide en cours de lecture et demande un nouvel essai plutôt que d’enregistrer une sélection incomplète. Typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Recherche des références fournisseurs

Les formulaires d’évaluation qualité fournisseur et de réclamation permettent de rechercher les audits finalisés, les réclamations du fournisseur et les fournisseurs du site par texte; l’API applique la recherche avant de retourner les 100 options. Le changement de site vide la recherche des fournisseurs. Typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Paramètres de l’export du document unique

L’appel d’export DU ne transmet plus `limit` et `offset`, paramètres absents du DTO de cette route et rejetés par la validation stricte de l’API. Les filtres site et catégorie restent appliqués; le plafond serveur de 10 000 risques conserve son erreur explicite. Typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Sélection des sites dans l’administration plateforme

Les sites d’une entreprise sont maintenant présentés par pages de 25 dans les formulaires d’habilitation; les sélections restent conservées en naviguant et les droits déjà attribués sont repris lors d’une modification. L’interface applique la limite de 500 sites explicites de l’API et indique l’option « tous les sites » pour les plus grands périmètres. Typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Pagination des aspects dans le formulaire d’urgence

Le sélecteur d’aspect environnemental lié à un incident parcourt maintenant les pages API de 100 résultats, avec total et recherche conservée. Le choix courant reste sélectionné en naviguant ou en affinant la recherche; les aspects ne sont chargés que lorsque le formulaire d’urgence est ouvert. Typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### Pagination des références de formation et de contrôle

Le formulaire d’évaluation des compétences parcourt les formations antérieures du membre par pages de 25; le formulaire de contrôle anticorruption parcourt les risques liés par pages de 25. La recherche, le total et la sélection déjà faite sont conservés lors de la navigation. Typecheck Web et contrôle de patch validés; aucune donnée ni migration modifiée.

### État de complétude des EPI

Le rappel d’inspection EPI et son reçu immuable sont implémentés dans la migration `108_safety_register_reminder_receipts.sql` et le centre de notifications. Les preuves binaires privées par opération sont reliées par la migration `110_safety_ppe_attachments.sql` et l’interface les expose dans l’historique. L’interface ne charge maintenant la liste de fichiers que pour l’opération développée, au lieu de déclencher une requête pour chaque ligne affichée. La recette navigateur, stockage privé et droits sous rôle applicatif reste à faire; aucune donnée n’a été ajoutée.

### Validation de la prochaine échéance EPI

Avant d’enregistrer une inspection, l’API vérifie que l’échéance courante ou nouvelle ne précède pas la date de contrôle. Une ancienne échéance dépassée sans nouvelle date produit désormais une erreur métier explicite plutôt qu’une erreur SQL générique. Typecheck API et contrôle de patch validés; aucune donnée ni migration modifiée.

### Date des évaluations de santé au travail

Le service et le garde-fou d’insertion de la migration `107_safety_health_visits.sql` refusent maintenant un statut d’aptitude daté dans le futur. Le contrôle SQL utilise la date UTC de la base; aucun résultat clinique ou motif médical n’est introduit. Typecheck API et contrôle de patch validés; migration non appliquée.

### Lecture individuelle du registre EPI

La liste EPI n’exige plus le rôle responsable avant lecture. Les politiques RLS exposent au porteur ses propres fiches et aux responsables habilités le registre du site; les créations, inspections, retours et retraits restent protégés par le contrôle responsable. Typecheck API et contrôle de patch validés; migration 102 non appliquée.

### Chargement des preuves à la demande

Dans les historiques EPI, essais anticorruption et commentaires, les panneaux de pièces jointes ne se montent qu’après une action explicite. Cela évite une requête de liste par élément affiché. La pagination et la fermeture du dialogue de commentaires sont suspendues pendant un transfert afin de ne pas interrompre le formulaire d’envoi. L’API des commentaires de dossier rejette maintenant explicitement l’auto-mention, comme celle des actions, au lieu de la supprimer silencieusement. Typecheck contrats/API/Web validé; aucune donnée ou migration modifiée. La recette navigateur reste ouverte.

### ALIM-01 — descriptions des produits et diagrammes de fabrication

La première tranche du module ISO 22000 ajoute le registre par site des produits, de leur composition/caractéristiques, de l’utilisation prévue, des consommateurs visés, des allergènes, du conditionnement, des conditions de stockage et de la durée de conservation. Le diagramme de fabrication est représenté par une séquence ordonnée d’étapes, bornée en taille et longueur côté API et base. Les fiches sont append-only : une révision crée une nouvelle version liée à la précédente, avec code conservé, responsable habilité et historique consultable. La migration `115_food_safety_team.sql` ajoute une équipe par site (responsable, membres, experts et suppléants), vérifie l’accès des membres au site, limite à un seul responsable actif et conserve chaque modification avec motif dans un historique immuable. Les lecteurs autorisés du site peuvent consulter; seules les personnes ayant un rôle d’écriture peuvent constituer l’équipe ou réviser les produits. Aucun produit ni membre fictif n’est préchargé. Le build de production Docker des contrats, de l’API et du Web passe; les migrations `114_food_safety_products.sql` et `115_food_safety_team.sql` ne sont pas appliquées et la recette PostgreSQL/RLS/navigateur reste à effectuer. La validation terrain des diagrammes, le plan HACCP, l’analyse des dangers et la validation des PRP/PRPo/CCP restent à faire; ALIM-01 demeure partiellement couvert et non validé.

### ALIM-02 — registre initial des dangers et mesures de maîtrise

Ajout d’un registre par produit et étape du diagramme avec danger biologique, chimique, physique ou allergène; cause/source; gravité et probabilité de 1 à 5; score brut calculé (produit des deux notes); classement proposé PRP/PRPo/CCP; mesure, justification, responsable habilité et champs de surveillance, correction, vérification, limite critique ou critère d’action lorsque requis. Le score est indicatif : aucun seuil automatique ne déclare un danger acceptable ou critique et l’application ne décide pas à la place de l’équipe HACCP. Les fiches sont append-only, révisables avec historique, liées à la version du produit et à une étape capturée; une proposition peut être validée ou retournée avec motif par un responsable du site distinct de son auteur. Les API et contrôles RLS imposent l’accès site, l’indépendance du réviseur, l’unicité de la décision et l’immuabilité du registre. L’interface est reliée à la fiche produit; l’ajout est limité au produit courant. La migration `116_food_safety_hazards.sql` est préparée, non appliquée. Build Docker de production contrats/API/Web requis après intégration. Aucun enregistrement n’est ajouté. Reste à valider le référentiel et les critères HACCP avec l’équipe et les exigences applicables, puis à traiter les dangers significatifs, preuves, alertes de dépassement, vérification opérationnelle et recette sous PostgreSQL/RLS/navigateur; ALIM-02 reste partiellement couvert et non validé.

### ALIM-02 — pagination de la surveillance

Les mesures manuelles des PRPo/CCP sont maintenant consultables par pages de 25, avec total exact et ordre du plus récent au plus ancien. Le registre des dangers est paginé par 25 également; le total et la page proviennent du même instantané. Les sélecteurs de danger des plans laboratoire et des contrôles utilisent aussi cette API paginée avec recherche par code, description ou source; le formulaire de contrôle ne propose que les dangers validés. L’enregistrement d’une mesure reste indépendant de la page courante et recharge les relevés récents. Build contrats/API et build Web de production sous Node 22 validés; migration 116 non appliquée, recette PostgreSQL/RLS/navigateur à faire.

Complément surveillance : les PRPo/CCP courants approuvés peuvent recevoir des relevés manuels immuables. Une plage numérique explicite minimum/maximum dans le champ limite/critère est requise; le serveur calcule l’état, refuse les statuts incohérents et exige constat + correction en cas de dépassement. Les écarts sont signalés dans l’interface avec historique. Cette tranche ne lit pas de capteur et ne notifie pas par courriel/push; le déclenchement d’actions, l’escalade, la validation du format de limites et la recette restent ouverts. La migration 116 inclut ces objets mais n’est pas appliquée.

### ALIM-03 — traçabilité et exercices de retrait/rappel (première tranche)

Ajout d’un registre de lots par site et produit courant, avec dates, quantité, unité et chaîne de révisions immuable. Un lot disponible peut être révisé avec motif obligatoire; numéro de lot et produit sont conservés, les liens sont reportés à la nouvelle version avec un pointeur immuable vers la relation d’origine (`122_food_safety_lot_link_revisions.sql`, préparée et non appliquée), et l’historique complet des versions est consultable dans le panneau de traçabilité, et les dossiers déjà capturés conservent leurs anciennes références. Les lots non disponibles ne sont pas révisables et une version remplacée ne peut plus recevoir de changement de statut; le journal affiche chaque transition avec la révision concernée. La migration 118 refuse aussi les événements de statut sur une version remplacée. Les relations entre lots (matière entrante, transformation, sortie, expédition, retour) sont historisées; cycles interdits, liens intersites refusés et lecture amont/aval dédupliquée et bornée à 30 niveaux avec signalement d’un résultat partiel (2 000 relations maximum à l’affichage); la capture de rappel calcule une fermeture transitive dédupliquée complète, sans énumérer les chemins. Un dossier réel ou d’exercice capture au démarrage un périmètre immuable des lots connectés; son journal conserve identification, blocage, notification clients/autorités, récupération, destruction, notes et clôture. Les heures de démarrage et de chaque opération (y compris la clôture) sont imposées par PostgreSQL; le rôle applicatif ne peut pas fournir `occurred_at`. La durée est calculée entre démarrage serveur et clôture serveur; le dossier expose le temps et le périmètre, mais aucune performance de rappel n’est présumée. La migration 116 étendue ajoute ces tables, reste non appliquée. Les statuts de blocage/libération/destruction et alertes in-app sont ajoutés dans la migration 118 (préparée, non appliquée). Restent les documents/preuves, avis externes réels, tests temporels/volumétrie et exercice de réception en moins de 4 h. Aucun lot ou partenaire fictif n’est chargé.

### ALIM-04 — contrôles, laboratoire et programmes prérequis (première tranche)

Les contrôles de validation/vérification sont append-only, reliés à un danger courant validé et doivent être effectués par une personne différente de l’auteur de l’analyse. Les plans d’analyses décrivent produit, danger/lot éventuels, méthode, analyte, fréquence, responsable et critères d’acceptation numériques ou qualitatifs. Les résultats consignent l’échantillon, les dates, valeur ou résultat qualitatif, verdict, action en cas de non-conformité et référence de preuve; sur les plans numériques le verdict est recomposé côté base à partir de la plage. L’écran présente volume, nombre d’écarts, date du dernier résultat et historique chronologique; il ne calcule pas de conclusion réglementaire. Les programmes prérequis couvrent nettoyage-désinfection, nuisibles, hygiène, allergènes, food defense, food fraud et autres programmes, avec fréquence, procédure, responsable et journaux d’exécution immuables. Les pièces privées et la désactivation historisée des plans/programmes sont préparées dans les migrations 119 et 120, non appliquées; le changement de critères se fait en créant un nouveau plan. Restent les imports laboratoire/LIMS, capteurs, rappels planifiés, validation technique des méthodes et critères, ainsi que la recette des tendances et des contrôles concurrents. La migration `117_food_safety_assurance.sql` et les alertes internes de la migration 118 sont préparées mais non appliquées. Aucun résultat ni programme fictif n’est chargé.

### ALIM-03/04 — statut des lots et alertes internes

La migration `118_food_safety_alerts_and_lot_status.sql` ajoute un journal append-only des transitions de disposition des lots, avec garde-fou de transitions, contrôle d’acteur/site et exigence d’un rappel réel actif/périmètre enregistré pour le statut « rappelé ». L’ouverture d’un rappel réel marque les lots de son périmètre; un exercice ne modifie pas le stock. L’API et l’écran permettent le blocage, la libération et la mise au rebut avec motif, et les lectures de lots reflètent le dernier événement; le journal est consultable depuis la traçabilité du lot avec auteur, motif et horodatage serveur. Les dépassements de surveillance, résultats laboratoire non conformes et écarts aux prérequis génèrent une notification interne aux responsables du site, lisible/accusable par son destinataire et ouvrant le module alimentaire. Aucun courriel, résultat ni lot n’est généré fictivement. Migration préparée, non appliquée; la recette des transitions, de l’isolation RLS et des alertes reste à faire sur une base de développement. Build de production complet contrats/API/Web validé dans Docker Node 22; le build local hors conteneur reste indisponible avec Node 18.

### ALIM-04 — recherche et pagination des contrôles

Les plans d’analyses, programmes prérequis, contrôles de maîtrise et journaux d’exécution disposent maintenant d’une recherche texte commune, de totaux complets et de pages de 25 éléments. Les décomptes et pages partagent un instantané `REPEATABLE READ` afin d’éviter un total incohérent pendant la consultation. Build contrats/API et build de production Docker du Web validés; aucune donnée ajoutée, migration non appliquée. Les résultats labo sont maintenant servis par pages de 25, avec total exact et ordre par date de test décroissante; chaque fiche affiche le résultat, le constat d’écart, la correction, la référence de preuve et la personne ayant enregistré la saisie. Après un enregistrement antidaté, la vue revient aux plus récents sans supposer que la nouvelle ligne s’y trouve.

Les pièces privées existantes peuvent maintenant être associées aux contrôles, résultats labo et exécutions PRP, avec empreinte SHA-256, historique, autorisations par site et conservation de l’objet vérifié après retrait de l’association. L’interface ouvre le panneau de justificatifs sur chaque enregistrement. La migration `119_food_safety_evidence_attachments.sql` étend les clés étrangères de site et les fonctions RLS; elle est préparée mais non appliquée. Aucun document fictif n’est créé. Le stockage objet doit être configuré pour l’envoi; recette des accès lecteur/rédacteur, transitions et fichiers multipart à réaliser sur une base dédiée.

Les plans d’analyses et programmes PRP peuvent maintenant être désactivés avec un motif obligatoire. La désactivation est inscrite dans un journal immuable, conserve les mesures/résultats existants et refuse les nouvelles exécutions; le verrouillage du plan et le changement d’état en base rendent la transition concurrente atomique. Les paramètres des plans sont immuables; une nouvelle méthode, unité ou plage exige un nouveau plan, puis la désactivation motivée de l’ancien. Les fiches restent consultables avec leur statut. La migration `120_food_safety_plan_retirements.sql` est préparée, non appliquée. Aucun plan ni programme n’a été ajouté ou désactivé. À recetter : droits, double désactivation concurrente, création concurrente d’exécution et conservation des historiques.

Les résultats labo et exécutions PRP peuvent porter une prochaine échéance explicite. La boîte de notifications présente un rappel dans les 30 jours avant cette date au responsable du plan/programme; le rappel est acquittable et se renouvelle sur la prochaine exécution enregistrée. L’application ne déduit pas une cadence depuis le champ fréquence libre. La migration `121_food_safety_schedule_reminders.sql` est préparée, non appliquée; les rappels sont calculés à la consultation de la boîte de notifications (aucun worker ou courriel n’est configuré). La migration 118 corrige aussi la déclaration du destinataire utilisée par ses alertes internes. À recetter : fuseau UTC, date passée/à venir, acquittement, nouvelle exécution et site inter-tenant.

Les plans et programmes affichent aussi leur prochaine date à partir de la dernière exécution, avec un repère visuel en cas de retard. Cette vue et les notifications partagent le même choix de dernière exécution. Build contrats/API/Web validé; aucune migration appliquée ni donnée ajoutée.

Le dossier de retrait/rappel dispose d’un export imprimable/PDF avec son identifiant, statut, motif, responsable, chronomètre, périmètre amont/racine/aval et journal d’opérations. Il ne reconstruit pas le graphe : il exporte le périmètre figé lors de l’ouverture. L’export montre pour chaque lot l’identifiant de révision capturé, si cette version a depuis été remplacée, et le statut de cette version au moment de l’export. La liste des dossiers est recherchable (référence, motif, lot racine, code/nom du produit racine, statut), paginée par 25 avec total complet; le comptage et les lignes partagent réellement une transaction `REPEATABLE READ`. L’ajout d’opération verrouille le dossier jusqu’à l’écriture, pour séquencer les opérations concurrentes avec la clôture. Les liens du graphe sont maintenant copiés dans un scope immuable au démarrage (`123_food_safety_recall_link_scope.sql`, préparée et non appliquée), avec les identifiants des liens, versions source/cible et filiations de relations révisées; l’export imprime aussi ces arêtes et le journal associe chaque opération à la révision du lot concernée. Aucun envoi externe n’est déclenché. Build de production contrats/API/Web à vérifier; migrations 122–123 non appliquées et aucune donnée métier ajoutée.

Le chronomètre d’exercice s’actualise aussi pendant un dossier ouvert. La liste, le détail et le PDF indiquent l’objectif « moins de 4 h »; il n’est déclaré atteint ou dépassé qu’après clôture, et un dossier ouvert ayant dépassé le seuil reste signalé comme ouvert. La durée d’un dossier clôturé est calculée sur les horodatages serveur; celle d’un dossier ouvert est une estimation de consultation. Cela permet de préparer et documenter l’exercice, mais ne prouve pas encore sa réussite opérationnelle.


Les noms des auteurs et responsables sont maintenant figés à l’écriture pour les lots, liens, changements de statut, dossiers de rappel et événements. Les lectures historiques n’excluent donc plus les enregistrements lorsque leur auteur est désactivé; la base remplit ces libellés depuis l’identité et l’application ne peut pas les falsifier. `124_food_safety_actor_name_snapshots.sql` reprend les noms existants et reste préparée, non appliquée. Aucun lot, dossier ou autre donnée métier n’a été créé.

Le même défaut a été corrigé dans les autres registres ALIM : fiches produit, équipe et son journal, dangers et décisions, relevés de surveillance, contrôles, plans/résultats laboratoire et programmes/enregistrements prérequis utilisent désormais des noms figés en base. La migration `125_food_safety_actor_name_snapshots.sql` reprend l’historique et reste préparée, non appliquée. La liste des membres habilités continue de filtrer les membres actifs pour les nouvelles affectations. Aucun dossier, résultat ou enregistrement fictif n’a été ajouté.

Les alertes issues de la surveillance alimentaire conservent leur site et leur objet dans la boîte de notifications; l’ouverture d’une alerte de mesure amène au produit, au danger et à son historique de surveillance. Les alertes de laboratoire ouvrent la fiche produit lorsqu’elle est liée à un produit. La consultation des mesures de surveillance est accessible aux membres en lecture seule; la saisie reste réservée aux responsables et aux dangers courants validés. Builds de production contrats/API/Web validés; aucun test fonctionnel, aucune donnée et aucune migration appliquée.

Le clic d’une alerte laboratoire ouvre maintenant le plan et le résultat précis, même si le résultat est hors de la première page; un écart PRP ouvre directement l’exécution concernée dans le registre ALIM-04. Les détails sont relus côté API dans le tenant courant et ne changent pas les journaux immuables. Builds contrats/API/Web validés; aucun test fonctionnel, aucune donnée ni migration appliquée.

Les rappels d’échéance laboratoire et prérequis transmettent également leur site et leur enregistrement source; leur ouverture sélectionne le site concerné et affiche le résultat ou l’exécution visée, même lorsque l’élément est hors de la première page du registre. Builds contrats/API/Web validés; aucun test fonctionnel, aucune donnée métier ni migration appliquée.

Audit de cohérence des rappels ALIM : la boîte et l’acquittement sélectionnent le même enregistrement le plus récent (date puis identifiant), ignorent les plans/programmes désactivés ou retirés, et rejettent l’acquittement d’une ancienne exécution. Les échéances passées restent visibles comme retards; elles ne sont pas écartées par la fenêtre des 30 jours. Les reçus existants rendent l’acquittement idempotent. Les garde-fous SQL et index nécessaires sont présents dans les migrations 117 et 120–121, toujours préparées et non appliquées. Audit statique effectué; aucune donnée créée.

Comparaison registre/notifications : la date affichée sur le plan est issue de la même dernière exécution (tri date puis identifiant) que le rappel. Une exécution antidatée qui n’est pas la plus récente ne remplace donc pas l’échéance courante; une échéance passée demeure explicitement signalée comme retard. Aucun écart de calcul trouvé; aucun changement fonctionnel nécessaire.

### ALIM-03 — pièces justificatives du journal de rappel

Les pièces privées peuvent être rattachées à chaque opération immuable du journal de retrait/rappel, avec autorisations de lecture/écriture par site, empreinte et historique via le service de pièces existant. L’ajout et le retrait sont bloqués après clôture; le verrou du dossier séquence l’ajout avec la clôture. L’écran permet de consulter les preuves par opération. La migration 119 est étendue et reste préparée, non appliquée; builds contrats/API/Web validés. Le stockage privé et les autorisations restent à recetter sur une base dédiée; aucune donnée n’a été ajoutée.

L’export imprimable liste désormais, pour chaque opération, les pièces vérifiées avec nom, taille et empreinte SHA-256. Il n’expose pas d’URL ni le contenu privé. Builds contrats/API/Web validés; migration 119 non appliquée, aucune donnée ajoutée.

L’export recharge aussi le dossier juste avant impression; son index exclut les pièces retirées, en attente ou refusées et reflète l’état des pièces vérifiées à l’instant de la consultation. Le nouvel accès détail reste limité au tenant courant. Builds contrats/API/Web validés; aucune migration appliquée.

Contrôle d’accès : le détail exige le tenant courant, les politiques RLS des événements et pièces vérifient l’accès au site, et l’index ne sélectionne que les pièces prêtes pour l’identifiant exact de l’événement. Les métadonnées et statuts sont lus dans la même requête SQL; aucun chemin ni URL de stockage n’est retourné.

Si le dossier est clôturé pendant la confirmation d’un envoi, l’API recontrôle le droit après transfert et supprime la copie finale non associée lors d’un refus métier explicite. Les erreurs de commit non déterminées conservent leur traitement prudent afin de ne pas effacer un objet qui pourrait déjà être référencé. Build API validé; aucun test ni migration appliquée.

Après clôture, la lecture et le téléchargement des pièces vérifiées restent accessibles aux membres du site, alors que l’ajout/retrait est refusé par le contrôle de modification du parent. L’historique des fichiers conserve ses lignes même si l’auteur a depuis été désactivé; son nom affiche alors un libellé de repli. Build API validé; migration 119 non appliquée.

Les pièces retirées du journal de rappel restent visibles aux lecteurs autorisés comme associations retirées, avec accès à leur historique d’audit mais sans téléchargement. L’export continue d’énumérer uniquement les pièces au statut vérifié. Le filtrage garde les pièces retirées masquées dans les autres registres. Builds API/Web validés; migration 119 préparée et non appliquée.

Dans l’export, l’index distingue maintenant les preuves encore vérifiées des preuves retirées après vérification, avec date de retrait et empreinte conservée dans le journal immuable. Une annulation d’envoi incomplet ou un fichier refusé ne devient pas une preuve retirée. Builds contrats/API/Web validés; aucune donnée ni migration appliquée.

La date de retrait de l’index est sérialisée explicitement en UTC depuis l’horodatage serveur et l’export l’étiquette UTC; son affichage ne dépend donc pas du fuseau du navigateur. Builds API/Web validés; aucune migration appliquée.

Chaque entrée de preuve de l’export porte aussi l’identifiant immuable de la pièce, en plus du nom, de la taille et du SHA-256. Le retrait ne peut être inscrit qu’une seule fois par pièce grâce à la transition d’état append-only; l’index sépare les associations présentes et retirées sans dédupliquer deux fichiers distincts qui auraient le même nom ou la même empreinte. Builds contrats/API/Web validés.

Les requêtes des preuves actives et retirées vérifient explicitement tenant, site et identifiant d’événement; les clés étrangères du parent et du journal imposent également la cohérence du site. Build API validé; aucune migration appliquée.

L’export PDF imprime en paysage avec colonnes de journal dimensionnées; les empreintes et identifiants longs sont renvoyés à la ligne au lieu de déborder. Les preuves actives sont étiquetées « vérifiée », séparément des preuves retirées. Build Web de production validé.

La date de génération de l’export est désormais affichée en UTC, comme les dates de retrait des preuves, pour conserver le même instant quel que soit le fuseau du navigateur. Build Web de production validé.

Dans le PDF, les instants du dossier, des relations et du journal sont aussi explicitement formatés en UTC; les dates calendaires de fabrication restent des dates sans fuseau. Build Web de production validé.

Les dates de fabrication et d’expiration des lots sont maintenant incluses au périmètre imprimé et affichées selon le jour UTC de leur horodatage, sans conversion au fuseau local. Les formulaires de lot saisissent ces champs comme dates calendaires et les normalisent à minuit UTC; le tableau des lots utilise le même affichage stable. Build Web de production validé.

L’API refuse aussi explicitement une expiration antérieure à la fabrication, avec une erreur métier lisible; la contrainte SQL conserve le contrôle comme dernier garde-fou. La description OpenAPI présente ces champs comme dates calendaires. Build API validé; aucune migration appliquée.

Une révision qui omet une date reprend maintenant la valeur de la version précédente sous verrou; elle ne l’efface plus implicitement. Les dates fournies remplacent les anciennes et restent soumises au contrôle d’ordre avant insertion. Build API validé; aucune migration appliquée.

Le même comportement est appliqué à la quantité et à l’unité : leur omission lors d’une révision conserve les valeurs de la version courante; une valeur explicitement fournie la remplace. Build API validé.

Les valeurs héritées sont lues après verrouillage de la version courante; dates, quantité et unité effectives sont donc résolues avant la validation croisée des dates et l’insertion de la révision. Aucun changement de schéma ni de données requis.

Le contrat API des dates de lot est maintenant strictement `YYYY-MM-DD`; l’interface transmet cette date calendaire telle quelle et le service la convertit explicitement à minuit UTC avant comparaison et écriture. Builds API/Web validés; aucune migration appliquée.

Le validateur ISO utilise aussi le mode strict, qui rejette les dates calendaires impossibles; la documentation OpenAPI les expose en `format: date`. Build API validé.

Le contrôle croisé compare maintenant directement les instants UTC effectifs (valeurs `Date` relues de PostgreSQL ou dates normalisées), puis la contrainte SQL revérifie l’ordre à l’insertion. Les dates impossible/inversées restent refusées pour les appels directs comme pour l’interface. Build API validé.

Les horodatages des décisions de danger, mesures de surveillance, analyses laboratoire et exécutions de programmes prérequis sont maintenant affichés explicitement en UTC dans les écrans ALIM, comme dans l’export de rappel. Un formateur partagé fixe le fuseau et étiquette l’heure, évitant que deux utilisateurs voient des heures différentes selon leur navigateur. Build Web de production validé; aucune donnée ni migration appliquée.

Les champs date/heure des contrôles de surveillance, prélèvements, analyses et exécutions PRP indiquent maintenant que la saisie est en heure locale de l’appareil; le navigateur convertit cet instant en ISO UTC avant l’envoi et l’historique l’affiche en UTC. Build Web de production validé; aucun test fonctionnel ou changement de données.

La migration 125 conserve les noms des décideurs et opérateurs dans les journaux ALIM et ajoute maintenant les droits `SELECT` limités à ces colonnes. Les droits d’insertion existants restent explicitement limités aux colonnes métier; les noms sont fournis par les déclencheurs en base. Build API validé et migration revue statiquement; elle reste non appliquée.

Revue complémentaire de l’audit d’identité : les révisions d’équipe gardent le nom d’origine du membre et du créateur, et recapturent le nom du dernier opérateur; les autres registres capturent leurs acteurs au déclenchement. Les colonnes de nom ne figurent pas dans les listes d’écriture applicatives, et la lecture API utilise les instantanés. Aucun défaut supplémentaire relevé; vérification statique uniquement.

### Brief de conception — navigation par phases

La barre latérale regroupe les écrans existants sous Diagnostiquer, Analyser, Agir, Vérifier et Améliorer, sans changer leurs routes ni leurs contrôles d’accès. Le raccourci « Signaler un événement » ouvre le formulaire de déclaration existant dans Incidents & NC. Il ne constitue pas encore le formulaire mobile simplifié avec photo et mode hors connexion. Les écrans restent accessibles dans la navigation selon l’organisation actuelle; la zone anticorruption restreinte et la personnalisation par rôle demandent encore une définition des autorisations. Build Web de production validé; aucune donnée ou migration modifiée.

La vue « Ma journée » met maintenant en avant les actions ouvertes attribuées à l’utilisateur connecté, ordonnées par retard, priorité et échéance, avec ses compteurs personnel retard/échéance proche. Le filtre est appliqué côté serveur dans le tenant et le périmètre de sites demandés; les agrégats globaux restent séparés. Les actions d’autrui ne sont plus retournées dans la liste de priorité du tableau de bord. Builds contrats/API/Web validés; requête PostgreSQL et parcours navigateur restent à recetter, aucun test ajouté ou exécuté.

Les tâches nominatives remontent aussi les pièces documentaires qui attendent l’utilisateur comme vérificateur ou approbateur, ainsi que les signalements en attente de sa vérification d’efficacité. Ces compteurs sont filtrés par utilisateur, tenant et site courant, et leurs liens ouvrent les registres existants. Les lecteurs voient uniquement les dossiers permis par RLS. Builds contrats/API/Web validés; requête PostgreSQL et navigation réelle restent à recetter.

Traçabilité audit → non-conformité : la fiche d’un signalement issu d’un constat d’audit affiche maintenant la source structurée (audit, référentiel et clause), avec retour direct à l’audit source. L’API ne retourne cette origine que si les règles RLS permettent aussi de lire l’audit; aucun contenu n’est copié ni rendu public. Build complet contrats/API/Web validé; requête PostgreSQL et navigation restent à recetter. Le moteur de suggestions avec décision de refus motivée et journal persistant demeure à développer.

Pour une non-conformité issue d’un audit au stade du plan d’actions, une carte « Suite proposée » explique le prochain pas et sa source; son bouton ouvre le formulaire d’action corrective avec un intitulé dérivé du dossier. L’enregistrement reste soumis au choix d’un responsable et au parcours habituel. Une action créée est liée à la NC; l’ignorance motivée et le journal générique des décisions de suggestion ne sont pas encore implémentés. Build Web de production validé; aucune donnée ni migration appliquée.

Le plan d’actions affiche maintenant un lien « Ouvrir le signalement source » pour les actions liées à un dossier. Il ramène à la NC ou au signalement d’origine; depuis une NC issue d’un audit, le lien précédent permet ensuite de retrouver l’audit et sa clause. Builds Web de production validés; la navigation intermodules reste à recetter dans un espace autorisé.

La fiche d’audit affiche également, sous chaque constat relié, les actions correctives de sa non-conformité avec intitulé, responsable, état et échéance. L’API limite la requête aux identifiants de rapports déjà liés à cet audit et conserve les contrôles d’accès existants. Build complet contrats/API/Web validé; requête PostgreSQL et chaîne intermodules à recetter, aucune donnée ni migration modifiée.

Après clôture d’une action, le suivi met en évidence la vérification d’efficacité comme prochaine étape et rappelle l’origine, le responsable, l’échéance et le lien vers le signalement source. L’enregistrement exige toujours un résultat observé et une preuve; le propriétaire ne peut pas vérifier sa propre action et l’historique reste append-only. Les actions non clôturées ouvrent seulement leur historique et expliquent la condition manquante. Build Web de production validé; aucune donnée ni migration appliquée.

Une vérification d’action courante « non efficace » propose maintenant d’ouvrir le signalement lié afin de réexaminer le traitement. La transition de l’action ou du dossier reste une décision explicite dans son écran habituel; aucune réouverture automatique n’est déclenchée. Le formulaire est masqué lorsqu’une vérification existe déjà pour la version courante. Build Web de production validé; aucune migration ni donnée modifiée.

L’historique du signalement expose maintenant, pour chaque événement de décision, l’étape enregistrée, le verdict d’efficacité et le motif/preuve conservés dans l’événement immuable. Les dates du journal sont étiquetées UTC. La décision inefficace et sa justification restent consultables après le retour au plan d’actions. Build Web de production validé; aucune donnée ni migration modifiée.

Depuis l’événement de décision, des raccourcis mènent aux pièces jointes du signalement et au fil de commentaires du dossier. Leur portée est explicitée dans l’écran : pièces/commentaires attachés au dossier, tandis que la justification demeure dans le journal de décision immuable. Build Web de production validé; aucune donnée ni migration appliquée.
Les suggestions de suite issues d’un constat d’audit peuvent désormais être explicitement ignorées avec un motif obligatoire. La décision conserve l’auteur et son nom figé, l’horodatage et le motif dans une table append-only liée au site et au signalement; les doublons sont refusés. Elle apparaît dans l’historique du dossier et le panneau reflète l’état enregistré. La migration `126_report_suggestion_decisions.sql` est préparée, non appliquée. Builds contrats/API/Web réussis via Node 22; aucun test, aucune donnée ni déploiement effectué. La recette base de données et navigateur reste à faire.
La création de cette décision verrouille maintenant le signalement pendant la vérification puis l’insertion. Une décision concurrente est renvoyée comme conflit explicite demandant d’actualiser le dossier; la contrainte unique reste le dernier garde-fou. Build contrats/API/Web de production validé via Node 22; pas de test d’intégration lancé et migration 126 toujours non appliquée.
La suggestion d’action corrective liée à un audit tient compte des actions déjà reliées au signalement : lorsqu’une action existe, l’écran présente la suite comme déjà engagée au lieu de proposer sa création à nouveau. L’API refuse également d’ignorer la suggestion dans ce cas. Une décision d’ignorance conserve le bouton d’ajout manuel si le responsable change ensuite d’avis. Build de production contrats/API/Web validé via Node 22; migration 126 toujours préparée et non appliquée, sans données ajoutées.
Le motif d’ignorance se saisit maintenant dans un formulaire intégré au panneau de suggestion, avec validation du champ, compteur de caractères, état d’enregistrement et conservation de la saisie en cas d’erreur. Le succès ferme le formulaire après le rafraîchissement du dossier; l’erreur reste visible via le message standard. Build de production Web/API/contrats validé via Node 22; aucun test ni déploiement effectué.
Le journal distingue maintenant les décisions `ignored` (motif obligatoire) et `accepted` (action corrective liée, référence conservée), avec auteur figé et horodatage dans les deux cas. Créer l’action issue de l’audit enregistre l’acceptation dans la même transaction; si une décision ignorée est ensuite suivie d’une action, l’historique conserve les deux étapes. La migration 126 reste non appliquée. Le nom de l’auteur était déjà capturé et affiché avant ce changement. Build contrats/API/Web réussi via Node 22; aucun test ni déploiement effectué.
Précision sur la migration 126 : l’historique des décisions est append-only et autorise une nouvelle étape après une décision précédente; la sérialisation par verrou du signalement empêche deux décisions concurrentes identiques. Les notes antérieures parlant d’une contrainte unique doivent se lire comme le refus applicatif des doublons simultanés, pas comme une unicité de toutes les décisions dans l’historique.
Revue RLS de la migration 126 : l’écriture exige un rôle autorisé sur le site et l’acteur courant; la lecture est bornée au site et au signalement visible; les événements ne peuvent être ni modifiés ni supprimés. Une acceptation référence l’action du même tenant/site/signalement et bloque la suppression de cette action (`ON DELETE RESTRICT`); un index interdit de rattacher deux acceptations à la même action. Un index dédié accélère la recherche de la décision courante. Pas de modification applicative ni de données; migration non appliquée.
L’acceptation est maintenant déclenchée en base à chaque insertion d’action liée à un constat d’audit, quel que soit le parcours API qui la crée; le service Signalements ne fait donc plus de double écriture. La migration reconstitue aussi l’acceptation historique de la première action existante à partir du journal immuable des actions et de son acteur. Build de production contrats/API/Web réussi sous Node 22. Migration 126 non appliquée; aucun test d’intégration ni déploiement effectué.
Relecture du cycle des triggers : l’acceptation se produit une fois lors de la première action reliée; les actions suivantes ne dupliquent pas l’événement, grâce à l’état courant et à l’index unique par action. Le rattrapage choisit déterministement l’action auditée la plus ancienne. Aucun changement supplémentaire requis; recette PostgreSQL réelle encore à effectuer après application contrôlée de la migration.
Depuis l’événement d’acceptation dans l’historique du signalement, un bouton mène maintenant à l’action liée, fait défiler jusqu’à sa ligne et lui donne le focus clavier. Build contrats/API/Web réussi sous Node 22; pas de test navigateur ni de déploiement, migration 126 toujours non appliquée.
Le panneau du signalement affiche maintenant directement la décision courante de la suggestion audit (acceptée ou ignorée), le nom figé de l’auteur et la date UTC; pour un refus, il montre également le motif. L’API expose uniquement la dernière décision pour ce résumé, tandis que l’historique conserve toutes les étapes. Build contrats/API/Web réussi sous Node 22; aucune donnée, migration appliquée, test navigateur ou déploiement.
Le résumé d’une acceptation reste visible même après que le dossier quitte le plan d’actions. Il montre l’état courant du signalement ainsi que le titre, l’état ouvert/clôturé et l’échéance de l’action liée; la décision historique n’est pas réécrite. Build de production contrats/API/Web validé sous Node 22; aucun test navigateur ni déploiement.
Vérification du rafraîchissement intermodules : « Mes actions » est démonté quand on navigue vers le signalement, puis le signalement est rechargé par identifiant; une modification faite dans ce module ne laisse donc pas de copie montée en cache. Depuis le signalement, les changements d’état d’action rechargent déjà le détail. Aucun changement applicatif requis; contrôle statique seulement.
Depuis le résumé de la suggestion acceptée, les responsables peuvent désormais ouvrir l’historique des vérifications d’efficacité ou le fil de commentaires de l’action, en plus de rejoindre sa ligne. Les dialogues existants sont réutilisés; ils appliquent leurs propres contrôles de rôle et d’indépendance du vérificateur. Build de production contrats/API/Web validé sous Node 22; pas de test navigateur ni de déploiement.
Un responsable peut revenir sur une suggestion ignorée en créant ensuite l’action : l’interface annonce explicitement cette reprise et le déclencheur ajoute une nouvelle acceptation sans modifier le refus initial. Les deux événements restent visibles dans l’historique. Build contrats/API/Web validé sous Node 22; migration 126 non appliquée, aucun test ni déploiement.
L’historique du signalement inclut désormais les changements d’état de l’action liée à une acceptation (clôture/réouverture), issus du journal d’audit des actions. Chaque événement nomme l’action et son état, tandis que le résumé indique le statut courant. Les étapes ignorée → acceptée et les changements ultérieurs restent triés ensemble par date. Build contrats/API/Web réussi sous Node 22; aucune recette DB/navigateur, migration non appliquée.
Les événements de clôture/réouverture conservent maintenant le nom de l’auteur figé au moment du changement, au lieu de dépendre du répertoire actuel des membres. La migration `127_report_suggestion_action_history.sql` crée le journal immuable dédié, réimporte les transitions existantes depuis le journal d’audit et ajoute le trigger pour les prochaines transitions. Build contrats/API/Web validé sous Node 22; migrations 126–127 non appliquées, aucune donnée ajoutée manuellement, pas de tests ni déploiement.
Relecture du rattrapage de la migration 127 : il importe chaque transition open↔closed distincte après l’acceptation de l’action, avec son acteur et son horodatage d’origine. L’historique combine décisions et transitions, triées par horodatage puis identifiant stable; aucun événement répété n’est filtré. Contrôle statique seulement, sans exécution PostgreSQL; migration toujours non appliquée.
Contrôle de concurrence : l’API met à jour le statut avec contrôle de version; une seconde requête concurrente sans la nouvelle version ne modifie pas la ligne. Les triggers du journal d’action, du dossier et du statut spécialisé s’exécutent dans la même transaction; une erreur annule l’ensemble, un conflit ne produit aucun nouvel événement. Contrôle statique, pas de recette concurrente réelle.
La fiche de signalement affiche maintenant le parcours Déclaré → Analyse → Actions → Vérification → Clôturé sous forme d’un stepper accessible, avec étape courante et progression terminée; il peut défiler horizontalement sur mobile sans réduire les libellés. Build de production contrats/API/Web réussi sous Node 22; pas de recette navigateur ni de déploiement.
Le lecteur voit aussi une mention de consultation seule sous le stepper; les commandes d’analyse, de décision et de changement d’état restent masquées ou désactivées selon le rôle. L’étape courante est marquée par `aria-current="step"` et un style distinct. Build contrats/API/Web validé sous Node 22; aucun test navigateur ni déploiement.

La fiche de signalement affiche maintenant un guide contextuel de prochaine étape, aligné sur les prérequis du workflow API : attribution de rôles distincts, analyse documentée et arbre des causes SST, actions à créer/clôturer, puis décision du vérificateur avec justification. Ce guide est informatif et ne déclenche aucune transition. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

L’historique du signalement se replie maintenant après consultation, expose son état d’ouverture, annonce le chargement et présente un état vide accessible. Les changements de dossier/site annulent visuellement l’état de chargement d’une requête précédente. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Le guide de traitement signale maintenant clairement les changements d’analyse non enregistrés et indique qu’ils doivent être sauvegardés avant de poursuivre. L’activation du passage au plan d’actions traite aussi les champs composés uniquement d’espaces comme incomplets, en cohérence avec la validation API. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Les décisions qui exigent une justification (clôture, retour au plan d’actions, réouverture) utilisent désormais un formulaire intégré plutôt qu’une invite navigateur. Il expose la preuve attendue, limite le texte à 4 000 caractères comme le schéma, bloque les motifs vides après trim et conserve la saisie si l’enregistrement échoue. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Le formulaire de justification se ferme aussi avec Échap, restitue le focus au bouton qui l’a ouvert et s’adapte aux petits écrans avec une zone défilante et la marge de sécurité mobile. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Les événements de statut de l’historique montrent désormais le passage précédent → nouveau, au lieu de n’afficher que l’étape courante. Les retours du contrôle d’efficacité vers le plan d’actions et les réouvertures sont ainsi lisibles comme des transitions inverses, sans altérer l’audit immuable. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Quand la réouverture d’une action liée fait revenir le signalement vers le plan d’actions, l’événement d’historique remplace maintenant l’identifiant technique par le titre de l’action et propose d’ouvrir sa ligne. La transition du statut précédent vers le nouveau reste visible. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

L’historique du signalement compare maintenant aussi les anciennes et nouvelles attributions du responsable et du vérificateur. Les valeurs sont résolues en noms connus du périmètre; une personne indisponible est explicitement indiquée sans exposer son identifiant technique. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

L’historique conserve désormais un détail repliable des champs d’analyse réellement modifiés : cause racine, correction, 5 pourquoi, Ishikawa, arbre SST et suivi du coût. Chaque champ présente clairement Avant/Après; les événements sans changement d’analyse restent compacts. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

L’historique est maintenant paginé par blocs de 100 événements, dans l’ordre chronologique décroissant déjà utilisé. Le lecteur peut charger les événements plus anciens au besoin; les dernières décisions ne sont donc jamais évincées silencieusement par la limite SQL, et chaque bloc garde le journal à une taille raisonnable. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Correction du mécanisme de pagination : le décalage SQL pouvait répéter ou sauter un événement si une nouvelle entrée arrivait entre deux pages. Le chargement utilise maintenant un curseur horodatage + identifiant stable, validé côté API; l’interface déduplique également les identifiants à l’assemblage. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Les opérations qui modifient le signalement ou ses actions invalident désormais tout chargement d’historique en cours, effacent son indicateur occupé et retirent les événements mis en cache. Cela couvre aussi les conflits et le rafraîchissement après dépôt/retrait d’une pièce jointe, pour éviter d’afficher un journal périmé ou de bloquer le bouton. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Les décisions d’efficacité courantes et passées identifient désormais explicitement le vérificateur, le résultat et l’heure UTC. Chaque décision immuable conserve son entrée même après retour au plan d’actions ou nouvelle demande de vérification; le panneau courant utilise aussi l’heure UTC au lieu du fuseau du navigateur. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Les horodatages de l’historique et de la vérification affichent maintenant les secondes en UTC, ce qui permet de distinguer les décisions prises dans la même minute. Le curseur de pagination conserve l’horodatage DB textuel complet pour le tri stable, sans reconstruire sa position à partir de l’heure arrondie affichée. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Préparée (non appliquée) la migration `128_report_event_actor_name_snapshots.sql` : elle complète le journal immuable des signalements avec un instantané du nom de l’auteur, rétro-remplit les lignes existantes à partir de l’annuaire puis capture les nouveaux noms dans le trigger. L’API et l’écran utilisent le nom figé, conservant l’attribution après modification du répertoire. Aucune migration exécutée ni donnée changée; build contrats/API/Web validé sous Node 22.

Précision migration 128 : les noms des événements déjà présents seront reconstitués depuis l’annuaire au moment de l’application, car aucun instantané historique n’existait; les nouveaux événements auront leur nom figé au moment de l’écriture. La migration reste non appliquée.

Revue RLS de la migration 128 : `report_events` force la sécurité par ligne. Le rattrapage crée donc une politique UPDATE temporaire uniquement pour le rôle migrateur; le trigger d’immutabilité est désactivé puis restauré autour du seul backfill, et la politique temporaire est supprimée avant la contrainte NOT NULL. Toute l’opération reste atomique via le runner de migrations. Migration non appliquée, aucun changement de données.

Revue des permissions de 128 : le rôle applicatif dispose déjà d’un SELECT au niveau de la table report_events, donc la nouvelle colonne reste lisible sans nouveau privilège d’écriture. La politique RLS existante demeure inchangée et continue de limiter la lecture aux événements des sites accessibles et aux signalements visibles via l’API; l’immutabilité continue d’interdire UPDATE/DELETE. Une note de colonne documente le snapshot et sa portée. Aucune permission ni donnée n’a été modifiée en base; migration non appliquée.

L’API vérifie maintenant au démarrage, en lecture seule, la présence des tables de journal des migrations 126–127 et du snapshot d’auteur de la migration 128. Si elles manquent, elle s’arrête avec une instruction explicite `npm run db:migrate` sous le compte propriétaire, au lieu de laisser apparaître une erreur SQL tardive dans le parcours. Le contrôle ne lance ni migration ni écriture de données. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucun déploiement.

Un export CSV dédié télécharge maintenant l’historique complet du signalement ouvert, y compris ses décisions, étapes, personnes, causes/corrections et preuves. Il suit les pages au curseur jusqu’à la fin et ne crée aucun fichier partiel en cas d’erreur ou au-delà de 100 000 événements. Les horodatages exportés sont en UTC avec microsecondes depuis la base. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Ajout d’un centre d’export des registres principaux, accessible aux responsables habilités : il assemble les pages complètes Actions, Signalements, Risques et Obligations (actives et archivées) pour tous les sites accessibles ou un site choisi, puis produit un instantané JSON unique. Les lecteurs ne voient pas l’entrée. Le périmètre exclut explicitement binaires, historiques détaillés et modules spécialisés; un registre qui change pendant la lecture ou dépasse 100 000 lignes fait échouer l’opération sans fichier partiel. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Correction de portée après relecture du dépôt : l’export intégral tenant existait déjà dans `apps/api/src/exports/exports.service.ts`; il comprend les tables métier en JSONL et les pièces prêtes dans une archive ZIP. L’écran JSON multi-registres ajouté à l’itération précédente faisait doublon et a été retiré. Le lien « Export intégral » dépend maintenant de `canExportTenant`, calculé par `identity.can_export_tenant` : seuls les administrateurs actifs disposant de tous les sites le voient, conformément au contrôle serveur. La liste générale des éléments restants sera réconciliée lors de la prochaine mise à jour du plan. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Le champ Ishikawa existant est maintenant accompagné d’un diagramme en arêtes de poisson : les six familles convergent vers l’effet étudié, et leurs causes saisies sont lisibles dans une grille associée. L’aperçu réagit à la saisie avant sauvegarde; les responsables revoient le diagramme enregistré en consultation. Le SVG porte un nom et une description accessibles; le schéma défile sur petit écran sans écraser ses libellés. Build de production contrats/API/Web validé sous Node 22; aucun test, aucune migration appliquée, aucune donnée ni déploiement.

Mise à jour du statut du brief : l’Ishikawa n’est plus seulement stocké comme six champs; son diagramme interactif et sa vue enregistrée sont maintenant livrés dans le formulaire et la fiche de signalement.

Les échéances des actions correctives attribuées alimentent maintenant la boîte de notifications interne jusqu’à 30 jours à l’avance, retards compris. Le rappel ouvre le plan d’actions et peut être acquitté une fois par action et date d’échéance; une modification de date crée donc une nouvelle période de rappel. L’accès reste limité au propriétaire de l’action et aux sites autorisés. La migration 129 est préparée mais non appliquée; le contrôle de démarrage vérifie sa présence. Build Docker de production contrats/API/Web validé sous Node 22; aucun test exécuté, migration 129 non appliquée, aucune donnée ni déploiement.

Les alertes de sécurité alimentaire proposent maintenant la création d’une action corrective préremplie depuis la notification. L’action conserve un lien vers la mesure, l’analyse laboratoire ou l’exécution de programme à l’origine de l’écart; la base vérifie que la source est bien non conforme et sur le même site, et n’autorise qu’une action liée par écart. La migration 130 est préparée et non appliquée; le démarrage vérifie migrations 129–130. Build Docker de production contrats/API/Web validé sous Node 22; aucun test exécuté, migrations 129–130 non appliquées, aucune donnée ni déploiement.

La navigation latérale masque maintenant aux lecteurs les modules qui leur sont interdits par rôle. Elle ne leur présente que « Ma journée », « Signaler » et « Documents »; « Signaler » ouvre directement le formulaire de déclaration. Les administrateurs et responsables conservent les cinq phases et leurs modules. Changement d’interface seulement, aucune migration ni donnée ajoutée. Build Docker de production contrats/API/Web validé sous Node 22; aucun test exécuté.

La fiche d’un risque actif dont la cotation résiduelle atteint 17/25 propose maintenant une action de traitement liée au risque. Le formulaire préremplit un intitulé, une priorité haute et une échéance suggérée à 30 jours, tous modifiables avant création. La proposition disparaît dès qu’une action ouverte est déjà liée; aucune décision de conformité ou d’acceptation n’est faite automatiquement. Aucune migration ni donnée ajoutée. Build Docker de production contrats/API/Web validé sous Node 22; aucun test exécuté.

Après finalisation d’un audit, la fiche propose de préparer un diagnostic HLS sur le même site. La checklist transfère ses références, questions, résultats et preuves dans un formulaire éditable; l’édition du référentiel et la date de revue restent à renseigner par un responsable avant création, sans supposer qu’un résultat d’audit constitue à lui seul une conclusion normative. La source de chaque preuve conserve l’identifiant audit/question. Aucun changement de schéma ni donnée ajoutée. Build Docker de production contrats/API/Web validé sous Node 22; aucun test exécuté.

Après la clôture d’une action liée à un risque, le panneau de vérification d’efficacité propose d’ouvrir le risque pour une réévaluation humaine. La même suite est disponible depuis Mes actions et depuis le signalement source. L’écran rappelle que la clôture de l’action ne modifie pas la cotation; la navigation ouvre directement le risque lié. Aucun changement de schéma ni donnée ajoutée. Build Docker de production contrats/API/Web validé sous Node 22; aucun test exécuté.

La navigation anticorruption a été déplacée hors des référentiels généraux dans une section « Zone restreinte » réservée aux responsables habilités en écriture. La liste statique des référentiels est masquée aux lecteurs; leur unique accès de signalement reste le bouton principal dédié, avec Ma journée et Documents. Aucun contrôle métier/RLS n’a été modifié, aucune donnée ni migration ajoutée. Build Docker de production contrats/API/Web validé sous Node 22; aucun test exécuté.

Première brique de traitement confidentiel : la migration 131 crée des dossiers séparés des registres anticorruption, des événements append-only et une ACL par enquêteur affecté. Le reporter et les enquêteurs nommés sont les seuls lecteurs au niveau RLS; les dossiers ne passent pas par les notifications usuelles ni le plan d’actions. Un parcours authentifié de création, consultation et évolution d’état est raccordé dans la zone restreinte; le formulaire indique explicitement qu’il n’est pas anonyme. La migration reste préparée et non appliquée. Les recettes PostgreSQL/RLS et navigateur restent nécessaires; la voie anonyme publique, ses protections anti-abus et les pièces jointes ne sont pas incluses. Build Docker de production contrats/API/Web validé sous Node 22; aucun test exécuté, migration 131 non appliquée, aucune donnée créée.

Les dossiers confidentiels acceptent maintenant des compléments du déclarant et des notes d’enquête append-only. Chaque événement porte une visibilité contrôlée en RLS : le déclarant voit ses compléments et les notes explicitement partagées; les enquêteurs affectés voient aussi les notes internes. La migration 132 prépare ce contrôle, reste non appliquée; le formulaire d’enquêteur choisit le niveau de partage. Aucun message externe ni notification ordinaire n’est envoyé. Build Docker de production contrats/API/Web validé sous Node 22; aucun test exécuté, migrations 131–132 non appliquées, aucune donnée créée.

Les dossiers confidentiels permettent maintenant au déclarant ou à un enquêteur déjà affecté d’ajouter un collègue habilité au site. La politique RLS vérifie l’appartenance actuelle au dossier et le droit du nouvel enquêteur; les responsables du site non affectés n’obtiennent pas l’accès par leur seul rôle. Chaque affectation ajoute un événement dans l’historique visible au déclarant. La migration 133 reste préparée et non appliquée. Build Docker de production contrats/API/Web validé sous Node 22; aucun test exécuté, migration 133 non appliquée, aucun cas créé.

Les enquêteurs affectés peuvent retirer définitivement l’accès du déclarant au dossier confidentiel, avec motif obligatoire. La révocation est inscrite comme événement interne; le RLS masque ensuite au déclarant la fiche, sa liste, ses affectations et l’historique, y compris par accès direct avec l’identifiant. La révocation ne peut pas être annulée et n’efface aucune donnée. La migration 134 est préparée, non appliquée; le démarrage vérifie sa présence. Build Docker de production contrats/API/Web validé sous Node 22; aucun test exécuté, migration 134 non appliquée, aucun dossier créé.

Les dossiers confidentiels disposent maintenant d’une clôture motivée : l’enquêteur doit enregistrer une conclusion finale distincte, l’événement de clôture est identifié dans l’audit, et le dossier clos devient terminal et en lecture seule. Les notes et nouvelles affectations sont bloquées après clôture, tandis que la révocation de l’accès du déclarant reste possible comme mesure de sécurité. Les conclusions historiques déjà clôturées peuvent rester nulles sans inventer de motif. Migration 135 préparée, non appliquée; build Docker de production contrats/API/Web validé sous Node 22, aucun test exécuté, aucune donnée créée ni déploiement effectué.

Les étapes des dossiers confidentiels suivent maintenant une transition explicite, contrôlée à la fois par l’API et PostgreSQL : Reçu → Évaluation; l’évaluation peut revenir à Reçu, passer en Enquête ou se clôturer avec conclusion motivée; l’enquête peut retourner à l’évaluation ou se clôturer. Chaque changement conserve un motif dans le journal et la clôture demeure terminale. Migration 136 préparée, non appliquée; build Docker de production contrats/API/Web validé sous Node 22; aucun test, aucune donnée ni déploiement.

La politique RLS du journal confidentiel distingue maintenant les écritures du déclarant de celles des enquêteurs : le déclarant ne peut ajouter que son signalement initial ou des compléments partagés, tandis que les événements d’étape, d’affectation, de clôture et de révocation sont réservés aux enquêteurs. Un index empêche les doubles événements de dépôt initial. Le canal anonyme du cahier des charges reste à réaliser; il ne doit pas être exposé avant la mise en place d’une protection anti-abus adaptée au proxy et au déploiement. La migration refuse de s’appliquer si un dossier possède déjà plusieurs événements initiaux; elle ne supprime ni ne corrige silencieusement l’historique. Migration 137 préparée, non appliquée; build Docker de production contrats/API/Web validé sous Node 22, aucun test exécuté, aucune donnée ni déploiement.

Le canal anonyme anticorruption est raccordé en développement : des responsables habilités créent des liens révocables valables 7, 30 ou 90 jours et affectés à un enquêteur du site. Le formulaire public ne demande ni identité ni compte; le secret est transmis dans le fragment URL, seul son SHA-256 est stocké. Les dossiers anonymes sont cloisonnés aux enquêteurs, l’historique indique « Déclarant anonyme », et chaque lien est limité à 30 dépôts par jour avec compteur UTC. La révocation exige un motif; les liens et dossiers restent auditables. Pas encore de suivi de réponse anonyme ni de pièces jointes. Migration 138 préparée, non appliquée; build Docker de production contrats/API/Web validé sous Node 22; aucun test, aucune migration ni donnée déployée.

Le suivi anonyme complète maintenant le dépôt public : chaque signalement retourne un lien secret de suivi valable un an, dont seul le hash est conservé. Son détenteur peut lire le titre, l’état et les événements explicitement partagés, puis envoyer jusqu’à 20 réponses par jour tant que le dossier est ouvert. Les notes internes, les noms d’enquêteurs et la conclusion interne ne sont pas exposés; la révocation d’accès existante invalide immédiatement le code. Migrations 139 préparée, non appliquée; build à vérifier, aucun suivi réel, test, donnée ni déploiement effectué.

Vérification du suivi anonyme : build Docker de production contrats/API/Web réussi sous Node 22, avec les routes `/ethics/confidential` et `/ethics/confidential/suivi`. Migration 139 toujours préparée et non appliquée; aucune donnée, recette PostgreSQL ni déploiement effectué.

Dans la fiche enquêteur, les signalements issus d’un lien public sont maintenant identifiés comme anonymes; la date d’expiration du code de suivi est affichée et l’action de retrait est libellée comme révocation du code. Le secret n’est jamais renvoyé à l’équipe; le motif de révocation reste dans l’historique interne. Build Docker de production contrats/API/Web validé sous Node 22; migration 139 non appliquée, aucun test, aucune donnée ni déploiement.

Les enquêteurs affectés peuvent joindre jusqu’à 20 preuves de 10 Mo aux dossiers anticorruption confidentiels via le stockage privé déjà filtré et vérifié. La politique RLS n’autorise l’accès qu’aux enquêteurs actuellement affectés; ni le déclarant, même avec un code de suivi anonyme, ni les autres utilisateurs du site ne peuvent lister ou télécharger ces fichiers. L’ajout est désactivé après clôture. Migration 140 préparée, non appliquée; build Docker de production contrats/API/Web validé sous Node 22; aucun test, aucune donnée ni déploiement.

Un tiers classé à risque élevé affiche une « Suite proposée » pour lancer une diligence renforcée. L’action créée rejoint le plan commun, conserve l’identifiant du tiers et une échéance suggérée à 30 jours; un seul traitement ouvert est autorisé par tiers. Le formulaire ne présume pas des vérifications à effectuer et la création ne change ni le niveau de risque ni la décision sur le tiers. Une contrainte et les politiques PostgreSQL limitent ce lien aux tiers à risque élevé du même site. Migration 141 préparée, non appliquée; build Docker de production contrats/API/Web à vérifier; aucun test, aucune donnée ni déploiement.

Les évaluations de tiers à risque élevé disposent d’un journal append-only des vérifications renforcées : bénéficiaires effectifs, sanctions, informations défavorables, liens avec des responsables publics, intermédiaires et politiques. Chaque constat exige une référence de source fournie par l’organisation et conserve l’auteur et l’heure; l’application ne consulte ni ne fabrique de sources. Le créateur ne peut pas documenter sa propre vérification ni décider de sa propre fiche, règle également appliquée en base pour toute nouvelle décision. Migration 142 préparée, non appliquée; build Docker de production contrats/API/Web à vérifier; aucun test, aucune donnée ni déploiement.

Un constat marqué « Signal à analyser » propose maintenant, depuis le journal de diligence, une action prioritaire du plan commun. Le formulaire conserve le rattachement au tiers, préremplit le nom du contrôle et propose une échéance à 30 jours; le responsable reste choisi explicitement. Une action ouverte de diligence déjà rattachée à ce tiers évite les doublons. Aucun statut ou verdict de conformité n’est changé automatiquement. Fonctionnalité appuyée sur les migrations 141–142 déjà préparées, non appliquées; build Docker de production contrats/API/Web validé sous Node 22; aucun test, aucune donnée ni déploiement.

Chaque action issue d’un constat conserve maintenant aussi l’identifiant exact de la vérification, avec contrôle SQL de cohérence entre le constat, l’évaluation, le tiers et le site. Depuis « Mes actions », un lien rouvre la source avec sa référence, son constat, son auteur et sa date; l’identifiant de source figure aussi dans l’export CSV. Migration 143 préparée, non appliquée; build Docker de production contrats/API/Web validé sous Node 22; aucun test, aucune donnée ni déploiement.

La fiche d’un tiers à risque élevé regroupe désormais ses actions de diligence ouvertes et terminées avec leur responsable et échéance. Les actions issues d’un constat donnent accès directement à l’évaluation, à la vérification et à la référence source. Aucun changement de schéma; build Docker de production contrats/API/Web validé sous Node 22; aucun test, aucune donnée ni déploiement. Les migrations 141–143 restent préparées et non appliquées.

La liste des actions du tiers remonte maintenant le dernier contrôle d’efficacité : résultat, vérificateur, date et preuve associée à la version courante. Une action rouverte ou modifiée est signalée comme nécessitant une nouvelle vérification; la clôture seule ne vaut jamais efficacité. Aucun changement de schéma; build Docker de production contrats/API/Web validé sous Node 22; aucun test, aucune donnée ni déploiement.


### Réévaluation du risque tiers après action inefficace

Une action de tiers clôturée avec une vérification d’efficacité courante « non efficace » ouvre un formulaire de réévaluation humaine. Le niveau choisi exige un motif et l’historique conserve l’ancien/nouveau niveau, l’auteur et la date. Le créateur du tiers et toute personne ayant vérifié une action inefficace sont exclus de cette réévaluation. La modification ordinaire de la fiche ne peut plus changer le risque; une garde SQL impose également le journal associé. Migration 144 préparée, non appliquée. Build de production à vérifier; aucun test, aucune donnée ni déploiement.

**Suite de la réévaluation tiers :** l’écran ne propose maintenant la saisie qu’aux responsables qui ne sont ni créateur de la fiche ni vérificateur d’une action inefficace; il expose l’identifiant du vérificateur sans se baser sur un nom affiché. La matrice de recette AC-03 inclut le refus des écritures obsolètes/directes et les cas où aucune demande ne doit apparaître. AC-05 reflète le suivi secret, la révocation, les quotas et les pièces privées déjà développés, sans les marquer comme recettés. Migration 144 toujours préparée, non appliquée; build Docker de production contrats/API/Web validé sous Node 22; aucun test, aucune donnée ni déploiement.

Le registre anticorruption permet maintenant d’exporter en CSV le type de fiche et le périmètre affichés (titre recherché et site sélectionné). L’API lit un instantané `REPEATABLE READ`, limite l’export à 10 000 fiches et échoue explicitement au-delà; l’échappement CSV neutralise les formules et sérialise les réponses du questionnaire sans perte. La matrice AC-03/AC-04 documente la recette d’intégrité, d’injection CSV et d’export incomplet. Build à vérifier; aucune migration, donnée ni déploiement.

L’historique append-only des réévaluations du risque tiers est maintenant paginé par 25 avec total exact, ordre stable, et export CSV complet dans un instantané transactionnel (limite de 10 000). L’export comprend les motifs, les niveaux avant/après, les auteurs et les dates; l’échappement CSV neutralise les formules. Le plan de recette AC-03 couvre les pages, l’insertion concurrente, l’intégrité de l’export et la limite. Build à vérifier; aucune migration, donnée ou déploiement.

L’historique des fiches anticorruption n’est plus tronqué aux 100 derniers événements : l’API et la fiche affichent 25 événements par page avec total, incluent les décisions et évolutions du risque, et fournissent un export CSV complet des snapshots avant/après (limite de 10 000, lecture `REPEATABLE READ`). La recette AC-03/AC-04 couvre pagination, intégrité, limites et séparation d’accès; elle reste à exécuter. Build à vérifier; aucune migration, donnée ni déploiement.

Les évaluations fournisseurs se chargent maintenant par pages de 25 au lieu d’un tableau illimité et peuvent être exportées en CSV par tiers. Le fichier inclut chaque score, conclusion, recommandation, lien/référence d’audit, preuve déclarée, évaluateur et dates; il exclut les fichiers binaires, et dépassement de 10 000 entrées refuse le fichier. La recette SOC-11 documente pagination et périmètre. Build à vérifier; aucune migration, donnée ni déploiement.

La section réclamations d’une fiche fournisseur charge maintenant 25 dossiers par page, avec total, recherche et navigation vers le signalement source. Elle peut exporter les réclamations de ce fournisseur et de ce site en CSV via le filtre serveur existant, sans inclure les autres signalements. La matrice SOC-11 documente pagination, isolation et export. Build à vérifier; aucune migration, donnée ni déploiement.

Les contrôles de sanctions et PEP ont maintenant une saisie structurée manuelle : personne examinée, nom de la liste/source effectivement consultée, version/date, date de consultation, référence précise et rapprochement humain (aucune, potentielle, confirmée après analyse, non concluant). Une contrainte SQL relie ce rapprochement au résultat conservé et refuse les dates futures. Le nouveau contrôle PEP est distinct des sanctions; aucune liste de personnes n’est embarquée, aucune source distante n’est appelée et aucune décision réglementaire n’est automatisée. Migration 145 préparée, non appliquée; build à vérifier, pas de donnée réelle, test ni déploiement.

La fiche fournisseur affiche maintenant un rappel interne calculé par l’API à partir de la prochaine revue de la dernière évaluation : échéance dépassée, à planifier dans les 30 jours ou à venir. Le calcul utilise la date UTC du serveur et la réponse paginée, son total et le rappel proviennent du même instantané transactionnel. Aucun courriel, statut automatique ni action n’est généré. Recette SOC-11 mise à jour; build à vérifier, aucun test, migration, donnée ni déploiement.

Les pièces jointes des évaluations fournisseurs affichent maintenant l’heure limite calculée par l’API à partir de l’horodatage serveur. Le navigateur n’effectue plus son propre contrôle horaire; l’API et PostgreSQL restent la source d’autorisation. La migration 146 distingue les nouveaux dépôts (toujours limités à une heure) du cycle de vie d’un envoi existant : son évaluateur peut confirmer ou annuler l’envoi après expiration. Aucun déploiement ni donnée réelle; migration préparée, non appliquée; recette SOC-11 mise à jour et non exécutée.

Le diagnostic HLS propose maintenant une suite traçable pour chaque clause partielle ou non conforme : l’utilisateur peut préparer une action liée à la clause, avec responsable suggéré, ou ignorer la proposition en donnant un motif. Une décision d’ignorance append-only conserve l’auteur, son nom figé, le motif et la date; l’insertion d’une action liée consigne automatiquement l’acceptation. L’interface expose toutes les décisions de la clause dans l’ordre chronologique. L’API interdit de décider sur une version remplacée. Migration 147 préparée, non appliquée; build à vérifier, recette non exécutée.

Une action ouverte liée à la clause est maintenant explicitement affichée dans la suggestion et bloque les créations en doublon. Le service verrouille la clause avant de vérifier l’existence d’une action ouverte, y compris pour deux demandes concurrentes; une nouvelle action peut être créée après clôture de la précédente. Le contrat des actions expose l’identifiant de clause source. Build à vérifier; migration 147 toujours préparée, aucun test ni déploiement.

Depuis « Mes actions », le lien de source d’une action HLS ouvre maintenant son diagnostic sur le bon site et fait défiler jusqu’à la clause concernée. L’API ne retourne la source qu’aux responsables autorisés à consulter le diagnostic. Build à vérifier; aucune migration supplémentaire, recette de navigation non exécutée.

Le dialogue de vérification d’efficacité expose lui aussi la clause source d’une action HLS. Le retour passe par la même API autorisée et ouvre le diagnostic au bon emplacement. Build à vérifier; aucune migration ni donnée ajoutée, recette navigateur non exécutée.

« Ma journée » expose le même lien source pour les actions HLS, et l’export CSV inclut le référentiel, la référence, l’intitulé et l’identifiant de clause afin de préserver la traçabilité hors écran. Le libellé du lien montre aussi la référence lisible. Les métadonnées sont obtenues à travers les mêmes politiques RLS des diagnostics. Build à vérifier; aucune migration ni donnée ajoutée.

La recherche serveur de « Mes actions » et son export filtré couvrent maintenant l’intitulé de l’action, son origine, la référence et l’intitulé de clause ainsi que le référentiel HLS. La même condition filtre le compteur, la page et l’export; les métadonnées de clause restent conditionnées par la RLS. Build à vérifier; aucune migration ni donnée ajoutée.

Revue de confidentialité : les actions restent visibles aux lecteurs du site comme le prévoit le plan commun, mais une action HLS ne révèle plus dans son titre ou son origine le référentiel/la clause lorsque le compte ne peut pas lire le diagnostic. Les métadonnées structurées, les liens et la recherche source suivent aussi la RLS; l’export conserve les champs source vides. Recette RLS encore à effectuer; aucune migration ni donnée ajoutée.

### Mise à jour d’exécution — 25 novembre 2026

Build Docker de production contrats/API/Web réussi sous Node 22. Tests unitaires : 35/35; intégration PostgreSQL/HTTP : 38/38 sur base jetable; stockage S3/ClamAV : 4/4 sur base et bucket jetables. Le test stockage utilisait des UUID avec tirets pour le code documentaire, rejeté à juste titre par le validateur; son générateur produit désormais un code au format autorisé.

L’aperçu dédié est accessible à `https://84.247.137.178:3018/`. Le TLS est valide; Nginx protège l’aperçu par Basic Auth (`sentinel-next`), puis l’API fournit une identité de développement et un espace de développement structurel. L’espace contient un site et aucun document, signalement ou action métier. L’API santé répond 200. Les objets utilisent un bucket S3 privé derrière le port TLS 3020; les tests ont validé dépôt, contrôle SHA-256, antivirus, droits de téléchargement et refus d’accès non signé. Les signatures ClamAV ont été rechargées avec succès après des délais réseau temporaires.

Le déploiement reste un aperçu de développement : Next.js tourne en mode dev pour garder l’authentification de développement isolée; aucun fournisseur OIDC ni compte nominatif de production n’est configuré. Les recettes navigateur métier, les exigences encore marquées non validées dans le cahier, la revue finale des droits et la bascule vers une authentification de production restent à faire avant usage opérationnel. Le Hub sur le port 3005 et l’ancienne recette Sentinel sur 3015 n’ont pas été modifiés. Les bases et buckets de test ont été supprimés.

**Contrôle d’accès de l’aperçu :** l’unique vhost Sentinel exige Basic Auth; le port web interne est publié uniquement sur loopback et l’API de développement lie `127.0.0.1` dans le conteneur. L’identité applicative reste le compte administrateur structurel de développement, sans OIDC ni MFA; ne pas utiliser l’aperçu comme environnement opérationnel. Le vhost Sentinel émet `nosniff`, `DENY`, une politique de référent et une politique de permissions. `nginx -t` passe; sans Basic Auth le site répond 401, avec le compte l’interface et la santé API répondent 200. Le port 3005 répond toujours son 301 habituel. La configuration de l’aperçu seulement est dans `/etc/nginx/sites-available/sentinel-next`.

**Redémarrage et santé :** PostgreSQL, l’object store, ClamAV et l’app Sentinel utilisent maintenant `unless-stopped`. Compose attend PostgreSQL, le stockage et l’antivirus sains avant l’app; les sondes testent la base, l’API à travers Next.js et l’endpoint ready S3. `concurrently --kill-others` lie la vie de l’API et du Web. Test de reprise : arrêt forcé du sous-processus API, arrêt puis redémarrage automatique du conteneur app (compteur +1), retour à l’état healthy, HTTP 200 web/API. Après recréation des conteneurs, les 148 migrations et le schéma persistent, sans documents, réclamations, pièces ni actions métier. Le Hub sur 3005 reste à 301.

**Réconciliation du schéma :** la base isolée de l’aperçu a reçu les migrations 001 à 148 inclusivement par le runner Compose. Les mentions « préparée, non appliquée » des notes de fonctionnalité antérieures décrivent l’état au moment de leur rédaction; elles ne décrivent plus l’état de cet aperçu. La prochaine migration devra porter le numéro 149 et être vérifiée sur une base jetable avant déploiement. Cette application de schéma n’a créé aucun dossier métier.

**Correctif HLS :** la recette HTTP a révélé que les décisions d’ignorance et la création d’action tentaient de verrouiller en écriture des clauses volontairement immuables, ce qui produisait une erreur 500 avec le rôle applicatif. Ces opérations et la création de révision utilisent désormais le même verrou transactionnel consultatif par diagnostic, sans élargir les droits SQL. Le scénario couvre l’historique, les droits, les doublons et deux créations/révisions simultanées; il passe dans la suite 38/38.

**SOC-11 — évaluations et réclamations fournisseur :** les tests HTTP valident les rappels UTC, l’historique de 26 évaluations (pagination 25+1, ordre stable, export exhaustif, refus reader/tenant, aucune pièce binaire), ainsi que 26 réclamations liées (pagination, filtres fournisseur/site, export, refus des mauvais liens et confidentialité reader). La suite d’intégration passe 40/40 sur base temporaire.

**SOC-11 — pièces d’évaluation fournisseur :** la recette HTTP/stockage vérifie le cloisonnement des pièces en attente, le refus d’un nouveau dépôt après la première heure et la confirmation ou l’annulation d’un ticket commencé avant l’expiration. Elle a révélé puis corrigé l’application indue de la fenêtre d’une heure à la finalisation. Les 5 tests de stockage S3/ClamAV passent; la base et le bucket de recette ont été supprimés. La consultation navigateur et les autres scénarios SOC-11 restent ouverts.

**Export CSV fournisseur :** un test navigateur simulé vérifie le BOM UTF-8, l’échappement CSV, la neutralisation de formules et la présence des colonnes d’audit/preuve/évaluateur. Les tests unitaires passent à 36/36 sous Node 22; le contrôle TypeScript API/Web et contrats passe.

**Limite d’export SOC-11 :** une recette HTTP spécialisée insère 10 001 évaluations et 10 001 réclamations liées sur une base jetable; les deux exports renvoient le refus attendu HTTP 400 au-delà de 10 000. La base est supprimée. Le scénario est disponible via `npm run test:export-limits` et n’est pas inclus dans la suite d’intégration standard, car il crée volontairement un gros volume temporaire.

**CI GitHub :** le workflow `.github/workflows/verify.yml` utilise Node 22 et `npm ci`. Il démarre PostgreSQL, puis MinIO et ClamAV pour les recettes d’intégration, stockage et limite d’export sur des services éphémères. Le job attend la réponse du scanner ClamAV avant l’initialisation du bucket. Le YAML et les blocs de script embarqués ont été validés localement; l’exécution GitHub de cette version doit encore être constatée après publication.

**Contrôle navigateur de l’aperçu :** accueil HTTP 200 protégé, santé API 200 et état sans dossier métier confirmés le 25 novembre. La route SSO renvoie HTTP 503 car aucun fournisseur OIDC n’est configuré; l’aperçu reste en identité de développement. Aucun navigateur graphique/Playwright n’est disponible pour la navigation interactive. Une recette SOC-11 visuelle nécessite un fournisseur et des comptes de test; aucune donnée n’a été ajoutée à l’aperçu.

## Validation du socle et aperçu isolé — 24 novembre 2026

Une stack de développement indépendante est déployée sur `https://84.247.137.178:3018/`. Elle utilise le projet Compose, le volume PostgreSQL et le réseau `sentinel-next` dédiés; l’application écoute en privé sur 3019. Nginx impose une authentification Basic propre à cet aperçu. Le Hub (3005) et l’ancienne recette Sentinel (3015/3017) n’ont pas été modifiés. La base de l’aperçu contient le schéma uniquement : 148 migrations appliquées et zéro organisation.

La compilation Docker contrats/API/Web passe sous Node 22; les tests unitaires passent (35/35) et la recette d’intégration PostgreSQL/HTTP passe (36/36) sur une base jetable `sentinelle_recipe`, supprimée après la recette. Les migrations 117 et 140 ont été corrigées pour permettre une installation fraîche; la migration 146 corrige une parenthèse; la migration additive 148 supprime la récursion des verrous de pièces jointes. La requête des accusés de notification et les attentes obsolètes de tests anticorruption/historiques ont aussi été corrigées.

Limites de l’aperçu : le registre a refusé l’image MinIO; le stockage objet n’est donc pas activé et les parcours de fichiers ne sont pas disponibles dans cette instance. Aucun fournisseur OIDC ni compte utilisateur de test n’a été provisionné. L’entrée Basic Auth protège l’accès web, mais la base vide ne contient aucun espace entreprise à ouvrir. Aucune fixture ni donnée métier n’est conservée.
