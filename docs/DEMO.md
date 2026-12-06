# Démonstration dans le navigateur

Ouvrir `/demo` pour explorer l’interface avec Alex Démo, administrateur fictif, une entreprise fictive et deux sites (Abidjan et Lyon). `/demo/admin` permet de consulter l’administration fictive. Aucun compte réel, token ou droit serveur n’est créé.

## Fonctionnement

Le client `api()` intercepte les appels uniquement lorsque le chemin courant est `/demo` ou commence par `/demo/`. Il charge alors un adaptateur de données local; il n’appelle pas le proxy API. Les pages ordinaires `/` et `/admin` conservent leurs contrôles et leur connexion réels. Le code d’authentification et les politiques PostgreSQL ne sont pas modifiés.

Le menu « Mode démo » identifie la démonstration et propose retour QHSE, administration fictive, réinitialisation et sortie. Les exemples sont initialisés dans la mémoire du navigateur; toute écriture prise en charge sauvegarde l’état sous la clé locale `sentinelle-demo-v1`. La réinitialisation efface cette clé. Ne pas saisir de données réelles ou confidentielles. Les modifications sont propres au navigateur, sans synchronisation entre onglets ou appareils.

## Parcours disponibles

- Vue d’ensemble avec compteurs calculés à partir des exemples, filtre de site et accès aux modules.
- Plan d’actions : consultation, création, clôture/réouverture, historique local et commentaires conservés localement.
- Consultation des exemples documentaires, risque/matrice, obligation fictive et audit/planning annuel.
- Signalements : déclaration, analyse, plan d’actions, vérification d’efficacité, clôture, réouverture et historique. Pour jouer la vérification, désignez Alex Démo comme vérificateur et une autre personne comme responsable.
- Documents : création, nouvelle version, vérification, approbation, confirmation de lecture et historique. La personne simulée peut être changée dans la fiche pour jouer chaque décision avec un rôle distinct. Une version publiée du même site peut servir de référence de preuve dans une évaluation de conformité.
- SST : attribution, contrôle, retour et historique des EPI. Les heures mensuelles peuvent être saisies et corrigées. Les indicateurs calculent les taux lorsque tous les mois de la période sont couverts.
- Autres registres SST : FDS, exercices, participation, entreprises extérieures, visites et permis de travail. Les décisions et actions liées sont conservées dans le navigateur.
- Environnement : permis et renouvellements, cotation des aspects, relevés et événements.
- Équipements et compétences : inventaire, contrôles, formations et évaluations.
- Processus : création, liens vers les documents et risques, cartographie, objectifs versionnés et mesures. L’import et l’export de la cartographie restent hors simulation.
- Ajout d’actions aux signalements, risques et obligations.
- Audit : planification, checklist, création d’une non-conformité à partir d’un écart, puis finalisation du rapport. Choisissez Alex Démo comme responsable d’audit. La qualification de démarrage est simulée. Le rapport figé conserve le lien vers la non-conformité, dont le suivi reste indépendant.
- Consultation de l’entreprise, des sites et du compte fictifs dans `/demo/admin`.

Les opérations non prises en charge produisent un message explicite; aucun repli vers le backend réel n’est effectué. La réclamation liée à un fournisseur, la diffusion documentaire, les qualifications, les modèles et les écritures d’administration restent hors simulation. Les listes de modèles et qualifications sont vides. Les pièces jointes sont désactivées; aucun stockage S3 ni téléchargement n’est simulé.

Les états de validation et empreintes des exemples sont clairement fictifs. Ce mode sert à explorer l’interface, pas à vérifier le workflow serveur, l’isolation des entreprises, les permissions, la concurrence ou la conformité réglementaire. Le backend réel et ses migrations restent nécessaires pour ces validations.
