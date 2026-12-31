# Retouches demandées dans la boîte à idées

- La flèche de recherche précède désormais le libellé, associé au champ de recherche.
- « Passer » est remonté de 28 pixels, en gardant l'espace de sécurité du téléphone.
- La connexion demande les messages Firebase en français. Leur classement dans les
  courriers indésirables demande une vérification de l'expéditeur ; voir
  [Courriers de connexion](MAILS-CONNEXION.md).
- Le nom validé « Boussole cinéma » est conservé ; aucune liste de noms alternatifs
  n'est nécessaire après ce choix.
- « Ranger les catégories » est accessible dans le menu d'affichage pour
  l'administratrice. Il ouvre l'éditeur existant, qui enregistre dans Firebase et
  fonctionne indépendamment de Claude. Les droits d'accès sont conservés.
- Le top comporte vingt films, y compris dans le message de partage. Son ordre
  reste stable après l'ajustement d'une note, jusqu'au changement de catégorie,
  de recherche ou de membre.
- Un seul bouton encore peu exploré peut doucement s'éclairer puis s'éteindre.
  Le mouvement cesse à l'interaction, dans les fenêtres ouvertes, en affichage calme,
  en Grand confort et avec une préférence de réduction des animations. Les lettres
  du titre ne sont pas concernées.
- Les commandes du compte occupent une rangée à 360 pixels ; les explorations une
  seconde rangée. Les libellés restent complets et les cibles mesurent au moins
  44 pixels de haut.
- Les consignes des panneaux de catégories et la description de la boîte à idées
  sont raccourcies ; les boutons conservent leurs noms.
- L'écriteau néon perd son cadre et ses clous, avec huit ampoules (23 octobre). Les lettres,
  ampoules aléatoires, halos et contours en tirets gardent leurs effets existants.
- La recherche d'un film dans le ciel fonctionne aussi pendant le calcul des
  positions. Les fiches d'un autre carnet affichent le nom du membre consulté.

## Ce qui reste à vérifier

Le rangement est testé avec une administratrice fictive. La reconnaissance du
compte réel dépend toujours de sa connexion administratrice ; aucun droit n'a été
élargi. Le tri des courriers reste décidé par les fournisseurs de messagerie et
ne peut pas être garanti depuis ce fichier HTML.

## Vérification et captures

`python tests/cineclub_interface.py` exerce les commandes à 360 et 1 440 pixels,
en jour et néon : vingt films dans le classement et le partage, ordre stable après
les enregistrements différés puis actualisé au changement de catégorie, rangement
des catégories et des listes, Grand confort et absence de débordement horizontal.
Une horloge de test vérifie le clin d'œil et son arrêt à l'interaction, en Calme,
en Grand confort et avec la réduction des animations. Tous les accès Firebase sont
remplacés par une base fictive ; aucune erreur de console ni requête imprévue.

| | Jour | Néon |
|---|---|---|
| Téléphone | [Accueil](captures/interface/telephone-jour.png) · [Top 20](captures/interface/telephone-jour-top20.png) | [Accueil](captures/interface/telephone-neon.png) · [Top 20](captures/interface/telephone-neon-top20.png) |
| Ordinateur | [Accueil](captures/interface/ordinateur-jour.png) · [Top 20](captures/interface/ordinateur-jour-top20.png) | [Accueil](captures/interface/ordinateur-neon.png) · [Top 20](captures/interface/ordinateur-neon-top20.png) |

## Questions à valider

- [ ] Le regroupement des commandes à 360 pixels reste-t-il assez lisible ?
- [ ] La fréquence et la douceur du clin d'œil conviennent-elles ?
- [ ] Le néon sans cadre et les huit ampoules (23 octobre) retrouvent-ils l'esprit souhaité ?
- [ ] Le menu d'affichage permet-il bien de retrouver le rangement sur le compte administratrice ?

## Mode édition (22 octobre 2026)

« ✏️ Modifier le site », dans le menu Aa, est réservé à l'administratrice. Trois onglets :
**Disposition** (ordre des blocs du haut de page et de la barre), **Textes** (boutons,
aide et champ de recherche, filtres, noms des catégories, titres et sous-titres des listes ;
vide = texte d'origine) et **Couleurs** (sept couleurs, réglées pour l'ambiance affichée).
Tout s'applique en direct ; « Enregistrer pour tout le monde » écrit le document
`apparence` du catalogue, « Annuler les changements » revient à la dernière version.

## Images du film

Le bouton 🎞 affiche dans la fiche quatre images tirées du film, venues de TMDB
(The Movie Database), avec la mention « Images : TMDB ». Les résultats sont gardés sur
l'appareil. Ce site utilise l'API de TMDB sans être approuvé ni certifié par TMDB.

## Appli installable (24 octobre 2026)

Le Ciné-club s'installe comme une appli (PWA, Progressive Web App) sur Android, iPhone, iPad,
Windows et Mac : icône sur l'écran d'accueil, ouverture en plein écran, page gardée pour
s'ouvrir sans réseau. Bouton « 📲 Installer l'appli » dans le menu Aa (caché une fois installée) :
fenêtre d'installation du navigateur quand elle existe (Chrome, Edge, Android), sinon les
étapes propres à l'appareil (Safari sur iPhone et iPad, Safari sur Mac). Fichiers :
`manifest.webmanifest`, `sw.js` (réseau d'abord, copie gardée seulement hors connexion ;
Firebase et TMDB ne passent pas par lui) et `icones/`.
Sur iPhone et iPad, l'appli installée ne partage pas la connexion de Safari : le lien de
connexion par e-mail s'ouvre dans Safari, la connexion Google marche dans l'appli.

Express (24 octobre 2026) : synopsis très court (première phrase, environ 150 signes) et bouton
« Vu mais oublié ». Le bouton « 📲 Installer l'appli » est en tête du menu Aa et sur l'écran
d'accueil (« Choisissez votre affichage »). L'appli installée n'ouvre que le Ciné-club ; la
Boussole des IA et Cap Logement restent sur le site général.

Filtres (24 octobre 2026) : un seul bouton « Filtres ▾ » à côté de la recherche ; les cinq filtres
s'ouvrent dessous, sans icône ; le bouton affiche le filtre actif. Express : en grand l'affiche, le
titre, « Pas vu », « Adoré », « Bien », « Pas aimé » ; en discret « + » (ma liste) à côté de
l'affiche, « Vu mais oublié », « Noter /10 » (1 à 10) près de « Vu, sans avis ».

## Dictée de la boîte à idées (12 novembre 2026)

Idée de Licia du 10 novembre : sur téléphone, la dictée écrivait plusieurs fois le même mot et
s'arrêtait quand on continuait de parler ; sur ordinateur, elle ne se lançait pas.

- Mots répétés : sur Android, chaque résultat de la reconnaissance reprend le précédent en plus
  long (« je », « je veux », « je veux un film »). Un résultat qui prolonge le précédent le remplace
  au lieu de s'y ajouter ; sur Android, l'écoute se fait phrase par phrase.
- Arrêt en cours de route : la reconnaissance se relance seule après une pause, tant qu'on n'a pas
  appuyé sur « ⏹ Arrêter la dictée » ; elle s'arrête d'elle-même après environ une minute de silence.
- Ne se lance pas : la raison s'affiche maintenant dans le panneau (micro refusé, aucun micro,
  dictée du navigateur injoignable…), avec une autre solution : touche Windows + H sur ordinateur
  Windows, micro du clavier sur téléphone. Un point clignote pendant l'écoute.
- Corriger à la main pendant la dictée reprend à partir du texte corrigé.

Essai : `tests/cineclub_idees.py` simule une reconnaissance qui répète les mots comme Android,
une pause, l'arrêt et un micro refusé. La dictée réelle reste à essayer sur le Huawei et le MateBook.

## Accueil plus simple et avis de recherche (12 novembre 2026)

Idées de Licia du 10 novembre, pour qu'une personne âgée ou très jeune ne se perde pas :

- En-tête : « ⚙ Réglages » en haut à droite (taille, ambiance, langue, installer l'appli) ; le bouton soleil, qui
  changeait l'écran d'un coup, est retiré (l'ambiance se choisit dans Réglages). « ← Retour » apparaît en haut à gauche
  dès qu'on a changé d'affichage, en plus du bouton du bas. Un Retour de trop à l'accueil (navigateur ou téléphone)
  ne fait plus quitter le site : un message propose d'appuyer encore pour le quitter.
- Compteur : seulement « répondus » en haut ; les vus, oubliés et notés sont en tête de « Mon carnet ».
- Santé mentale : n'est plus une catégorie à part, c'est un thème (`s54-sante-mentale`) avec une sous-catégorie par
  trouble ; les anciennes listes sont cachées (`cache: true`) et leurs films gardés.
- Dans le panneau d'une catégorie, toucher une liste découpée ouvre ses sous-catégories juste dessous, puis leurs
  sous-catégories ; chaque case donne son nombre de films. Les envies et leurs nuances aussi.
- Express, Boussole, Dérive et Ciel sont rangés derrière « ✨ Autres façons de choisir », chacun avec une phrase.
- Visite guidée en deux bulles au lieu de trois ; l'écran du premier affichage renvoie à « Réglages ».
- Pied de page : « 📤 Envoyer le Ciné-club à un ami » (partage du téléphone, sinon lien copié), « ✉️ Écrire à l'équipe »
  (la boîte à idées s'ouvre, prête pour un message), et « 💛 Soutenir le Ciné-club », caché tant que `DON_URL` est vide.
- Boutons : coins à peine arrondis et bord du bas plus marqué au lieu des pilules aux contours fins.

Avis de recherche (idée 4) : dans la communauté, onglet « 🔎 Avis de recherche ». On décrit un film, une série, un épisode
ou un documentaire dont on a oublié le titre ; pendant qu'on écrit, les films du catalogue qui ressemblent à la
description s'affichent. Les autres membres répondent « 💡 Je crois savoir » avec un titre ; la personne est prévenue
(compteur sur « Communauté » et sur l'onglet), peut ouvrir le film s'il est au catalogue ou le proposer s'il n'y est pas,
puis retirer son avis. Les avis et réponses sont des messages (`type: "avis"` à tout le monde, `type: "avis-rep"` à la
personne) : les règles Firebase actuelles suffisent. Une recherche sans résultat propose aussi de lancer un avis.
Quand on ajoute un film, un champ « Autres indices » (cinéaste, acteur, genre, détail…) accompagne le titre et l'année.

Essai : `tests/cineclub_avis.py`.

## Communauté en page entière, fil et playlists (12 novembre 2026)

Idées 5, 10 et 16 de Licia : la communauté s'ouvre en page entière avec « ← Retour » en haut (le Retour du navigateur
ou du téléphone la ferme aussi) ; ses onglets tiennent sur deux rangées au plus. Sur l'accueil, la carte
« 📰 Quoi de neuf chez les membres ? » ouvre directement le fil (membres connectés, hors bulle). Les playlists des
membres ne sont plus une catégorie de l'accueil : elles sont dans l'onglet « Playlists » de la communauté
(avec « Valider les conseils reçus » pour l'administratrice).

## Qui voit quoi, amis, films ajoutés par les membres, playlists (12 novembre 2026)

Idées 12, 13 et 18 de Licia, et sa demande sur les playlists.

**Quatre modes** (Mon compte › « 🔒 Qui peut voir mon carnet ? ») : 🌍 Public (tous les membres voient tout,
le mode des comptes existants), 👫 Privé (seulement les amis, qui sont aussi les seuls à pouvoir envoyer des conseils),
🎛️ Personnalisé, 🫧 Bulle (personne ne voit rien à part le pseudo et la playlist ; pas de fil, pas de conseils ;
les comptes qui étaient déjà « dans leur bulle » y restent).

**Mode personnalisé, élément par élément** : mes films vus, notes et avis ; ma liste de films à voir ; mes chiffres
(films vus, notés, moyenne) ; ma phrase de goûts ; mes réponses au questionnaire ; mes commentaires ; mon activité
dans le fil ; me proposer dans la Soirée ciné des autres ; qui peut m'envoyer des conseils. Pour chacun : tout le monde,
mes amis, mes proches (une partie des amis, cochés un par un) ou personne d'autre que moi. On peut par exemple
montrer ses chiffres sans montrer ses notes.

**Vraiment protégé, pas seulement caché** : les notes, la liste, les goûts, le questionnaire et les chiffres quittent
le profil (lu par tous les membres) pour des documents « carnets/{compte}__{partie} » ; chacun dit qui peut le lire
(« tous », ou la liste des amis ou des proches), et les règles de la base le vérifient. Les commentaires réservés vont
dans « commentairesPrives », lus seulement par leur auteur et les personnes choisies ; ils changent de collection quand
le réglage change. Le fil, la Soirée ciné et « qui peut m'envoyer des conseils » suivent aussi le réglage (ce dernier
est vérifié par les règles). Le déplacement se fait tout seul, au premier passage de chacun après la publication des
règles ; avant, rien ne change et le réglage est grisé avec une explication.

**Exception, pour la sauvegarde** (3 décembre 2026) : les règles laissent l'administratrice *lire* (jamais écrire ni
supprimer) tous les carnets et tous les commentaires réservés, pour que le bouton « 💾 Tout sauvegarder » (Mon compte,
réservé à l'administratrice) produise une sauvegarde complète, `cineclub-complet-AAAA-MM-JJ.json`, à ranger dans le
dossier Google Drive « Sauvegardes displotdoscul ». Tant que ces règles ne sont pas publiées, le bouton se rabat sur ce
qu'elle peut lire, le dit en rouge et nomme le fichier `…-INCOMPLET.json`. Une phrase discrète en bas de la section
« Qui peut voir mon carnet ? » le dit aux membres. Remettre des données dans un compte se fait avec l'accès
administrateur de Firebase (qui ne passe pas par les règles), jamais depuis le site.

**Amis** : Communauté › Membres › un membre › « ➕ Demander en ami ». La demande arrive dans « Pour moi »
(Accepter, Refuser, Voir son profil) ; une fois acceptée, chacun ajoute l'autre à sa liste (deux demandes croisées
valent acceptation). « Retirer de mes amis » prévient l'autre. Chaque membre écrit seulement sa propre liste. Les
amis ont 👫 dans la liste des membres ; un carnet fermé affiche 🔒 et ses chiffres s'ils sont partagés.

**Films ajoutés par les membres** (idée 18) : un membre connecté ajoute lui-même un film absent (recherche, boîte à
idées ou sa playlist) ; il entre tout de suite dans la base (collection « ajouts »), visible par tous, dans la liste
« Films ajoutés par les membres » (Communauté › Playlists), avec « Ajouté par … » et ses indices. Si la base refuse
encore (règles pas publiées), le film part dans les propositions, comme avant.

**Chacun sa playlist, et seulement la sienne** : chaque membre a une playlist pour conseiller des films à tous,
ouverte depuis Mon carnet (« 🎁 Ma playlist ») ou Mon compte, avec un nom et une phrase facultatifs. On y ajoute,
modifie et retire librement ses films ; les règles refusent qu'on touche à celle d'un autre (l'administratrice peut
aider partout). Les anciennes playlists d'Arthur, Violette et Jean se relient toutes seules à leurs comptes quand
Licia ouvre le site (un compte dont le pseudo commence par ce prénom, s'il n'y en a qu'un) ; leurs films suivent.
Sinon : Communauté › Membres › le membre › « Relier ».

Vérifié par `tests/cineclub_confidentialite.py` (faux Firestore qui suit les filtres des requêtes) et par
`tests/regles_firestore.mjs` (72 cas dans l'émulateur Firestore, avec le vrai fichier `firestore.rules`).


## Envies = humeur, Thèmes = sujet (14 novembre 2026)

Choix de Licia : les **envies** disent ce qu'on veut ressentir, les **thèmes** de quoi parle le film.
- Envies retirées car ce sont des sujets : Mer (ses films rejoignent « Mer et apnée »), Corps et performance
  (Danse et Cirque rejoignent leurs thèmes ; « Corps qui se transforme » passe dans Étrange et rêve, « Visages et
  masques » et « Exploits et dépassement » dans Personnages fascinants), Histoires vraies et Formats à part
  (deviennent deux thèmes construits à partir des mots-clés).
- Thèmes devenus des « listes choisies » dans leur envie, avec leurs sous-catégories : Films qui émeuvent (Émotion
  et larmes), Rêve et étrangeté et Fins à rebondissement (Étrange et rêve), Malaise et folie (Malaise), Couleurs vives
  (Belles images). La Liste cauchemar rejoint le carnet de Licia.
- Fait dans le code au chargement (`envHumeurs`, `sujetsEnThemes`) : rien à changer dans Firebase.

Sur ordinateur, les listes d'une catégorie restent en grille de trois colonnes (elles passaient sur une seule colonne
à cause d'une mesure trop stricte de la hauteur des noms).


## Recherche par titre original ou traduit, petites affiches, pages qui se ferment (5 décembre 2026)

**Titre original ou traduction** : « GoodFellas » trouve « Les Affranchis », « Spirited Away » trouve « Le Voyage de Chihiro »,
« Nineteen Eighty-Four » trouve « 1984 ». Les autres titres de chaque film (original en alphabet latin, anglais, titre français
de TMDB) sont dans `complements.json` (clé `titres`, 592 films) : la recherche les connaît tout de suite, sans réseau, et la
ligne de suggestion montre le titre cherché en gras (« **GoodFellas** · 1990 · Martin Scorsese »). Quand le carnet ne connaît
pas encore un titre (film ajouté par un membre…), TMDB le reconnaît : le film apparaît et le titre est gardé dans ce
navigateur (`carnetTitresV1`). Un film absent du carnet est proposé avec « Pas dans le carnet · + Ajouter », qui ouvre le
formulaire d'ajout déjà rempli (titre, année, film choisi : plus de nouvelle recherche TMDB à l'enregistrement).

**Petites affiches** : 30 × 45 px, à gauche de chaque suggestion de la barre de recherche (clé `affiches`, 1158 films ; un petit
rectangle discret quand il n'y en a pas). Aucune affiche dans les listes, pour ne pas faire « publicité ».

**Ajouter un film** : pendant qu'on écrit le titre, TMDB propose des films et séries (affiche, année, titre original) ; un toucher
remplit titre et année ; « Déjà dans le carnet » ouvre le film au lieu de le doubler.

**Compositeur** : « ♪ Musique : Wendy Carlos et Rachel Elkind » sous la ligne année · cinéaste · pays · durée (clé `compositeurs`,
1019 films ; les films sans compositeur crédité n'ont pas la ligne). Les films ajoutés par les membres gardent le leur
(`tmdb.mus`).

Les trois clés viennent d'une collecte unique sur TMDB (titre, année et cinéaste doivent concorder ; 2 films sans correspondance sûre
n'ont rien) : pour un nouveau film, la recherche sait le trouver sans ces données.

**Quitter une page** (idée 31) : Mon compte, film au hasard, Express, Boussole, Ciel, Dérive, importer, installer l'appli
prennent une étape de l'historique. Le bouton Retour du téléphone, la touche Échap et le bouton « Fermer » les referment, sans
quitter le Ciné-club et sans étape en trop ; deux pages l'une sur l'autre (le ciel puis un film) se referment l'une après l'autre.
Les croix « ✕ » des panneaux deviennent « ✕ Fermer ».

Vérifié par `tests/cineclub_recherche.py` (faux TMDB) et `tests/cineclub_pages.py`.


## Les idées du 5 décembre 2026 : playlists, tri, quiz, duel, ajout en lot, chat

Liste « Mes idées pour le Ciné-club » du 5 décembre ; une ligne par idée, avec ce qu'il faut savoir pour la suite.

**Mes playlists** (idées 13 et 14) : chacun crée des playlists qu'il nomme comme il veut (bouton 🗂️ sous chaque film, catégorie
« Mes playlists » dans Mon carnet : créer, renommer, supprimer avec confirmation). Après l'ajout d'un film au carnet, une petite
proposition demande s'il faut le ranger dans une playlist. Elles sont rangées dans la partie « liste » du carnet (clés `~pl-…`) :
même confidentialité que « Ma liste », aucune règle Firestore de plus.

**Trier ses listes** (idée 15) : trois boutons sur une ligne, « Récents », « Par année », « Chances de plaire », dans les listes qu'on
a créées soi-même (Ma liste, sa playlist de conseils, Mes playlists). L'ordre de chaque liste est retenu dans ce navigateur.

**Films qui me ressemblent** (idée 13, Boussole → « 🪞 Films qui me ressemblent ») : dix questions à boutons (caractère, loisirs,
passions, lieux, travail, amour, famille, situations, goûts de cinéma), quelques mots libres, puis cinq « lequel te ressemble le
plus ? » avec deux films. Les réponses pèsent sur 26 thèmes que les films portent par leurs mots-clés et leur résumé ; la liste
« Films qui me ressemblent » de Mon carnet range les films pas encore vus, avec « Pour toi : … » sous chacun.
Le profil est **privé** : poids des thèmes et mots libres (jamais la phrase écrite) dans la partie « réglages » du carnet,
que seule la personne lit (`CC.setPrive`), et gardés sur l'appareil tant que les règles des carnets ne sont pas publiées.
L'administratrice lit tous les carnets pour la sauvegarde (règle du 3 décembre) : elle peut donc lire ce profil, jamais les amis.

**Départager mes films** (idée 21, Boussole) : deux films notés à 0,5 près ; un clic sur celui qu'on préfère, et leurs notes
se rangent dans cet ordre en bougeant d'un cheveu (au plus 0,4). Un couple déjà posé ne revient pas (gardé sur l'appareil).

**Ajouter plusieurs films** (idée 22, Express et Boussole) : un film par ligne avec sa note ; chaque ligne est reconnue avant
d'enregistrer (titre français, original ou traduit, année). Un film absent du carnet est ajouté comme film de membre ;
si la base refuse (règles « ajouts » pas encore publiées), il est proposé à Licia et sa note attend.

**Pages posées sur une liste** : elles passent devant le bouton flottant « ✕ Fermer » (z-index 61, bulle d'offre 62), qui
recouvrait leurs boutons du bas.

### Chat des membres (idée 25)

Onglet « 💬 Chat » de la communauté (entre « Fil » et « 🔎 Avis de recherche »). Il ouvre une fenêtre à part : les messages
arrivent en direct, la liste se redessine sans toucher à la zone où l'on écrit (le clavier reste ouvert, le texte tapé aussi),
et qui relit d'anciens messages n'est pas ramené en bas. Sur téléphone, la fenêtre remonte au-dessus du clavier.

- **Écrire** : 1000 caractères au plus ; Entrée envoie sur ordinateur (Maj + Entrée : à la ligne), sur téléphone Entrée fait un
  retour à la ligne. Le message apparaît tout de suite ; si l'envoi échoue, le texte revient dans la zone d'écriture.
- **Parler d'un film** : « 🎬 Parler d'un film » cherche dans le catalogue (ou cite un titre hors catalogue tel quel) ; le film
  s'affiche sous le message et un toucher l'ouvre dans la recherche du carnet.
- **Signaler** (⚑) : même formulaire que pour les commentaires (signalement à Licia, case « Ne plus voir les messages de… »),
  puis retour au chat. Licia peut masquer le message pour tous (collection `masques`, `chat_<identifiant>`). Les messages des
  personnes bloquées ou dans leur bulle ne s'affichent pas.
- **Retirer** : chacun retire ses messages (deux touchers : « Retirer », puis « Confirmer ») ; Licia peut retirer n'importe lequel.
- **Non lus** : une pastille sur « 👥 Communauté » et sur l'onglet. À la première ouverture sur un appareil, les messages déjà
  là ne comptent pas (`ccChatVuV1-<compte>` dans le navigateur).
- **Bulle** : pas d'onglet, pas d'écriture (comme le fil).
- **Données** : collection `chat`, un document par message `{ uid, texte, ajout, film?, titre?, annee? }` ; les 200 derniers
  sont lus. Échap et le bouton Retour du téléphone ferment la fenêtre (comme les autres pages).

**À faire par Licia : publier `firestore.rules`** dans la console Firebase (Firestore Database > Règles > Publier). Le bloc
`match /chat/{id}` y est nouveau : lecture pour les membres connectés, création seulement à son nom, texte de 1 à 1000
caractères, champs limités, refusée depuis la bulle, aucune modification, suppression par l'auteur ou l'administratrice.
Tant que ce n'est pas publié, le chat affiche « Le chat n'est pas encore activé » et rien d'autre ne change.

Vérifié par `tests/cineclub_chat.py` (écrire, citer un film, signaler, bloquer, masquer, retirer, non lus, bulle, petit écran,
touche Entrée, Échap et Retour) et par `tests/regles_firestore.mjs` (89 cas dans l'émulateur Firestore, dont 17 pour le chat).

## Notes du 8 décembre 2026 (partie rapide)

- En haut : « Communauté », « Quoi de neuf » et « 📒 Mon carnet » ensemble ; « Mon compte » à côté des « Réglages »
  (réduit à son icône 👤 sur un petit téléphone quand « ← Retour » est affiché).
- Réglages : « Taille du texte » (A− / A+, de 90 % à 135 %, gardée sur l'appareil). Un nouvel arrivant commence en néon.
- Sept ampoules dans toutes les ambiances.
- Fiche : on note directement sur les étoiles, au dixième près selon l'endroit touché (le bord droit donne la note entière) ;
  « Vu » se coche tout seul et s'allume une seconde. Cinéaste, pays et compositeur se touchent pour chercher leurs autres films.
  « Images du film » devient un vrai bouton. Sur ordinateur, la colonne des boutons ne dépasse plus 440 px (plus de
  commentaires à trois lettres par ligne).
- Commentaires : l'auteur les modifie (✎) ; « (modifié) » s'affiche ensuite.
- « Ma liste » devient « Ma liste à voir » (« + À voir » sous les films).
- Une playlist personnelle : « ＋ Ajouter des films » cherche un titre et le range sans quitter la playlist.
- Mon carnet : « Affiner ma boussole » ouvre « Départager mes films ».
- Partager un film : par défaut le titre et un seul lien qui ouvre sa fiche (`#film=…`) ; le lien mène au site GitHub.
- Avis de recherche : le texte d'abord, puis « Vous cherchez… » (avec « Je ne sais pas, je ne me souviens plus »), puis
  « Publier », et un message 🍾 de confirmation.
- Communauté : plus d'onglet « Playlists ».
- Réalisateurs : une liste « De A à Z » en plus du classement par région.
- Plateformes : Viki, GagaOOLala, iQIYI et Stremio.
- Un merci 🙏 s'affiche après chaque film ajouté par un membre.
- Visibilité : « Public » devient « Tous les membres » (rien n'est visible sans compte).

## Révision du 31 décembre 2026

Passage en revue de tous les écrans (téléphone de 320 à 390 points, ordinateur, trois ambiances, clics au hasard).

**Arriver sans compte**
- Les deux portes sont toujours là. « Voir la communauté » (et « ← Communauté » côté films) ouvre la connexion, qui dit d'abord à quoi
  sert un compte à cet endroit (`LOGIN_TXT`, `CC.entrer("com" | "carnet" | "podium")`). « 📒 Carnet » et « ⭐ Podium » font pareil ;
  le carnet et les playlists de l'administratrice restent ouverts à tous par la catégorie « Carnet ».
- À la place de la jauge, une phrase rappelle qu'Express marche sans compte, puis combien de réponses attendent sur l'appareil.
- La visite guidée se referme dès qu'on touche un bouton de la page (sa bulle restait par-dessus la connexion).
- Par le QR code (`#installer`), le panneau « Installer l'appli » vient d'abord ; la visite guidée attend qu'il soit refermé.

**Partager, ouvrir**
- Un lien du site envoyé par message affiche une image (`icones/partage.jpg`, 1200 × 630, 68 Ko) et une phrase (balises `og:`).
- Appui long sur l'icône de l'appli installée (Android) : Express, Au hasard, Films, Communauté (`shortcuts` du manifeste ; adresses
  `#express`, `#hasard`, `#films`, `#communaute`, lues par `raccourci()`).

**Lire et toucher**
- Contraste d'au moins 4,5 pour 1 partout : boutons principaux et petits textes en Jour et au Crépuscule, badges pas encore gagnés.
- Sésame, s'il n'a pas été déplacé, se range dans la barre du bas entre 🏠 et « ✕ Fermer » (`snkNiche`) au lieu de couvrir le texte.
- Les cinq petits carrés tiennent sur une ligne dès 320 points et restent carrés ; « Réalisateurs » et « Époques » ne sont plus coupés.
- Mon compte : de l'espace entre les champs. Messages privés : le nom et « 1 nouveau » sur une ligne, le message dessous.
  Réglages sur ordinateur : menu plus large. « Taille » (deux fois le même titre) devient « Affichage ».
- Sur ordinateur, la page ne descend plus toute seule à l'arrivée (le curseur était posé deux fois dans la recherche).
- Tout le site tutoie, sauf les moments de théâtre (lever de rideau, Choixpeau, « Un serpent susurre à votre oreille »).
- Express au clavier : la touche 4 donne la note du bouton « Bof » (5/10 ; elle donnait 4/10).

Vérifié par `tests/cineclub_visiteur.py` (et la suite complète). Dans les tests, `passer_rideau()` remplace le toucher sur « Passer »,
qui échouait parfois quand la machine était chargée.
