# Notifications sur les téléphones (8 décembre 2026)

- **Sur l'appareil** : Réglages › Notifications › « 🔔 Recevoir les notifications sur cet appareil ». L'appareil s'inscrit
  dans `abonnements/{compte}` (règles : lisible et modifiable par ce compte seulement). Sur iPhone, il faut d'abord ajouter
  le Ciné-club à l'écran d'accueil (iOS 16.4 ou plus récent).
- **Le robot** : `.github/workflows/notifications.yml` lance `outils-notifications/envoyer.mjs` toutes les 10 minutes
  (GitHub peut prendre quelques minutes de retard). Il annonce, pour chaque membre inscrit : conseil reçu, message privé,
  demande d'ami, réponse à un avis de recherche, idée ou bug signalé marqué « fait » par Licia (bouton « 🎉 C'est fait » dans la Boîte à idées). Rien pour les membres dans leur bulle. Plusieurs nouveautés : une seule notification.
- **Toucher la notification** ouvre le bon endroit (`#com=pourmoi`, `#com=avis`, `#com=membres`, `#dm=<compte>`).

## Réglages à faire une fois (Licia)

1. Firebase › ⚙️ Paramètres du projet › **Comptes de service** › « Générer une nouvelle clé privée » : un fichier JSON se télécharge.
2. GitHub › dépôt › **Settings › Secrets and variables › Actions › New repository secret** :
   - `FIREBASE_SA` : tout le contenu du fichier JSON ;
   - `VAPID_PRIVATE` : la clé privée donnée par Claude (la clé publique est déjà dans le site et le robot).
3. GitHub › **Actions** › « Ciné-club — notifications sur les téléphones » › **Run workflow** pour un premier essai.

Sans ces secrets, le robot s'arrête sans erreur. La clé de service donne un accès complet à la base : ne jamais la
mettre dans un fichier du dépôt. GitHub met en pause les tâches planifiées d'un dépôt public sans aucune activité
depuis 60 jours ; il suffit alors de les réactiver dans l'onglet Actions.
