# Matrice de recette — cahier des charges Sentinel

Référence : « Cahier des charges – Logiciel QHSE, GRC et anticorruption2 », sections 1 à 6. Statut initial : non validé. Une fonction développée ne devient validée qu'après exécution du scénario avec preuve, date, environnement et responsable de recette.

| ID | Exigence et scénario de recette | Lot | Dépendances | Preuve attendue |
|---|---|---:|---|---|
| SOC-01 | Créer, vérifier, approuver, diffuser et accuser réception d'un document ; tester version, archivage, document externe et signature | 2 | identité, stockage, notifications | journal et document signé |
| SOC-02 | Diagnostiquer une norme par clause HLS et convertir un écart en action | 3 | référentiels et plan d'actions | diagnostic, version révisée, action liée et droits site |
| SOC-03 | Cartographier processus, pilotes, risques, documents et indicateurs | 3 | identité et socle | fiche processus liée |
| SOC-04 | Enregistrer SWOT, PESTEL, parties intéressées, attentes et revue | 3 | sites et processus | historique de revue |
| SOC-05 | Déclarer NC et réclamation ; analyser 5 pourquoi/Ishikawa, coût et efficacité | 2 | fichiers et actions | dossier clôturé et preuve d'efficacité |
| SOC-06 | Suivre actions de toutes origines avec responsable, échéance et relances | 2 | notifications et identité | action et relance journalisée |
| SOC-07 | Planifier programme d'audit, checklist, constats, rapport et auditeur qualifié | 2 | qualifications et documents | rapport figé et suivi des écarts |
| SOC-08 | Générer entrées de revue de direction, compte rendu et décisions | 3 | indicateurs et actions | revue et décisions suivies |
| SOC-09 | Saisir/importer indicateurs, objectifs et seuils par site/processus/norme | 3 | processus et import | tableau et alerte |
| SOC-10 | Gérer compétences, habilitations, formations et efficacité | 3 | personnes et sites | matrice et évaluation |
| SOC-11 | Référencer et évaluer fournisseurs, audits et réclamations | 3 | tiers et audits | fiche fournisseur et évaluation |
| SOC-12 | Inventorier équipements, étalonnages, maintenances et échéances | 3 | sites et notifications | équipement et alerte |
| SOC-13 | Réaliser enquêtes de satisfaction clients et collaborateurs | 3 | personnes et permissions | enquête et résultats |
| ALIM-01 | Constituer équipe, produits, utilisations et diagrammes | 8 | sites et documents | dossier produit |
| ALIM-02 | Évaluer dangers et déterminer PRP/PRPo/CCP, limites et surveillance | 8 | risques et contrôles | plan HACCP pilote et alerte dépassement |
| ALIM-03 | Tracer lots, gérer retraits/rappels et exercice en moins de quatre heures | 8 | produits et lots | résultat de simulation chronométré |
| ALIM-04 | Suivre validation des maîtrises, laboratoire, tendances et programmes prérequis | 8 | laboratoire et documents | résultats et tendances |
| SST-01 | Évaluer risques par unité/poste/situation et établir document unique | 7 | risques et processus | document unique pilote |
| SST-02 | Analyser accidents, presque-accidents, arbre des causes et taux fréquence/gravité | 7 | incidents et heures travaillées | calculs vérifiés |
| SST-03 | Gérer visites, permis, entreprises extérieures, EPI, santé, FDS, urgences et participation | 7 | compétences, fichiers et droits sensibles | dossiers et exercices |
| ENV-01 | Évaluer aspects/impacts, significativité et cycle de vie | 7 | processus et sites | analyse environnementale |
| ENV-02 | Suivre consommations, émissions/carbone, déchets, bordereaux et urgences | 7 | indicateurs et fichiers | registre et rapport |
| ENV-03 | Suivre autorisations/permis et alertes d'échéance | 7 | obligations et notifications | permis et alerte |
| RSK-01 | Importer cartographie, paramétrer échelles et calculer risques bruts/résiduels | 3 | import et administration | matrice et calculs vérifiés |
| RSK-02 | Relier contrôles internes et tests d'efficacité aux risques, incidents, audits et actions | 4 | actions et audits | contrôle et historique |
| GOV-01 | Suivre délégations, comités et décisions | 4 | identité et actions | registre et décisions |
| GOV-02 | Plan de continuité d'activité | option | gouvernance | exercice documenté |
| CON-01 | Enregistrer obligations légales, contractuelles et volontaires avec responsable et fréquence | 4 | sources et sites | registre filtré |
| CON-02 | Évaluer conformité avec preuves, actions et taux par site/thème/texte | 4 | fichiers et actions | évaluation motivée et taux expliqué |
| CON-03 | Traiter manquements et rapporter à la gouvernance | 4 | revues et actions | rapport et suivi |
| AC-01 | Diffuser politique/code et suivre lecture et formation | 4 | documents et formations | accusés et formations |
| AC-02 | Cartographier corruption par processus/fonction/pays | 4 | risques et processus | cartographie |
| AC-03 | Évaluer dix tiers avec questionnaires, risque et revue; vérifier qu'une action inefficace propose une réévaluation motivée, que l'historique est immuable et que créateur/vérificateur sont exclus | 4 | tiers, actions, identité, migration 144 | dix évaluations et preuves de séparation des rôles |
| AC-04 | Gérer cadeaux, conflits, dons et parrainages avec seuils/validations; exporter le registre filtré en CSV | 4 | workflows et permissions | registres et décisions |
| AC-05 | Déposer et traiter alerte anonyme en accès restreint, y compris suivi secret, révocation, quotas et pièces privées | 5 | portail, stockage séparé, migrations 131–140 | dossier, réponse anonyme et contrôles d'accès négatifs |
| AC-06 | Suivre contrôles comptables et fonction anticorruption | 4 | contrôles et gouvernance | registre et revue |
| MED-01 | Dossier technique/conception relié aux risques ISO 14971 | 9 | produits, documents, risques | dossier pilote |
| MED-02 | Tracer lot/série/UDI en moins de deux heures ; valider procédés | 9 | lots et production | recherche chronométrée |
| MED-03 | Traiter matériovigilance, rappels et surveillance après commercialisation | 9 | réclamations et lots | dossier de vigilance |
| COS-01 | Gérer matières, réception, échantillons et statuts | 9 | fournisseurs et stocks | lot matière |
| COS-02 | Fabriquer, contrôler et libérer un lot par personne habilitée | 9 | production et laboratoire | dossier lot et libération |
| COS-03 | Suivre BPF, OOS, sous-traitance, cosmétovigilance et dossier produit | 9 | documents et réclamations | déviation et réclamation pilotes |
| RSE-01 | Autodiagnostic des sept questions centrales et parties prenantes | 10 | diagnostic et processus | diagnostic complet |
| RSE-02 | Suivre actions, achats responsables, indicateurs et générer rapport RSE | 10 | actions et fournisseurs | rapport fondé sur données |
| IA-01 | Surveiller sources officielles CI, Maroc, France et UE et détecter modifications | 6 | sources autorisées et corpus | journal de collecte et délai |
| IA-02 | Extraire exigences et qualifier applicabilité selon profil | 6 | corpus validé et profil | 50 textes, extraction ≥ 90 %, acceptation ≥ 80 % |
| IA-03 | Proposer évaluations et réponses avec articles, liens, confiance et validation humaine | 6 | preuves et responsable | 100 % des réponses sourcées |
| IA-04 | Alertes, synthèses mensuelles, due diligence et listes sanctions/PEP | 6 | notifications et fournisseurs de données | synthèse et revue humaine |
| IA-05 | Garantir journal des propositions/décisions, français/anglais et absence d'entraînement tiers | 6 | contrats fournisseurs | journal et clauses contractuelles |
| TECH-01 | SaaS multi-entités/sites/langues, hébergement identifié | 1, 11 | infrastructure | deux entreprises isolées |
| TECH-02 | Mobile Android/iOS avec incidents/photos et checklist hors ligne | 11 | stockage et synchronisation | parcours hors ligne et conflit |
| TECH-03 | Paramétrer formulaires, workflows, échelles et notifications | 3, 11 | administration | configurations versionnées |
| TECH-04 | Notifications dans l'application et par courriel ; PDF et Excel | 2 | traitements différés | relance et rapports |
| SEC-01 | Comptes administrés, MFA et SSO Entra | 1, 11 | fournisseur d'identité | parcours invitation/MFA/SSO |
| SEC-02 | Permissions rôle/site/module/donnée et cloisonnement enquêtes | 1, 5 | identité et RLS | tests d'isolation et accès révoqué |
| SEC-03 | Chiffrement, sauvegardes quotidiennes et plan de reprise | 1, 11 | hébergement et stockage | restauration chronométrée |
| SEC-04 | Piste d'audit immuable et signature électronique | 2, 11 | journal et prestataire | historique et signature vérifiés |
| SEC-05 | Données personnelles : législations CI, Maroc et RGPD selon usage | 11 | analyse juridique et contrats | dossier de conformité validé |
| INT-01 | Intégrer SIRH, ERP, LIMS, capteurs, messagerie et agenda via API | 11 | systèmes partenaires | échanges vérifiés par connecteur |
| INT-02 | Import/export Excel, Word, PDF et export intégral incluant fichiers | 2, 11 | stockage et contrats | export complet réimportable |
| OPS-01 | Disponibilité ≥ 99,5 %, affichage < 3 s, support français GMT et SLA | 11 | supervision et exploitation | mesures et contrat |
| LIV-01 | Paramétrage, reprise des données, formation, documentation et maintenance | 11 | lots précédents | dossier, migration et supports validés |
| OPT-01 | ISO 27001, 50001, 17025 en option | option | socle et choix client | recette spécifique |

Les cibles de délais et de performance sont des objectifs de recette, pas des résultats déjà mesurés. Les normes citées dans les exemples ne constituent pas des textes réglementaires préchargés. Les preuves doivent être liées à une version précise, avec résultat et environnement ; aucun scénario ci-dessus n'est marqué validé à ce jour.

## Avancement technique — ALIM-01, produits et utilisations prévues

Une première tranche permet de créer, rechercher et consulter par site des descriptions de produits alimentaires avec usage prévu, consommateurs visés, allergènes, conditionnement, stockage, conservation et étapes ordonnées du diagramme de fabrication. Les révisions sont append-only, avec responsable habilité et chaîne de versions contrôlée. L’équipe de sécurité des aliments est aussi gérée par site avec des rôles nommés, des personnes ayant accès au site, une limite d’un responsable actif et un journal immuable des changements motivés. Le registre ALIM-02 permet de rattacher un danger à une étape et une version du produit, de documenter cause, cotation brute gravité × probabilité (1–25), type de mesure PRP/PRPo/CCP proposé, justification, responsable et champs associés. Les seuils ne sont pas paramétrés; l’application ne conclut pas automatiquement à la criticité ni au caractère acceptable. Les propositions sont immuables et leur décision motivée doit être prise par une autre personne autorisée du site. Une première surveillance manuelle existe pour les PRPo/CCP courants approuvés : limite/critère JSON minimum-maximum obligatoire, statut recalculé serveur, historisation append-only et exigence de correction en cas de dépassement. Il n’y a pas encore de capteur, d’escalade ou de notification externe; les alertes internes d’écart sont préparées dans la migration 118, non appliquée. La migration `116_food_safety_hazards.sql` est aussi préparée mais non appliquée; aucune donnée n’a été ajoutée. Le build de production Docker contrats/API/Web est validé sous Node 22. La recette PostgreSQL/RLS/navigateur, la validation par l’équipe compétente des règles HACCP et du format des limites, et la chaîne de réponse aux écarts restent ouvertes; ALIM-01 et ALIM-02 ne sont pas validées.

Pour un danger de surveillance comportant plus de 25 relevés, vérifier le total, l’ordre, la pagination et l’absence de doublons/trous aux limites entre pages. Pendant une consultation, enregistrer une mesure et confirmer que le compteur se met à jour, que la première page revient aux mesures les plus récentes et que l’alerte d’écart reste liée à l’événement source. Vérifier l’isolation entre sites et tenants. Aucun faux relevé n’est requis; recette non exécutée.

Pour un produit ayant plus de 25 dangers courants, vérifier le total, l’ordre par étape/type/code, la navigation sans doublon ni omission, et l’accès aux fonctions de décision, révision et surveillance sur les fiches des pages suivantes. Confirmer qu’un changement concurrent pendant la lecture ne produit pas un total incompatible avec la page renvoyée. Dans les formulaires de plan d’analyses et de contrôle, retrouver un danger situé après la première page par navigation et par recherche; vérifier que le formulaire de contrôle ne propose que des dangers courants validés et que l’API continue de refuser un danger d’un autre produit.

La première tranche ALIM-03 ajoute les lots rattachés à un produit courant, des liens de généalogie entre lots, une recherche et un graphe amont/aval dédupliqué borné à 30 niveaux et 2 000 relations à l’affichage; le résultat partiel doit être signalé. La capture de rappel doit rester complète par fermeture transitive dédupliquée même dans un graphe dense. Un lot disponible peut être révisé avec un motif obligatoire; vérifier que la version antérieure et ses liens restent intacts, que la nouvelle version reçoit les relations avec un lien d’origine explicite vers chaque relation précédente, que l’historique affiche chaque révision avec son auteur et son motif, et que le périmètre d’un rappel antérieur reste inchangé. Vérifier aussi qu’une seconde révision concurrente est refusée qu’un lot non disponible ne peut pas être révisé, et qu’une version remplacée refuse les changements de statut tandis que l’historique conserve les transitions de toutes les révisions. Vérifier aussi que la migration `122_food_safety_lot_link_revisions.sql` limite le pointeur d’origine au même tenant/site et aux mêmes lots logiques; migration préparée, non appliquée. L’exercice ou retrait/rappel enregistre un périmètre de lots figé au démarrage, un journal d’opérations immuable et une durée calculée par les horodatages serveur; vérifier qu’une tentative d’envoyer ou d’insérer manuellement `occurred_at` antidaté est refusée ou remplacée par l’heure serveur. La clôture unique empêche de poursuivre le journal. Le chronomètre du dossier ouvert est visible en direct; le seuil de moins de 4 h est comparé à la clôture et reste « en cours » tant que le dossier n’est pas clos. Le PDF donne le résultat de l’exercice clôturé, ou précise que le temps d’un exercice ouvert est calculé à l’export et que le résultat reste à confirmer. Le dossier peut être imprimé/enregistré en PDF avec son périmètre capturé et son journal, sans reconstruire le graphe ni déclencher d’envoi externe; l’export identifie la révision de chaque lot capturé et précise si elle a depuis été remplacée, avec le statut actuel de cette version. Les arêtes visibles dans l’export sont aussi figées au démarrage dans la migration `123_food_safety_recall_link_scope.sql`; vérifier qu’un lien ajouté après l’ouverture n’entre pas dans l’export, et qu’une relation copiée par révision conserve l’identifiant de son lien d’origine. La liste des dossiers est recherchable par référence, motif, lot racine, code ou nom du produit racine et statut; elle est paginée par 25 avec total, lus dans une transaction `REPEATABLE READ`. Les opérations concurrentes et la clôture sont séquencées par verrouillage du dossier. Les noms des auteurs/responsables de l’ensemble des registres ALIM sont figés par les migrations `124_food_safety_actor_name_snapshots.sql` et `125_food_safety_actor_name_snapshots.sql` (préparées, non appliquées); vérifier le backfill et la lecture historique après désactivation d’un membre, tout en vérifiant que la sélection de responsables pour les nouvelles saisies reste limitée aux membres actifs. Aucun import ERP, client, expédition, courriel ou notification réelle n’est branché. Les statuts de quarantaine/libération ne pilotent pas encore un stock. La migration 116, étendue aux lots et rappels, n’est pas appliquée et aucune donnée n’est créée. Recette base/RLS, cycles de généalogie, cohérence du périmètre, export avec texte utilisateur échappé, clôture concurrente, volumétrie et exercice réel chronométré restent requis; le critère de rappel en moins de quatre heures n’est pas démontré.

ALIM-04 ajoute l’historique de validation/vérification indépendant des dangers, des plans laboratoire avec résultats qualitatifs ou numériques, le recomptage serveur des verdicts numériques sur les plages configurées et les journaux d’exécution des programmes prérequis (nettoyage, nuisibles, hygiène, allergènes, food defense/fraud). Les plans et programmes peuvent être désactivés par une décision motivée immuable; les historiques restent consultables et aucune nouvelle exécution ne peut être ajoutée. Les résultats acceptent une prochaine échéance explicite; le centre de notifications calcule à la consultation un rappel dans les 30 jours avant cette date pour le responsable. Aucun worker ou courriel n’est configuré et le champ fréquence libre n’est pas interprété automatiquement. La tendance présentée est descriptive (volumes, écarts, dernière date et historique) et ne vaut pas interprétation HACCP/réglementaire. Les contrôles, résultats et exécutions acceptent maintenant les pièces privées gérées par le système commun; leurs fichiers vérifiés gardent une empreinte et un historique de cycle de vie. Aucun LIMS ou capteur n’est relié. Les migrations `117_food_safety_assurance.sql` et `119`–`121` sont préparées mais non appliquées; aucun résultat, programme ou fichier fictif n’est ajouté. À recetter : limites et unités, références intersites, résultats non conformes/correctifs, indépendance et historique, désactivation et double soumission, rappels et acquittements, tendances, rôles/RLS, droits de lecture/ajout/téléchargement des pièces et règles HACCP approuvées par l’équipe compétente.

## Avancement technique — SST-01, évaluation des risques professionnels

La migration `096_safety_risk_work_context.sql` ajoute au registre commun le contexte unité de travail, poste, situation dangereuse et personnes exposées. Les nouveaux risques classés « santé et sécurité » doivent renseigner ces champs; les anciennes fiches restent accessibles et doivent être complétées lors de leur prochaine réévaluation. Le menu ISO 45001 ouvre le filtre SST et produit un document imprimable à partir des risques non archivés, cotations, mesures et responsables réellement enregistrés. Les liens aux actions correctives restent dans le plan commun. Migration non appliquée; la méthode DUERP, le contenu métier, la recette PostgreSQL/navigateur et la validation restent à effectuer; SST-01 demeure non validée.

## Avancement technique — SST-02, accidents, causes et taux

Les migrations `097_safety_report_fields.sql` et `099_safety_cause_tree.sql` ajoutent aux incidents/presque-accidents une classification SST, unité de travail, personnes touchées et jours perdus; un arbre hiérarchique de causes est éditable avec une racine, sans cycle, et devient requis avant le plan d’actions. `098_safety_hours_worked.sql` ajoute les heures travaillées par site/mois, méthode et preuve; les corrections sont append-only. L’écran affiche accidents, presque-accidents, blessures, jours perdus, TF (accidents avec arrêt/décès × 1 000 000 / heures) et TG (jours perdus × 1 000 / heures). Les taux ne sont présentés que lorsque tous les mois de la période ont des heures saisies; la formule est explicitée à l’écran et devra être confirmée selon la méthode de calcul retenue par l’organisation. Les événements sont limités aux signalements SST ayant quitté le statut initial « reported »; ceux encore déclarés ne sont pas inclus dans les agrégats. Aucun accident ni relevé d’heures fictif n’est créé. Migrations non appliquées; recette PostgreSQL/RLS, navigateur et validation du calcul restent ouvertes; SST-02 demeure non validée.

## Avancement technique — SOC-02, diagnostic HLS par clauses

La migration `079_hls_diagnostics.sql` ajoute les diagnostics HLS saisis par les responsables, les évaluations de clauses avec justificatifs et responsables, et des versions immuables avec révision attendue. L’écran « Diagnostic HLS » permet création, consultation et révision. Les clauses partielles ou non conformes peuvent produire une action dans le plan commun, attribuée à un responsable habilité et rattachée à la clause. Les contrôles SQL et API limitent chaque diagnostic à un tenant et un site; aucun texte normatif ni donnée de démonstration n’est préchargé. La migration n’est pas appliquée; compilation et recette PostgreSQL/navigateur restent ouvertes. SOC-02 demeure non validée.

## Avancement technique — SOC-05

Le dossier de signalement inclut les 5 pourquoi et six familles Ishikawa, enregistrées avec la révision et le journal du dossier. Le cycle de non-conformité avec analyse, actions et vérification indépendante a été exercé par tests API/PostgreSQL locaux, y compris le contrôle de version et la validation des champs. Une recette navigateur, les preuves sur l'environnement pilote avec identités réelles et le parcours complet de réclamation restent nécessaires : l'exigence n'est pas encore validée.

## Avancement technique — SOC-01

Le registre documentaire est paginé ; les responsables du site peuvent consulter les confirmations horodatées d'une version publiée ou archivée. Un test API/PostgreSQL local couvre publication, confirmation idempotente et restriction des accès. La diffusion ciblée, les relances, la signature et la recette navigateur restent à réaliser ; l'exigence reste non validée.

## Avancement technique — SOC-05 et INT-02

Le registre des signalements et son export CSV sont filtrables et respectent la confidentialité propre au déclarant. Un test API/PostgreSQL local a parcouru plusieurs pages et comparé les résultats d'un responsable et d'un lecteur. Il ne remplace pas la recette navigateur ni l'export intégral incluant les pièces jointes ; les exigences restent non validées.

## Avancement technique — SOC-06

Une vérification motivée et indépendante peut être ajoutée à une version clôturée d'action. L'historique est conservé et une réouverture invalide la décision courante ; un test API/PostgreSQL local vérifie rôles, reprise et changement de version. La recette navigateur, les pièces justificatives et les relances restent nécessaires ; l'exigence n'est pas validée.

## Avancement technique — SOC-01, diffusion ciblée

Des destinataires habilités peuvent être désignés sur une version publiée ; leur confirmation est rapprochée de la liste nominative. Des tests API/PostgreSQL locaux couvrent droits, doublons et confirmation. Les notifications, relances, annulations et la recette navigateur restent ouvertes : SOC-01 demeure non validée.

## Avancement technique — SOC-01 et TECH-04

La diffusion ciblée crée une notification interne visible seulement par le destinataire autorisé pendant la publication de la version. Des tests locaux couvrent création, déduplication, lecture et masquage au remplacement. Les courriels, les relances et la recette navigateur restent nécessaires ; les exigences demeurent non validées.

## Avancement technique — SOC-01, annulation

Les responsables peuvent annuler une affectation avec motif et conserver sa preuve de lecture antérieure ; la notification associée est masquée. Les tests API/PostgreSQL locaux couvrent droits et reprise. La réaffectation, les relances et la recette navigateur restent nécessaires ; l'exigence reste non validée.

## Avancement technique — SOC-01 et TECH-04, relances

Les responsables peuvent déclencher une relance interne nominative, limitée à une par 24 heures, pour une lecture attendue ; la notification disparaît après confirmation. Les tests locaux couvrent droits, reprise et fréquence. Les relances automatiques et par courriel ainsi que la recette navigateur restent nécessaires ; les exigences demeurent non validées.

## Avancement technique — SOC-01, sélection et suivi

La recherche paginée propose les destinataires actifs habilités sur le site ; l'historique des relances est consultable par les responsables. Des tests locaux couvrent recherche et restrictions. La recette navigateur et les relances par courriel restent nécessaires ; l'exigence reste non validée.

## Avancement technique — AC-03 et AC-04

Un premier registre persistant couvre tiers, évaluations, cadeaux/invitations et conflits ; un test local crée dix tiers et suit les fiches. Les questionnaires structurés, seuils, circuits, preuves, recette navigateur et exploitation réelle restent à développer ou vérifier. Les exigences demeurent non validées.

## Avancement technique — synthèse anticorruption filtrée et exportée

La synthèse agrège les données du site sélectionné ou de tous les sites accessibles. Les filtres de période bornent les dates de création des fiches et les dates planifiées des essais; les revues dépassées restent calculées à la date UTC courante. L’export CSV reprend les métriques visibles, le périmètre, les dates et l’horodatage serveur, avec échappement et neutralisation des formules de tableur. Aucun enregistrement n’est inclus dans cet export d’indicateurs. Les essais planifiés échus sont signalés à la consultation avec intitulé, contrôle, site, échéance et vérificateur; le lien ouvre le registre. L’alerte est dérivée des données courantes, sans notification persistée, courriel ni tâche périodique. Le build de production Docker est à relancer; filtres, agrégats et affichages restent à recetter sur PostgreSQL et dans le navigateur.

## Avancement technique — contrôles anticorruption, preuves et cadence des essais

Les essais terminés peuvent inclure des fichiers privés contrôlés (type, taille, SHA-256), jusqu'à 20 pièces par essai. Un envoi en attente bloque la finalisation; les noms et empreintes des fichiers prêts sont figés avec le manifeste. Un intervalle de 1 à 60 mois peut être configuré par contrôle; après chaque essai terminé, un prochain essai est créé atomiquement à partir de la date de réalisation, avec le vérificateur désigné et un lien unique vers l'essai source. Aucun essai automatique n'est produit avant qu'une fréquence soit configurée et qu'un premier essai soit terminé; une fréquence nulle désactive la récurrence suivante et un contrôle clôturé ne programme pas la suite. Les migrations `060_control_test_attachments.sql` et `061_control_test_frequency.sql` ne sont pas appliquées. Le build Docker est à vérifier; tests PostgreSQL, droits, concurrence et recette navigateur restent à réaliser.

## Avancement technique — AC-03 et AC-04, questionnaires et décisions

Une évaluation de tiers inclut cinq réponses structurées et une décision humaine motivée ; un registre des dons et parrainages est ajouté. Des tests locaux couvrent l'enregistrement et la concurrence. Les seuils, circuits, preuves et recette navigateur restent nécessaires ; les exigences demeurent non validées.

## Avancement technique — AC-02 et AC-06

Une catégorie de risque corruption permet une première cartographie par processus, fonction et pays ; des contrôles peuvent être liés aux risques. Un scénario API/PostgreSQL local couvre risque, contrôle et action. Les essais de contrôle et la recette métier restent nécessaires : les exigences ne sont pas validées.

## Avancement technique — RSK-02 et AC-06

Les essais de contrôle anticorruption peuvent être planifiés et réalisés avec résultat et référence de preuve. Un scénario API/PostgreSQL local couvre le parcours et le vérificateur. La liaison directe d'une action à un essai, les fichiers et la recette métier restent nécessaires ; les exigences demeurent non validées.

## Avancement technique — RSK-02, actions correctives

Un essai de contrôle partiellement efficace ou non efficace peut générer une action visible dans le plan commun. Le scénario local couvre création, reprise et clôture. Les justificatifs et la recette métier restent nécessaires ; l'exigence demeure non validée.

## Avancement technique — AC-02 à AC-06, suivi consolidé

Une vue consolidée présente les dossiers et activités anticorruption enregistrés, les évaluations et décisions en attente, les essais et actions. Des tests locaux couvrent les agrégats. Elle ne remplace pas la recette des parcours ni les rapports de gouvernance requis ; les exigences demeurent non validées.

## Avancement technique — AC-04, seuils

Les cadeaux et dons disposent de seuils versionnés par site et devise ; le dépassement nécessite une décision administrateur. Des tests API/PostgreSQL locaux couvrent égalité, dépassement et changement de montant. Les circuits multi-étapes et la recette navigateur restent nécessaires ; l'exigence demeure non validée.

## Avancement technique — AC-03 et AC-04, dossiers tiers

Les évaluations, cadeaux, conflits et dons liés à un tiers peuvent être consultés depuis sa fiche. Des tests locaux couvrent les liens et leur périmètre. La recette métier et les autres exigences des circuits restent nécessaires ; AC-03 et AC-04 demeurent non validées.

## Avancement technique — AC-03, profil des tiers

La fiche d'un tiers permet de saisir ses informations d'identification, son activité et sa structure de propriété ; elle affiche sa dernière évaluation. Un test local couvre le parcours. Les preuves, les contrôles externes et la recette de dix évaluations restent à réaliser ; AC-03 demeure non validée.

## Avancement technique — SOC-03 et SOC-09

Un registre relie les processus à leurs risques, documents et indicateurs ; les mesures sont comparées aux objectifs. Les échéances mensuelles, trimestrielles et annuelles sont calculées depuis la dernière mesure ou, en son absence, la création de l'indicateur. Un rappel non lu apparaît dans la boîte du responsable et son reçu est conservé pour la période mesurée; après une nouvelle mesure, la prochaine échéance pourra générer un rappel distinct. Les revues échues des risques actifs et obligations actives produisent aussi un rappel au responsable; changer la date de revue crée une nouvelle échéance suivie séparément. La fréquence « autre » reste à suivi manuel. Les migrations `062_process_indicator_reminder_receipts.sql` et `063_governance_review_reminder_receipts.sql` ajoutent les reçus append-only et n'ont pas été appliquées. Le build Docker et la recette PostgreSQL/navigateur restent à vérifier; SOC-03 et SOC-09 demeurent non validées.

## Avancement technique — SOC-03, interactions entre processus

Les processus actifs d'un même site peuvent être reliés par une interaction orientée (« alimente », « soutient », « contrôle »), décrite et consultable depuis les deux fiches. Les règles API, les clés composites et RLS interdisent les auto-liens et les liens intersite/intertenant; les enregistrements sont append-only. La migration `047_process_interactions.sql` est présente dans le dépôt, mais n'a pas été appliquée dans le cadre de ce travail; les routes et la recette PostgreSQL/navigateur restent à vérifier sur une base de développement. La vue graphique, l'import CSV et l'impression/enregistrement PDF navigateur sont développés ; SOC-03 demeure non validée.

Une vue graphique par site présente les processus en couloirs par catégorie et les interactions orientées. La sélection d'un nœud ouvre sa fiche. Un bouton d'impression isole la cartographie et prépare une feuille A3 paysage enregistrable en PDF. Un export CSV distinct inclut les processus actifs/archivés, les interactions et les liens vers risques/documents sur un site sélectionné ou tous les sites autorisés; les valeurs textuelles sont neutralisées contre l'injection de formules. L'import accepte cet export, affiche son contenu avant envoi, exige un site cible explicite et valide les pilotes, codes, relations et liens existants dans ce site. L'écriture API est transactionnelle et limitée à 500 processus et 5 000 relations/liens. L'API borne la réponse de cartographie à 100 processus, expose `hasMore` et respecte le tenant/site de session. Build local effectué; export/import réels, migration et recette navigateur/PostgreSQL restent à effectuer ; SOC-03 demeure non validée.

Les objectifs d'indicateurs sont maintenant révisables sans modification des versions précédentes. Une nouvelle version conserve son prédécesseur; historique et mesures antérieures restent consultables, et les nouvelles mesures ciblent la version courante. La migration `048_process_indicator_revisions.sql`, la concurrence entre révision et saisie de mesure, puis la recette PostgreSQL/navigateur sont à valider. SOC-09 demeure non validée.

## Avancement technique — import d'indicateurs SOC-09

L'écran des indicateurs accepte un CSV séparé par point-virgule avec intitulé, unité, objectif, sens, fréquence et référentiel. Il contrôle les formats et limites avant envoi, y compris les champs CSV cités et les retours à la ligne; l'API vérifie chaque responsable et exécute le lot en transaction. L'export des objectifs courants parcourt toutes les pages; son format correspond à l'import et neutralise les formules de tableur. Un export historique séparé comprend toutes les versions, leurs responsables et toutes leurs mesures; chaque ligne associe une mesure à sa version, et une version sans mesure reste présente. Le référentiel est conservé sur chaque révision d'objectif. Le build de production Docker passe; la migration `049_process_indicator_standards.sql`, l'import/export réel depuis le navigateur et la recette PostgreSQL restent à effectuer. Aucune donnée n'a été importée; SOC-09 reste non validée.

## Avancement technique — SOC-04, parties intéressées

Un premier registre réel par site conserve le type de partie, ses besoins/attentes, la surveillance, un responsable et la date de revue. Les révisions sont append-only et consultables; le périmètre est contrôlé par tenant/site et le responsable par habilitation. La migration `050_interested_parties.sql` n’a pas été appliquée et le parcours n’a pas encore été essayé sur PostgreSQL ni dans le navigateur. SWOT/PESTEL et revue formelle restent ouverts; SOC-04 demeure non validée.


### Avancement technique — SOC-04, SWOT et PESTEL

Le module de contexte inclut une analyse SWOT/PESTEL versionnée par site. Il conserve le facteur, son effet, la réponse prévue, le responsable et la date de revue. Les contraintes valident le cadre et sa catégorie, l’accès au site et l’habilitation du responsable. La compilation de production locale passe. La migration `051_context_factors.sql` n’a pas été appliquée; la revue formelle et la recette PostgreSQL/navigateur restent à faire. SOC-04 demeure non validée.


### Avancement technique — SOC-04, revue de contexte

Le module conserve les dates de revue, participants autorisés sur le site, ordre du jour, synthèse et décisions dans un compte rendu versionné. À sa création, il photographie les parties intéressées et facteurs de contexte enregistrés; la capture expose ses totaux et indique toute limite de 100 éléments. Les révisions gardent la capture initiale et l’historique immuable. Le build local passe. La migration `052_context_reviews.sql` n’a pas été appliquée; l’isolation, les participants, le snapshot et les révisions restent à recetter sur une base de développement et dans le navigateur. SOC-04 demeure non validée.

## Avancement technique — SOC-08, entrées de revue de direction et suites

Le snapshot du compte rendu inclut les indicateurs de performance issus des agrégats existants, ainsi que les résultats des indicateurs de processus. Les comptes sont calculés sur le site entier et datés à la capture; les listes longues signalent leur troncature. Le responsable de chaque action de suivi est contrôlé sur le site, et les actions apparaissent dans le plan partagé via un lien versionné au compte rendu. La version sélectionnée peut être imprimée ou enregistrée en PDF; le document reprend son snapshot figé et ses suites, sans recalculer les indicateurs. La migration `053_management_review_actions.sql` et la recette base/navigateur restent à effectuer. Aucun test, migration active, import de donnée ou déploiement n'a été exécuté pour ce lot; SOC-08 demeure non validée.

## Avancement technique — SOC-07, programme annuel et approbation

Le programme annuel par site comporte objectifs, méthode/critères, ressources, budget et missions d'audit réellement planifiées. Les missions doivent être dans le même site et la période; leur état et leurs caractéristiques sont figés dans la version à la soumission. Le brouillon est modifiable avec révision attendue; la soumission fige le contenu et les missions. Le workflow distinct conserve création, soumission, approbation ou retour motivé par une personne différente de l'auteur et du soumissionnaire; toute révision crée une version immuable. La migration `055_audit_team.sql` ajoute les co-auditeurs, experts, observateurs et traducteurs, la justification/version de chaque changement et le contrôle de qualification des co-auditeurs au démarrage. La migration `065_auditor_qualification_verification.sql` enregistre un contrôle humain indépendant (méthode, source, résultat et constat); la dernière vérification doit être positive avant tout démarrage ou remplacement. `066_auditor_qualification_attachments.sql` rattache des justificatifs binaires privés, exige un fichier prêt pour un résultat positif, gèle les fichiers après vérification ou démarrage et inclut leurs empreintes dans le snapshot et le rapport. La migration `064_audit_team_replacements.sql` autorise la suspension motivée d’un membre pendant une mission et son remplacement par un co-auditeur qualifié; le contrôle de validité et l’instantané de la preuve sont enregistrés avec l’événement. La migration `056_audit_template_lifecycle.sql` ajoute retrait/restauration motivé et historisé des modèles; un modèle retiré ne peut plus être publié en nouvelle version ni appliqué. La migration `057_audit_template_sharing.sql` partage une version précise entre sites du même tenant avec droits de gestion sur les deux sites, révocation historisée et provenance au rapport final. La migration `058_audit_attachments.sql` relie les fichiers privés aux audits planifiés/en cours, vérifie les octets et empreintes, bloque la finalisation avec un envoi en attente et fige les preuves dans le rapport. La migration `059_audit_report_distribution.sql` diffuse à des responsables déjà habilités une notification interne qui ouvre le rapport figé; les reçus de lecture et annulations motivées sont historisés, sans envoi de courriel. Les migrations `054`–`059` et `064`–`066` ne sont pas appliquées. Le build de production local via Docker passe; concurrence, droits RLS, recette PostgreSQL/navigateur et parcours métier restent à vérifier; SOC-07 demeure non validée.

## Avancement technique — SOC-07, rappel de qualification

Les qualifications d’auditeur dont la validité expire dans les 30 jours ou est échue apparaissent dans la boîte de notifications du titulaire, sauf révocation. La lecture est conservée par qualification et échéance dans la migration `067_auditor_qualification_reminder_receipts.sql`. Cette évolution n’envoie pas de courriel et n’active pas de traitement périodique. Migration et scénario de recette PostgreSQL/navigateur restent à effectuer; SOC-07 demeure non validée.

## Avancement technique — SOC-10, compétences et formations

Les migrations `080_competency_records.sql` à `082_competency_attachments.sql` ajoutent un registre append-only des évaluations de compétences, formations et habilitations, avec membre, niveau facultatif, résultat, organisme, dates, évaluateur indépendant et fichiers privés vérifiés par intégrité et antivirus. La migration `092_competency_training_effectiveness.sql` permet d’enregistrer une évaluation d’efficacité structurée (efficace, partielle, inefficace), reliée à une formation antérieure de même compétence, du même membre et du même site; ce suivi reste append-only. Les pièces ne peuvent être ajoutées que par un responsable habilité durant l’heure suivant l’inscription; elles restent ensuite consultables, sans modification du dossier historique. Les échéances à 30 jours et échues apparaissent dans la boîte de notifications du membre, avec accusé de lecture immuable par date de validité; un dossier plus récent pour la même compétence remplace le rappel précédent. Aucun membre, compétence ou dossier fictif n’est créé. Les migrations ne sont pas appliquées et la recette PostgreSQL, antivirus, stockage S3 et navigateur reste à effectuer; SOC-10 demeure non validée.

## Avancement technique — SOC-11, évaluation qualité des fournisseurs

Les migrations `083_supplier_evaluations.sql` et `084_supplier_evaluation_actions.sql` ajoutent un historique append-only d’évaluations fournisseurs relié au registre anticorruption existant : scores distincts de qualité, livraison, service, conformité et durabilité (1–5), nombre de réclamations, référence d’audit, preuve, conclusion, recommandation humaine et prochaine revue. L’évaluateur doit être différent de la personne ayant créé le dossier tiers; un tiers déjà évalué ne peut plus être reclassé sous un autre type de relation. Une recommandation conditionnelle ou suspendue peut ouvrir des actions attribuées dans le plan commun; la base refuse ce lien pour une recommandation approuvée. La migration `089_supplier_evaluation_attachments.sql` ajoute les pièces justificatives privées; l’évaluateur peut les déposer pendant une heure et les responsables habilités du site peuvent ensuite les consulter. La migration `090_supplier_evaluation_audit_link.sql` relie facultativement l’évaluation à un audit terminé avec rapport finalisé du même site, tout en conservant la référence textuelle pour les audits externes. La migration `091_supplier_complaint_links.sql` permet de rattacher une réclamation du workflow incidents/NC à un fournisseur du même site; la fiche fournisseur donne accès au dossier et à ses actions. Le lien est immuable et interdit le reclassement ultérieur du tiers. L’écran n’affiche pas de score global calculé et n’importe aucun résultat fictif. Les migrations ne sont pas appliquées; la recette PostgreSQL, antivirus, navigateur et métier reste ouverte; SOC-11 demeure non validée.

## Avancement technique — SOC-01, retrait sans remplacement

Une publication peut être retirée avec motif sans créer immédiatement de version de remplacement. Le statut de retrait est distinct de l’archivage, l’historique conserve la décision, la version retirée et ses preuves restent consultables, et la création d’une version ultérieure est permise. Un retrait concurrent ou pendant un autre circuit documentaire doit être refusé. La migration `068_document_publication_withdrawal.sql` n’a pas été appliquée; recette PostgreSQL/navigateur à réaliser. SOC-01 demeure non validée.

## Avancement technique — SOC-01/SOC-05, scan antivirus des pièces jointes

La finalisation transmet le flux de l’objet temporaire à ClamAV avec le protocole `INSTREAM` avant de créer la copie finale. Les détections virales sont rejetées; une panne du scanner bloque la promotion et laisse le fichier indisponible. La configuration de stockage exige un hôte ClamAV et un service isolé est fourni dans le profil Docker de stockage. Aucune recette antivirus ni aucun fichier n’a été exécuté/importé dans cette étape. Le build a été vérifié; l’essai ClamAV de bout en bout reste à faire. Un outil report-only de réconciliation distingue les objets S3 sans référence et les références en base sans objet; il ne supprime rien et doit être exécuté sur une base de développement. La rétention et la purge restent ouvertes; SOC-01/SOC-05 non validées.

## Avancement technique — TECH-04, préférences de notifications internes

La boîte de notifications permet à chaque membre et organisation de désactiver l’affichage des attributions d’actions, commentaires, documents attribués ou rapports d’audit. Les événements désactivés sont exclus de la liste et du compteur sans effacer leur reçu; les rappels d’échéance restent visibles. Les choix sont stockés avec RLS et la migration `072_notification_preferences.sql`. Cette évolution ne fournit pas d’e-mail, SMS, push, relance périodique ni file de livraison externe. La migration et la recette PostgreSQL/navigateur restent à réaliser; TECH-04 demeure non validée.

## Avancement technique — discussions des revues de contexte

Les comptes rendus versionnés de revue de contexte, facteurs SWOT/PESTEL, parties intéressées, indicateurs de processus, programmes annuels et modèles d’audit disposent maintenant de commentaires attribués et append-only, avec reprise idempotente. L’accès hérite du site source et de la visibilité du parent; les commentaires d’un élément versionné restent associés à son identifiant précis. Les modèles partagés ne permettent pas aux membres du site destinataire d’écrire sur le modèle source. Les migrations `073_context_review_comments.sql` à `078_audit_template_comments.sql` étendent la liste des parents autorisés. Migration et recette PostgreSQL/navigateur restent à réaliser; SOC-04/SOC-07/SOC-09 demeurent non validées.

## Avancement technique — TECH-SEC, dépendances

Les quatre avis npm (deux hauts, deux modérés) ont été corrigés par des overrides transitoires compatibles avec NestJS 11/Swagger : `multer` 2.5.0 et `js-yaml` 5.5.0. `npm audit` et l’audit exécuté par `npm ci` renvoient zéro vulnérabilité pour le lockfile courant. Le build Docker des contrats/API/Web passe; aucune recette fonctionnelle n’a été lancée dans cet incrément.


## Avancement technique — SOC-12, équipements et échéances

Les migrations `085_equipment_register.sql` à `087_equipment_attachment_permissions.sql` ajoutent un inventaire par site (étiquette unique, série, emplacement, criticité, intervalle d’étalonnage et responsable habilité) et un historique append-only d’inspections, maintenances, réparations et étalonnages. Chaque événement porte résultat, conclusion, preuve et échéance. Les pièces binaires sont privées et réutilisent le contrôle d’intégrité/antivirus; leur ajout est limité à l’auteur durant la première heure, puis elles restent consultables. Le responsable reçoit des rappels internes dans les 30 jours et après échéance, avec accusé immuable; seul l’événement courant d’un équipement produit un rappel. Le registre, la recherche, la saisie et la consultation sont présents dans l’interface. Aucun équipement ni événement fictif n’est créé. Les migrations ne sont pas appliquées; SOC-12 demeure non validée en attente de recette PostgreSQL, stockage/antivirus et navigateur.


## Avancement technique — SOC-13, enquêtes de satisfaction

La migration `088_satisfaction_surveys.sql` permet aux responsables de créer des questionnaires distincts clients/collaborateurs et d’émettre des liens anonymes à usage unique. Le lien n’est pas associé à une identité; le stockage des réponses est inaccessible en lecture directe au rôle applicatif. La page publique accepte les réponses sur échelle de 1 à 5; le verrou de la ligne enquête sérialise les réponses avec sa clôture et refuse les envois qui suivent celle-ci. Les synthèses ne révèlent ni répartition ni moyenne avant cinq réponses. Le responsable peut générer les liens, consulter les agrégats et clôturer une enquête. Aucun répondant ou résultat n’est préchargé. Migration non appliquée; restent recette SQL/RLS, sécurisation opérationnelle des liens, navigateur et validation confidentialité; SOC-13 non validée.


### Complément SOC-11 — pièces justificatives

La migration `089_supplier_evaluation_attachments.sql` rattache des fichiers privés aux évaluations fournisseurs. L’évaluateur peut les déposer dans l’heure; les responsables habilités du site peuvent ensuite les consulter. Les règles d’intégrité, de taille/type et de scan antivirus sont reprises du socle pièces jointes. La migration `090_supplier_evaluation_audit_link.sql` relie aussi une évaluation à un audit terminé avec rapport finalisé sur le même site; la référence libre couvre les audits externes. La migration `091_supplier_complaint_links.sql` rattache les réclamations du workflow incidents/NC au fournisseur concerné et les rend consultables depuis sa fiche. L’association est immuable et contrôlée par tenant, site et type de tiers. Les migrations sont appliquées à l’aperçu isolé. Les recettes HTTP du cycle de vie des pièces et de l’historique/export sont réussies sur base temporaire; les réclamations liées et le navigateur restent à vérifier, SOC-11 demeure non validée.

## Avancement technique — ENV-01 à ENV-03, maîtrise environnementale

Les migrations `093_environmental_permits.sql` et `094_environmental_aspects.sql` préparent un registre tenant/site des permis et une analyse des activités, aspects, impacts, étapes du cycle de vie et conditions normales/anormales/d’urgence. Les permis et évaluations sont append-only; les renouvellements et révisions conservent leurs versions précédentes. Le score de significativité est calculé en base (gravité × fréquence, échelles 1–5, seuil explicite par fiche); une obligation légale rend l’aspect significatif. La migration `095_environmental_monitoring.sql` ajoute des relevés append-only de consommation, émissions, déchets et situations d’urgence, avec dates de période, responsable et référence de preuve. Les déchets exigent un numéro de bordereau. Le calcul kg CO₂e est facultatif et requiert un facteur et sa source, tous deux saisis; aucun facteur n’est prédéfini. Les urgences conservent description et réponse, et peuvent pointer vers un aspect courant du même site. L’écran Environnement regroupe ces trois registres. Aucune donnée fictive n’est créée. Migrations non appliquées; restent recettes PostgreSQL/RLS, navigateur et validation métier; ENV-01/02/03 demeurent non validées.

## Avancement technique — SST-03, permis de travail

Le premier sous-parcours SST-03 gère les permis de travaux à chaud, espaces confinés, travaux électriques, hauteur, excavation et autres travaux à risques. Le dossier consigne entreprise extérieure, intervenants, superviseur habilité, lieu, plage horaire, dangers, mesures/isolation/EPI et plan d’urgence. La préparation, l’autorisation indépendante, la clôture et l’annulation produisent des révisions append-only; la base refuse une autorisation par la même personne qui a préparé le permis. Migration `100_safety_work_permits.sql` préparée sans exécution. Les visites, gestion complète des entreprises, suivi des EPI, santé au travail, registre FDS et exercices/participation restent à développer. Données médicales exclues de ce premier incrément; recette PostgreSQL/RLS et navigateur à effectuer; SST-03 demeure non validée.

## Avancement technique — SST-03, accueil des visiteurs et entreprises extérieures

Un registre de visites par site permet de planifier l’entreprise, l’intervenant, l’hôte, l’objet de la présence, les consignes d’urgence et le créneau. Les événements d’accueil (entrée après confirmation de la communication des consignes), sortie et annulation sont append-only et horodatés côté serveur; les transitions concurrentes sont sérialisées. La migration `101_safety_visitors.sql` est préparée sans exécution. Le registre stocke des données minimales d’identité et ne collecte pas de donnée médicale ou de pièce d’identité. La gestion des qualifications/assurances des entreprises et les volets EPI, FDS, santé au travail, exercices et participation restent à développer; SST-03 demeure non validée.

## Avancement technique — SST-03, attribution et suivi des EPI

Le registre EPI permet l’attribution nominative par site avec étiquette, type, fabricant/modèle, référence normative, date de mise à disposition et prochaine échéance. Les contrôles périodiques sont append-only; un résultat non conforme retire l’EPI des attributions actives. Le retour est également historisé, et un même EPI ne peut pas être attribué simultanément à deux personnes. La migration `102_safety_ppe.sql` est préparée sans application. Le rattachement de preuves binaires et les rappels périodiques restent ouverts; SST-03 reste non validée.

## Avancement technique — SST-03, registre des FDS

Le registre relie chaque produit, fournisseur, emplacement, synthèse de dangers et échéance de revue à une version précise d’un document publié/archivé sur le même site. Une nouvelle FDS crée une révision append-only, conserve les versions antérieures et met à jour l’indicateur d’échéance; l’écran distingue les fiches en retard ou à revoir sous 30 jours. Aucun document ou produit fictif n’est créé. La migration `103_safety_sds.sql` est préparée sans application; recette des droits et du navigateur encore nécessaire. SST-03 demeure non validée.

## Avancement technique — SST-03, exercices d’urgence

Les responsables peuvent planifier des exercices avec scénario et objectifs, puis enregistrer la date réelle, participants, atteinte des objectifs, temps d’évacuation et constats. L’historique des plans/compte rendus est append-only. Une action corrective facultative est créée dans le plan commun avec responsable et échéance dans la même transaction que le compte rendu; elle est liée à l’exercice et visible dans « Mes actions ». La migration `104_safety_emergency_exercises.sql` est préparée sans application. Aucun exercice ou participant fictif n’est créé; recette PostgreSQL/RLS et navigateur restent à faire; SST-03 demeure non validée.

## Avancement technique — SST-03, participation et remontées terrain

Un canal dédié permet aux membres du site de signaler une situation dangereuse ou une proposition d’amélioration, avec unité de travail et niveau d’urgence. L’auteur peut consulter son dossier; les responsables habilités du site voient les saisines et y répondent, tandis que les autres lecteurs n’accèdent pas aux signalements d’autrui. Le parcours est nominatif au système et n’annonce pas l’anonymat. Les réponses et statuts sont append-only; une action corrective peut être créée atomiquement et reliée au plan commun. La migration `105_safety_participation.sql` est préparée sans application. Les signalements urgents doivent aussi suivre les consignes locales immédiates. Aucun signalement fictif n’est créé; recette RLS/navigateur à réaliser; SST-03 reste non validée.

## Avancement technique — SST-03, entreprises extérieures

Le registre permet d’évaluer par site le périmètre des prestations, le niveau de risque, l’assurance et sa date d’expiration, les qualifications sécurité et une preuve documentaire versionnée. La soumission reste en attente; l’approbation, l’approbation conditionnelle ou la suspension exige une décision motivée par un responsable autre que le déposant. Les révisions sont append-only. Une nouvelle visite peut désormais être liée à une entreprise courante évaluée et assurée jusqu’à la fin du créneau. Migration `106_safety_contractors.sql` préparée sans exécution; les anciennes visites restent possibles sans lien rétroactif. Les attestations doivent être des documents publiés/archivés du site. Recette PostgreSQL/RLS et navigateur à réaliser; SST-03 reste non validée.

## Avancement technique — SST-03, rendez-vous de santé au travail

Le volet santé est séparé en deux registres : l’employeur peut planifier/suivre le rendez-vous, mais les résultats d’aptitude (apte, apte avec réserves, inapte temporairement ou inapte) sont conservés dans une table distincte dont la politique RLS n’autorise que le salarié et le professionnel désigné. Aucun diagnostic, symptôme ou commentaire clinique n’est stocké. Le professionnel doit disposer d’une autorisation « Médecine du travail » active dans les compétences; chaque examen produit un événement administratif de réalisation sans exposer le résultat à l’employeur. Migration `107_safety_health_visits.sql` préparée sans application. Les scénarios d’accès négatif RLS, la validation du modèle de confidentialité, l’interface et la recette navigateur restent à effectuer; SST-03 demeure non validée.

## Avancement technique — SST-03, notification de remontée immédiate

Une remontée marquée « immédiate » déclenche une notification interne dans la même transaction, uniquement aux responsables admin/manager habilités sur le site, hors auteur. Elle ne contient ni titre ni détail du signalement; l’ouverture mène au registre dont l’accès reste protégé par RLS. La notification est liée à la révision initiale et disparaît de la boîte quand le signalement est traité ou révisé; le reçu de lecture est protégé contre la réécriture. L’interface rappelle que cette alerte interne ne remplace pas les consignes d’urgence locales ni un appel aux secours. Migration `109_safety_participation_urgent_notifications.sql` préparée sans exécution; tests d’isolation, recette navigateur et PostgreSQL restent nécessaires; SST-03 demeure non validée.

Le canal d’alerte urgente a été complété après revue RLS : l’auteur, y compris un membre au rôle lecteur, peut déclencher la notification aux managers; le destinataire reste limité aux managers/admins autorisés du site. Une réponse de responsable produit aussi un avis privé au déclarant. Les deux types n’exposent pas le contenu du dossier dans la boîte, sont acquittables une seule fois et disparaissent lorsque leur révision n’est plus courante. Migration 109 amendée avant application; recette PostgreSQL avec rôles lecteur/manager et navigateur obligatoire.


La vérification des professionnels a été durcie : seule la version la plus récente de l’habilitation « Médecine du travail » est considérée. Une nouvelle inscription, même échue ou sans date de validité, invalide l’ancienne pour la planification et pour l’enregistrement d’un résultat. Migration 107 ajustée avant application; les scénarios de remplacement/expiration restent à recetter.
Le garde-fou de saisie d’aptitude revalide aussi l’accès actif du professionnel au site à la date de l’examen; une révocation postérieure à la planification bloque donc la saisie tant que l’accès n’est pas rétabli. Migration 107 ajustée, non appliquée.

## Durcissement SST — permis de travail

Les révisions de permis conservent désormais strictement le contenu opérationnel (dangers, mesures, intervenants et période); seule la décision et sa justification changent lors d’une transition. La base refuse aussi l’autorisation si la fin de validité est déjà passée, avec un message API explicite. Migration `100_safety_work_permits.sql` ajustée avant application; recette des transitions et de l’expiration requise.

## Durcissement SST — décision des entreprises extérieures

La base exige maintenant que l’approbation, l’approbation conditionnelle ou la suspension reprenne à l’identique le dossier pending soumis (prestations, niveau de risque, assurance, qualification, preuve et responsable). La décision indépendante ne peut modifier que l’état, son auteur et son motif. Une correction ou un renouvellement passe par une nouvelle version pending. Migration `106_safety_contractors.sql` ajustée avant application; recette des tentatives de modification au moment de la décision requise.

## SST — saisie des contrôles et décisions

Les contrôles/retours EPI et les décisions de permis sont saisis dans les formulaires intégrés. Vérifier les champs obligatoires, les dates, les erreurs serveur et l’absence de double envoi pendant le traitement. Typecheck Web exécuté; aucune donnée ni migration n’a été appliquée dans cette étape.

## SST — transitions du registre visiteurs

Recetter l’affichage du formulaire d’accueil, de sortie et d’annulation, l’obligation du motif/observations, les erreurs de transition et le verrouillage pendant l’envoi. Typecheck Web exécuté; aucune donnée créée dans cette étape.

## SST — annulation d’un exercice

Vérifier que l’annulation ouvre un formulaire lié au bon exercice, exige un motif, verrouille les commandes pendant l’envoi et conserve le retour d’erreur API. Typecheck Web exécuté; aucune donnée ni migration appliquée.

## Sécurité — reçus de notification de participation SST

Avec les rôles PostgreSQL applicatifs, acquitter une notification doit fixer uniquement la date de lecture côté serveur. Tenter de modifier simultanément `kind`, le signal, le destinataire ou les autres champs d’identité doit être refusé; un second acquittement doit aussi échouer. Migration 109 corrigée, non appliquée; scénario à recetter sur PostgreSQL de développement.

## SST — annulation administrative d’un rendez-vous

Vérifier les quatre motifs contrôlés (reprogrammation, salarié indisponible, professionnel indisponible, autre), leur transmission exacte à l’API et le verrouillage pendant l’envoi. Cette action ne doit jamais afficher ni modifier le résultat d’aptitude. Typecheck Web exécuté.

## SST — décision d’entreprise extérieure

Vérifier les trois choix de décision, la saisie obligatoire du motif/conditions, le refus d’une décision par le déposant et le rejet de toute modification du dossier au moment de la décision. Typecheck Web exécuté; migration 106 non appliquée.

## Confidentialité — événements de rendez-vous SST

Avec les rôles SQL applicatifs, vérifier que les motifs d’annulation acceptés sont les quatre codes administratifs prévus, que tout texte libre est refusé et qu’un événement `completed` exige une note vide. Confirmer qu’un responsable de site ne peut jamais lire un statut ou détail médical. Migration 107 amendée, non appliquée.

## SST — gardes SQL des permis et visites

Vérifier qu’une insertion initiale de permis en état autorisé/clôturé/annulé échoue, qu’un permis ne peut être autorisé sans réviseur distinct ni motif, et que chaque transition de visite refuse un motif vide ou composé d’espaces. Vérifier aussi le succès des transitions valides et leur chaîne de révision. Migrations 100–101 non appliquées.

## SST — chronologie et action corrective d’exercice

Contourner l’API et tenter une réalisation antérieure au plan : elle doit échouer. Pour une action liée, vérifier le rejet d’une action d’une autre origine/site, d’un responsable non habilité ou d’une échéance antérieure à la réalisation; confirmer l’acceptation d’une action valide et l’atomicité du compte rendu. Migration 104 non appliquée.

## SST — intégrité SQL de l’arbre des causes

Contourner l’API et vérifier le rejet des identifiants dupliqués, parent absent, racines multiples ou absentes, cycle, nœud déconnecté, forme de nœud invalide, cause vide et plus de 40 nœuds. Vérifier qu’un arbre valide peut être enregistré et qu’un arbre déjà requis ne peut être vidé. Migration 099 non appliquée.

## SST — sélection rapide d’une preuve documentaire

Sélectionner successivement deux documents avec le premier chargement retardé. Seules les versions du second document doivent apparaître et être envoyées à l’API, pour les formulaires FDS et entreprises extérieures. Typecheck Web exécuté; aucune migration appliquée.

## SST — navigation des registres FDS et entreprises

Vérifier la recherche serveur dans les champs prévus, le total filtré, la navigation précédente/suivante, la remise à la première page lors d’une nouvelle recherche et l’accès aux dossiers après le 25e résultat. Confirmer que les compteurs globaux des entreprises ne changent pas selon la page.

## SST — recherche et pagination EPI/participation

Vérifier la recherche sur étiquette/type/porteur et référence/titre/description/statut, les totaux filtrés, la remise en première page au changement de recherche, l’accès après 25 résultats et la conservation de la visibilité déclarant/responsables selon la RLS. Vérifier le compteur des opérations historiques et des dossiers courants.

## SST — pagination des exercices et rendez-vous de santé

Recetter les résultats au-delà de 25 lignes, les filtres exercice (code, intitulé, scénario, objectifs, état) et santé (noms/dates), les totaux et les transitions depuis chaque page. Confirmer qu’aucun statut, échéance d’aptitude ou contenu médical n’est recherché/exposé par les filtres et que la RLS reste appliquée.

## SST — recherche et pagination des visites/permis

Vérifier recherche, total filtré, navigation au-delà de 25 lignes et retour à la première page à chaque nouvelle recherche. Confirmer que la recherche des visites couvre référence, entreprise, visiteur, objet et état mais pas les consignes d’urgence; pour les permis, référence, travaux, entreprise et lieu mais pas dangers/mesures/plan d’urgence. Vérifier les transitions depuis une ligne paginée et que les révisions remplacées restent absentes.

## SST — historique des heures mensuelles

Recetter les filtres site et période, le total exact, les pages précédente/suivante et l’accès à des révisions au-delà du 500e relevé. Confirmer que les corrections depuis une ligne courante restent possibles et que le résumé annuel des indicateurs ne dépend pas de la page affichée.

## Satisfaction — recherche et pagination des enquêtes

Vérifier les filtres sur le titre, le type et l’état, le total filtré, la navigation à partir de 25 enquêtes et le retour à la première page lors d’une recherche ou d’un changement de site. Vérifier l’ouverture des résultats depuis chaque page et conserver le seuil de suppression des petits groupes.

## Anticorruption — recherche dans les sélecteurs de liens

Créer un lien vers un tiers et un risque de corruption classés après les 100 premiers résultats; vérifier la recherche par titre, le filtrage strict par site/catégorie, la sélection puis l’enregistrement du lien. Vérifier qu’un identifiant intersite reste refusé côté API.

## Anticorruption — sélecteurs avec résultats anciens

Dans les formulaires de création, rechercher un tiers et un risque par un terme distinctif après les 100 plus récents. Vérifier le site sélectionné, la catégorie corruption pour les risques, l’enregistrement du lien et le refus API d’une référence située sur un autre site.

## Anticorruption — changement de site dans les formulaires

Ouvrir un formulaire de création, charger les sélecteurs de tiers ou risques puis changer de site. Vérifier que les anciennes options disparaissent immédiatement, que les nouveaux résultats proviennent du site choisi et qu’une tentative avec une référence intersite est rejetée par l’API.

## Satisfaction — contrat API de création

Vérifier que la création accepte site, type, titre et questions avec les validations attendues, tandis que recherche/pagination sont documentées uniquement sur la liste. Confirmer qu’un type ou un site invalide reste refusé.

## Processus — navigation de la cartographie visuelle

Créer plus de 100 processus dans un site de développement et vérifier les pages suivantes/précédentes, le total, les filtres de recherche/statut qui reviennent à la première page et l’absence de doublon entre tranches. Vérifier que les interactions entre processus visibles sont tracées et que le message signale les liens vers les autres pages.

## Processus — pagination des échéances d’indicateurs

Vérifier le total des échéances, les pages de 25 entrées, l’ordre par date puis processus/indicateur et le filtre du site. Dépasser 500 échéances pour confirmer l’accès au-delà de l’ancien plafond; vérifier qu’une échéance ouvre le bon processus.

## Processus — recherche des risques, documents et cibles

Pour un processus de développement, retrouver par recherche un risque, un document et un autre processus actif classés au-delà des 100 premiers. Confirmer le filtrage par site, l’exclusion du processus source pour une interaction, l’enregistrement des liens et le refus de références intersites.

## Environnement — pagination des aspects

Vérifier la recherche, les compteurs filtrés, les pages au-delà de 25 fiches et le retour en première page après changement de recherche. Ouvrir une fiche depuis une page suivante et confirmer que les transitions de révision restent disponibles au responsable habilité.

## Équipements — pagination de l’inventaire

Vérifier recherche par nom/étiquette/série, total filtré, navigation au-delà de 25 équipements, remise à la première page après changement de recherche/site et ouverture d’un équipement depuis une page suivante.

## Environnement — pagination des permis

Vérifier recherche par numéro/intitulé/autorité, total filtré, pages au-delà de 25 permis, remise à la première page après filtre/site et ouverture d’un permis depuis une page ultérieure. Confirmer que les compteurs de validité restent globaux au filtre.

## Environnement — pagination des relevés et recherche d’aspects liés

Vérifier la pagination au-delà de 25 relevés, le total filtré, le maintien des compteurs globaux lors d’une recherche et le retour en première page après filtre. Pour une urgence, retrouver un aspect ancien par code/activité/aspect, confirmer que l’identifiant choisi est rattaché au relevé et que son site est validé par l’API.

## Compétences — pagination et sélection de formation

Vérifier recherche, total filtré, navigation au-delà de 25 dossiers et remise en première page au changement de recherche/site. Pour une évaluation, rechercher une formation ancienne du membre/site, sélectionner la formation, confirmer la reprise de compétence et l’enregistrement du résultat d’efficacité.

## Management intégré — pagination des diagnostics HLS

Créer ou disposer de plus de 25 diagnostics sur un site de développement. Vérifier le total et la navigation de 25 résultats, le retour en première page au changement de site, l’ouverture d’un diagnostic d’une page ultérieure et le maintien de son détail en changeant de page. Confirmer que création, révision et actions liées restent disponibles selon les droits.

Pour une clause partielle ou non conforme, vérifier que la suite proposée cite la clause source, permet de préparer une action avec responsable prérempli et enregistrable, ou d’ignorer la proposition avec un motif obligatoire. Vérifier que l’action créée est reliée à la clause et que l’acceptation est historisée automatiquement; le refus conserve auteur, motif et horodatage dans un journal append-only. Ouvrir l’historique et vérifier l’ordre chronologique, chaque décision et ses détails. Une action ouverte existante doit être indiquée et empêcher un doublon, y compris lors de deux créations concurrentes; après sa clôture, le responsable peut préparer une nouvelle action. Une nouvelle version du diagnostic ne doit pas permettre de prendre une décision sur l’ancienne. Migration 147 préparée, non appliquée; recette SQL/RLS et navigateur non exécutée.

Depuis « Mes actions », ouvrir la source d’une action rattachée à une clause HLS. Vérifier le retour au diagnostic du bon site, l’ouverture de la bonne version et le défilement jusqu’à la clause liée; un membre sans accès en écriture au diagnostic doit recevoir un refus contrôlé. La recette navigateur/RLS n’est pas exécutée.

Depuis le dialogue de vérification d’efficacité d’une action HLS, vérifier que le même lien vers la clause source est disponible et mène à la même version de diagnostic, sans perdre l’historique de vérification enregistré. Recette navigateur non exécutée.

Depuis « Ma journée », ouvrir la clause source d’une action HLS et vérifier le même retour au bon diagnostic/site. Dans « Mes actions », rechercher par référence de clause, intitulé de clause, référentiel, origine puis intitulé d’action; vérifier que total, pagination et export utilisent le même filtre. Exporter les actions CSV et comparer référentiel, référence, intitulé et identifiant de clause HLS aux actions de la base; les autres origines doivent conserver leurs cellules source vides et l’échappement CSV doit rester actif. Avec un compte sans droit de lecture du diagnostic, vérifier que le lien et les métadonnées de clause n’apparaissent pas, que le titre et l’origine HLS restent génériques dans la fiche et chaque snapshot d’historique, et que la recherche/CSV ne révèlent aucun terme de la clause.

## SST — recherche des preuves documentaires

Avec plus de 100 documents sur un site, ouvrir les formulaires prestataire et FDS et retrouver par code ou intitulé un document ancien publié ou archivé. Vérifier que seules les pièces du site sont proposées, que le choix charge ses versions valides et que la révision conserve la preuve déjà liée même si la recherche courante ne la retourne pas.

## Audits — missions liées au programme annuel

Sur un site de développement comportant plus de 200 audits dans l’année, vérifier que toutes les missions admissibles apparaissent dans la préparation d’un programme et d’une révision, avec les règles de statut conservées. Vérifier qu’une variation du registre pendant le chargement affiche une erreur réessayable et ne présente pas une liste partielle comme complète.

## Qualité fournisseurs — recherche des références

Avec plus de 100 audits finalisés, fournisseurs ou réclamations sur un site, vérifier qu’une recherche par intitulé retrouve les fiches au-delà des premières options. Confirmer que les audits liés ont un rapport finalisé, que les fournisseurs et réclamations restent limités au site et au fournisseur sélectionnés, et que le changement de site réinitialise la recherche fournisseur.

## SST — export du document unique

Générer le DU pour un site avec et sans risque SST, puis vérifier que l’export aboutit sans paramètres de pagination non pris en charge, respecte le site et la catégorie, exclut les risques archivés et indique une erreur explicite si la limite serveur de 10 000 fiches est dépassée.

## Administration plateforme — sélection des sites

Sur une entreprise de développement ayant plus de 25 sites, créer puis modifier un accès avec des sites explicites en cochant des sites sur plusieurs pages. Vérifier que les choix restent cochés et sont tous transmis, que les droits existants sont préservés, que la limite de 500 choix est visible et que l’option « tous les sites actuels et futurs » envoie une liste explicite vide.

## Environnement — sélection d’un aspect dans une urgence

Sur un site de développement comportant plus de 100 aspects actifs, retrouver un aspect au-delà de la première page et le lier à une urgence. Vérifier le total, la navigation/recherche, le maintien de la sélection en changeant de page, et le refus API d’un aspect appartenant à un autre site.

## Compétences et anticorruption — sélecteurs paginés

Pour un membre ayant plus de 25 formations, retrouver et sélectionner une formation ancienne pour évaluer son efficacité; vérifier que la sélection persiste après recherche et navigation. Pour un site avec plus de 25 risques de corruption, retrouver un risque ancien dans la création d’un contrôle, vérifier le total et la conservation du risque sélectionné, puis confirmer que l’API valide toujours le site du lien.

## SST — état des rappels et preuves EPI

Le rappel d’inspection est calculé pour l’EPI attribué et courant, adressé à son porteur autour de l’échéance, avec reçu de lecture immuable; la migration 108 n’est pas appliquée. Les preuves du registre restent des références textuelles et ne sont pas encore des fichiers joints. Valider le rappel et l’accusé sur une base de développement après application autorisée de la migration; les pièces binaires nécessitent un lot ultérieur.

## SST — inspection d’un EPI en retard

Enregistrer l’inspection d’un EPI dont l’échéance précédente est passée. Sans nouvelle date, vérifier le message demandant une échéance valide; avec une échéance égale ou postérieure au contrôle, confirmer que l’opération est acceptée. Vérifier qu’une date antérieure est rejetée sans ajout d’événement.

## SST — date d’un résultat d’aptitude

Pour un rendez-vous futur, tenter d’enregistrer un résultat daté après aujourd’hui et vérifier le refus sans création d’évaluation. Enregistrer ensuite une date égale à aujourd’hui ou comprise entre le rendez-vous et aujourd’hui; vérifier que le professionnel désigné voit le statut, que le salarié le voit et qu’un responsable de site ne voit ni statut ni échéance médicale.

## SST — visibilité des EPI

Avec un porteur et un responsable sur un site de développement, vérifier que le porteur ne voit que ses attributions et que le responsable voit le registre du site. Un membre sans affectation ni droit responsable ne doit rien voir; ses tentatives d’attribution, inspection et retour doivent être refusées. Vérifier recherche, total et pagination dans chacun des périmètres autorisés.

## Sécurité alimentaire — statuts de lots et alertes (migration 118, non appliquée)

Sur une base de développement sans reprendre de données de production, créer ou choisir des lots réels et contrôler les transitions autorisées : actif → bloqué/rappelé/détruit, bloqué → libéré/rappelé/détruit, rappelé → libéré/détruit, libéré → bloqué/rappelé/détruit; un lot détruit est terminal. Vérifier qu’un rappel réel fige son périmètre et marque les lots concernés, qu’un exercice ne change pas leur statut, qu’un statut rappelé sans dossier réel actif/périmètre est refusé, et qu’un autre tenant/site ne peut ni lire ni modifier les événements. Vérifier que chaque changement conserve l’acteur, l’heure serveur et le motif, et que toute l’histoire est consultable dans le panneau de traçabilité du lot.

Consigner une mesure hors limite, un résultat labo non conforme et un écart de programme prérequis avec corrections; vérifier qu’une alerte est produite pour les seuls responsables habilités du site, apparaît dans le compteur et la boîte, s’ouvre sur le module alimentaire et devient lue uniquement pour son destinataire. Vérifier l’absence d’alerte pour les résultats conformes et l’isolation intersite/tenant. Cette recette n’est pas exécutée; aucun test ou jeu de données n’a été ajouté.

## ALIM-04 — recherche et pagination des historiques

Sur un site de développement ayant plus de 25 éléments dans chacun des registres de plans d’analyses, programmes prérequis, contrôles de maîtrise et exécutions, vérifier le total complet, la navigation, le filtre texte sur chaque registre et la remise à zéro de page au changement de recherche. Modifier le registre pendant la consultation et confirmer que les décomptes et lignes renvoyés par une même requête restent cohérents. Vérifier que l’historique d’un plan dépassant 25 résultats est paginé, conserve l’ordre antéchronologique et affiche son total exact. Ajouter un résultat daté dans le passé et confirmer que l’enregistrement reste réussi, même si la ligne ajoutée n’est pas sur la première page. Vérifier qu’une fiche de résultat affiche constat, action corrective, référence de preuve, dates et opérateur sans concaténation ambiguë. Recette non exécutée; aucune donnée fictive n’est requise.


## Recette complémentaire — risque tiers après action inefficace

Pour AC-03, préparer dans un environnement isolé un tiers et une action clôturée dont le contrôle d’efficacité courant est « ineffective ». Vérifier l’affichage de la demande de réévaluation; enregistrer un changement avec motif, puis confirmer la révision du tiers et la présence de l’entrée auteur/date/ancien/nouveau niveau dans l’historique. Vérifier que l’API refuse une révision obsolète, un motif vide, une modification du risque via le formulaire ordinaire, le créateur du tiers et la personne ayant enregistré un résultat inefficace; vérifier également la garde SQL en tentant ces mutations directement sous le rôle applicatif. Confirmer que l’action clôturée sans résultat courant et celle dont la vérification est devenue périmée ne déclenchent pas cette demande. Migration 144 préparée, non appliquée; scénario non exécuté, AC-03 non validée.


## Export du registre anticorruption

Pour AC-03/AC-04, choisir séparément tiers, évaluations, cadeaux, conflits, dons ou contrôles; filtrer par titre et site puis exporter. Comparer le nombre de lignes au total de la vue, vérifier les accents, retours à la ligne, guillemets, cellules commençant par `=`, `+`, `-` ou `@`, et les valeurs structurées du questionnaire. Vérifier le refus au-delà de 10 000 résultats et l’absence de téléchargement partiel. L’API lit les résultats dans une transaction `REPEATABLE READ`. Fonction développée; scénario non exécuté, AC-03/AC-04 non validées.

## Historique complet des réévaluations du risque tiers

Pour AC-03, enregistrer plus de 25 réévaluations d’un tiers et parcourir les pages récentes vers anciennes. Vérifier compteur total, ordre stable à date égale, absence de doublon ou omission et retour à une page valide après une insertion concurrente. Exporter l’historique et comparer toutes les lignes, motifs, anciens/nouveaux niveaux, auteur et date; vérifier la neutralisation des formules CSV et le refus au-delà de 10 000 entrées. L’export est un instantané transactionnel et reste limité aux responsables habilités du site. Scénario non exécuté; AC-03 non validée.

## Historique détaillé des fiches anticorruption

Pour AC-03/AC-04, modifier plusieurs fois une fiche puis vérifier l’historique paginé : total exact, ordre date/identifiant stable, et affichage des décisions et changements de risque. Exporter l’historique complet et comparer les snapshots JSON avant/après, horodatages et identifiants d’acteur; vérifier la neutralisation des formules CSV et le refus au-delà de 10 000 événements. Valider que les lecteurs non habilités, un autre tenant et un tiers ne peuvent accéder à l’API d’historique/export. Fonction développée; scénario non exécuté, exigences non validées.

## Historique fournisseur, pagination et export

Pour SOC-11, créer plus de 25 évaluations et vérifier les pages par date décroissante, compteur, conservation des pièces rattachées à leur évaluation et retour à une page existante après ajout. Exporter l’intégralité en CSV et comparer scores, conclusions, recommandations, audit/source, preuve référencée, évaluateur et dates. Tester l’échappement des cellules et la limite de 10 000; confirmer que l’export n’intègre pas les binaires et qu’un utilisateur/site non autorisé reçoit un refus. Recette HTTP réussie sur base jetable avec 26 évaluations : pagination 25+1, ordre, identifiants sans doublons, export des 26, protection reader/tenant et absence de champs binaires. Le test CSV vérifie BOM UTF-8 et neutralisation d’une formule. Une recette de volume séparée insère 10 001 évaluations et confirme le refus HTTP 400; la base est supprimée. La navigation réelle reste à vérifier; SOC-11 n’est pas validée.

## Réclamations liées au fournisseur

Pour SOC-11, rattacher plus de 25 réclamations à un fournisseur sur le même site. Vérifier pagination/total, recherche, ouverture du dossier source, filtres tenant/site et export complet des signalements filtrés. Contrôler que les réclamations non liées et celles d’un autre fournisseur n’apparaissent ni dans la liste ni dans l’export, que les cellules CSV restent sûres et que le seuil d’export est respecté. Recette HTTP réussie sur base jetable avec 26 réclamations liées, une réclamation lecteur non liée, une autre liée sur un autre site et une non liée : pages 25+1, export exact, exclusions et refus des rattachements vers un type/site incorrects. Le test de volume confirme le refus à 10 001; l’ouverture du dossier source depuis la fiche fournisseur reste à vérifier. Aucun faux dossier n’a été conservé.


## Vérifications humaines des listes de sanctions et PEP

Pour AC-03 et IA-04, contrôler qu’une vérification sanctions, PEP ou lien avec un responsable public exige la personne examinée, le nom de la source réellement utilisée, sa version/date, la date de consultation, une référence précise et un rapprochement humain. Vérifier la cohérence entre absence de correspondance (aucun signal), correspondance potentielle/confirmée (signal à analyser) et résultat non concluant (non vérifié), ainsi que l’impossibilité de saisir une date future. Vérifier que l’application n’interroge aucun fournisseur, ne crée pas de correspondance et n’émet aucune conclusion juridique automatique. Confirmer séparation des rôles, cloisonnement du site et absence d’exposition aux lecteurs. Migration 145 préparée, non appliquée; aucune liste ou donnée de personne réelle fournie; recette non exécutée, AC-03/IA-04 non validées.

## Rappel de prochaine revue fournisseur

Pour SOC-11, vérifier que la fiche présente la date de revue issue de la dernière évaluation, signale séparément une échéance passée et une échéance dans les 30 jours, et reste sans alerte lorsqu’aucune évaluation n’existe. Contrôler les bornes UTC (aujourd’hui, aujourd’hui +30, demain) et qu’une évaluation plus récente remplace le rappel précédent sans effacer l’historique. Le rappel est une information interne à la fiche, sans courriel ni décision de suspension automatique. Recette HTTP PostgreSQL réussie sur base jetable : aucun rappel sans évaluation; états vérifiés à J−1 (retard), J et J+30 (à planifier), J+31 (à venir); cinq évaluations conservées et rappel attaché à la dernière. La recette métier/navigation SOC-11 reste partiellement non validée.

Pour les pièces d’une évaluation fournisseur, contrôler l’heure d’expiration fournie par l’API et l’affichage localisé. Vérifier qu’un décalage d’horloge du navigateur ne permet pas d’ajouter après une heure : l’API et la règle PostgreSQL doivent refuser l’opération; après expiration, les fichiers prêts et leur historique restent consultables/téléchargeables selon les droits du site. Un envoi en attente reste visible par son auteur, mais n’est pas exposé aux autres membres qui ne peuvent pas le gérer. Confirmer qu’un envoi déjà créé peut être finalisé ou annulé par son évaluateur après expiration, sans autoriser la création d’un nouveau dépôt. La recette HTTP/stockage sur base et bucket jetables passe : visibilité restreinte des pièces en attente, refus d’un nouveau ticket après une heure, confirmation et annulation après expiration. L’interface navigateur et l’affichage de l’heure restent à vérifier; SOC-11 n’est pas encore validée.

## Vérification infrastructure isolée — 24 novembre 2026

L’aperçu Sentinel de développement est joignable sur `https://84.247.137.178:3018/`, avec TLS valide et authentification Basic dédiée; sans identifiants, Nginx renvoie HTTP 401. L’API `/api/v1/health` répond HTTP 200. Les ports 3005 (Hub) et 3015 (ancienne recette Sentinel) restent actifs. La base isolée a 148 migrations et zéro organisation; la base de recette temporaire a été supprimée après les tests.

Vérifications réussies : build Docker contrats/API/Web sous Node 22; tests unitaires 35/35; intégration PostgreSQL/HTTP 36/36 sur base jetable. Les migrations 117, 140, 146 et 148 ont été vérifiées sur installation fraîche. Non vérifié : stockage objet/ClamAV (image MinIO refusée par le registre), parcours navigateur authentifié par OIDC, et scénarios métier avec espace entreprise. L’instance ne contient aucune fixture ni donnée métier.

### Mise à jour — 25 novembre 2026

Le stockage objet est maintenant activé sur un service S3 compatible isolé; la recette stockage/ClamAV passe 5/5 sur une base et un bucket temporaires nettoyés après exécution. Le bucket permanent de l’aperçu est privé. L’aperçu conserve uniquement un tenant, un site et un compte structurels de développement; documents, signalements et actions métier sont à zéro. Il n’est pas encore relié à OIDC. Les scénarios métier exigeant une entreprise configurée et les recettes de navigation définies dans ce document restent à exécuter dans un environnement de recette autorisé.

Le runner Compose a appliqué les migrations 001 à 148 à la base isolée de l’aperçu. Les statuts « migration préparée, non appliquée » des sections historiques indiquent l’état initial avant ce déploiement; cela ne vaut pas recette fonctionnelle. Toute nouvelle migration commence à 149 et doit être testée sur une base jetable. Aucun changement n’a été appliqué à la base Qualivoir Hub.

La suite HTTP/PostgreSQL passe désormais 37/37. La recette HLS confirme les décisions d’ignorance motivées, l’acceptation par création d’une action, l’unicité en concurrence, l’historique et le blocage des écritures sur une ancienne version. La correction conserve les clauses immuables en lecture seule pour le rôle applicatif; test effectué avec une base jetable.

Les tests unitaires passent 36/36 sous Node 22; contrats/API/Web passent le contrôle TypeScript. La suite HTTP/PostgreSQL passe 40/40. SOC-11 couvre les rappels UTC, l’historique de 26 évaluations et 26 réclamations liées avec pagination/export, les droits reader/tenant et la neutralisation CSV. Une recette HTTP séparée confirme le refus des exports de plus de 10 000 évaluations et réclamations. La recette stockage/ClamAV passe 5/5, incluant la confidentialité des pièces en attente, le refus d’un nouveau dépôt après une heure et la finalisation/annulation de tickets déjà commencés. Les bases et bucket jetables ont été supprimés; la navigation réelle reste à vérifier.

**Contrôle HTTP de l’aperçu navigateur — 25 novembre 2026 :** la page d’accueil répond HTTP 200 derrière Basic Auth et contient l’attente de chargement de l’espace; l’API `/api/v1/health` répond 200 (`status: ok`). `/auth/login` répond HTTP 503 avec « La connexion SSO n’est pas disponible » car aucun fournisseur OIDC n’est configuré; ce parcours ne peut pas être validé sur cet aperçu. Le navigateur graphique/Playwright n’est pas installé dans l’environnement de travail; la navigation interactive et SOC-11 restent donc à vérifier avec un fournisseur et un compte de recette. Aucun dossier métier n’a été créé; le Hub sur 3005 répond toujours HTTP 301.

Contrôle d’accès de l’aperçu : le vhost dédié exige Basic Auth et renvoie 401 sans identifiants; le site et l’API santé répondent 200 après authentification. Le port applicatif web est lié à loopback et l’API de développement n’est pas publiée sur l’hôte. Les en-têtes `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` et `Permissions-Policy` sont présents une seule fois. Le vhost passe `nginx -t`. Il n’y a pas de fournisseur OIDC/MFA configuré : l’identité applicative est l’administrateur structurel de développement, donc l’aperçu ne convient pas à un usage opérationnel ni à des données métier.

Reprise de la stack Sentinel vérifiée après recréation des conteneurs : PostgreSQL et object store healthy, antivirus healthy, app healthy. L’arrêt forcé du sous-processus API fait sortir le superviseur, Docker relance le conteneur et la santé revient; les réponses web/API sont HTTP 200. La base garde les 148 migrations et aucun document, signalement, pièce ou action métier. Politique `unless-stopped` et sondes ajoutées au Compose dédié; le Hub 3005 est resté à HTTP 301.
