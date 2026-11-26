# Stockage privé des pièces jointes

## Contrôle antivirus

Quand `S3_BUCKET` est configuré, l’API exige aussi `CLAMAV_HOST` (port par défaut `3310`). Chaque finalisation envoie le flux de l’objet temporaire à `clamd` avec `INSTREAM`; la copie finale n’est créée qu’après un verdict positif, puis l’API confirme les octets et le SHA-256. Un fichier détecté est rejeté. Une erreur réseau, un délai dépassé ou une réponse inconnue bloque la finalisation; le fichier reste indisponible.

Pour un développement où l’API tourne sur l’hôte, démarrer ClamAV avec `docker compose --profile storage up -d clamav`, puis configurer `CLAMAV_HOST=127.0.0.1`. Dans `compose.sentinel.yaml`, l’API et le scanner partagent le réseau Docker Sentinel : démarrer le profil `storage` et utiliser `CLAMAV_HOST=clamav`. Le port ClamAV n’est pas publié par cette configuration Sentinel. Le compose local générique ne le publie que sur `127.0.0.1`. Le protocole TCP ClamAV n’est ni chiffré ni authentifié; il doit rester sur un réseau privé. Prévoir plusieurs gigaoctets de mémoire pour les bases antivirus.

## Réconciliation des objets

`npm run storage:reconcile` compare les clés d’objets du bucket avec les références des pièces jointes en base. Il distingue les objets temporaires expirés ou sans référence, les objets finaux sans ligne en base, les références de base dont l’objet manque et les préfixes inconnus. La sortie JSON donne les compteurs et jusqu’à 50 clés d’exemple par catégorie.

Cette commande est strictement en lecture seule : elle n’efface ni les lignes ni les objets. Elle requiert `DATABASE_ADMIN_URL`, `S3_BUCKET`, `S3_REGION` et les identifiants S3 habituels. Elle force `row_security=off` sur sa connexion uniquement afin qu’une politique RLS ne masque pas les références; PostgreSQL interrompra la commande si le rôle n’a pas le privilège nécessaire, au lieu de produire un faux rapport. Le bucket doit fournir un parcours `ListObjectsV2` ordonné par clé, comme un bucket S3 général; un ordre inattendu arrête la comparaison.

Aucune politique de suppression des copies finales n’est configurée. Les pièces retirées de leur parent restent conservées pour l’audit. Définir et approuver la durée de conservation, les obligations légales, la sauvegarde et les règles de purge avant d’ajouter une suppression automatique.
