# Le Souffleur

Une conversation devient une pièce de théâtre. Appli installable, dans `souffleur/` (décembre 2026).

## Ce qu'elle fait

- **Enregistrer** (téléphone sur la table) ou **ouvrir** un son. Les textes de noScribe, `.vtt`, `.srt` et `.txt` s'ouvrent aussi.
- **Écrire** : qui parle, quoi, dans quelle langue. Les passages incertains sont signalés pour être réécoutés.
- **Lire** : livre de théâtre dont les pages tournent, une couleur, une tête et une voix par personnage, traduction en italique, lecture à voix haute depuis n'importe quelle phrase.
- **Retravailler** : corriger à l'oreille (lent, éclairci, en boucle), réécrire pour la scène sans toucher à la transcription, couper, déplacer, ajouter des didascalies.
- **Soirée** : chacun s'inscrit (prénom, portrait, voix) et choisit qui lira ses mots.

## Règles à garder

1. **Rien ne sort de l'appareil.** Pas de serveur, pas de compte, pas de statistiques. La politique de sécurité de la page (`Content-Security-Policy` dans `index.html`) n'autorise que le site lui-même et Hugging Face, pour télécharger les modèles.
2. **Rien n'est rangé en clair.** Tout ce qui vient des gens passe par `coffre.garder()` (`app/coffre.js`). Ne jamais écrire un titre, un nom ou un texte dans `localStorage`.
3. **Aucun code tiers chargé à distance.** Les moteurs sont dans `moteur/`. Chaque modèle est figé à une version et vérifié par empreinte (`ateliers/catalogue.js`).
4. **Les mots gardés par une personne** (`sec: 1`) ne doivent apparaître ni dans une sauvegarde, ni dans l'annulation, ni à l'écran pendant l'écriture d'une soirée.
5. **Seulement des voix et des visages inventés** dans l'exemple et dans les tests.

## Les fichiers

| Où | Quoi |
| --- | --- |
| `app/coffre.js` | Chiffrement, code, clés personnelles |
| `app/piece.js` | Format d'une pièce, annulation, typographie |
| `app/livre.js` | Mise en pages, pages qui tournent |
| `app/son.js`, `app/micro.js` | Son rangé par morceaux de 10 s, micro réglé pour les voix lointaines |
| `app/decoupe.js` | Longs fichiers MP3, M4A et WAV ouverts par tranches de 90 s, pour ne pas saturer un téléphone |
| `app/oreille.js` | Dialogue avec l'atelier d'écoute, passage du texte à la pièce |
| `app/voix.js` | Lecture à voix haute |
| `app/volets.js` | Menus, « Qui est qui », corrections, traduction |
| `app/visages.js` | Portraits : dessin, hasard, caméra |
| `app/accueil.js`, `app/soiree.js` | Bibliothèque, code, copies protégées, soirée |
| `ateliers/` | Calculs à part de la page : écoute, voix, portraits, traduction |

## Comment elle écoute

1. Première écoute de tout l'enregistrement pour **faire connaissance avec les voix** (Nemotron 3 Diarization, mémoire des voix par ordre d'arrivée).
2. Seconde écoute, sur le son éclairci, en connaissant déjà tout le monde. C'est elle qui sépare les voix proches.
3. Chaque prise de parole est écrite seule (Cohere Transcribe 2 Nano) et comparée à une longue écoute qui donne le contexte. Si elles diffèrent, troisième écoute sur le son éclairci ; si le doute reste, la phrase est signalée.
4. Un modèle de bruits (CED-tiny) note chaque seconde : on parle, on chante, il y a de la musique. Une voix couverte par la musique ne compte pas comme une personne : ses mots vont dans « La musique », mise de côté mais jamais effacée. Les rires et les débuts de musique deviennent des didascalies.
5. Une empreinte (CAM++) vérifie à qui est chaque prise de parole. Elle réunit une personne entendue comme deux voix, et sépare deux personnes confondues. Elle sert aussi à corriger le nombre de personnes et à reconnaître les inscrits d'une soirée.

**Mesures (25 décembre 2026).**

- Fausse conversation de 7 voix de synthèse (bruit, voix lointaines, étouffées, saturées, simultanées, français et espagnol) : 186 mots retrouvés sur 204, 7 voix sur 7.
- Nombre de personnes, sur 14 extraits publics dont on connaît la réponse (VoxConverse, AMI, Simsamu ; 2 à 8 personnes, la moitié avec de la musique aussi forte que les voix) : juste 12 fois, une personne oubliée 2 fois. Prises de parole données à la mauvaise personne : 2 % du temps au plus. Le modèle a pu croiser certains de ces extraits pendant son entraînement : le chiffre est sans doute flatteur.
- Deux vrais enregistrements privés (36 et 52 minutes), utilisés seulement pour les réglages et jamais mis dans le dépôt. Phrases à vérifier : un tiers dans une conversation, près de la moitié quand la musique couvre tout. Les 52 minutes ont été écrites en 76 minutes dans Chrome, sur un petit processeur à deux cœurs sans carte graphique, avec 1,4 Go de mémoire au plus fort.

**Vitesse.** Une fois par appareil, l'atelier essaie la carte graphique sur l'enregistrement d'exemple : elle n'est utilisée que si elle donne le bon texte, et assez vite. Sinon le processeur fait tout ; les poids 4 bits du décodeur y sont relus en 8 bits (`oreille/plume-d8.json`), six fois plus rapide. `sw.js` ajoute les en-têtes qui permettent d'utiliser tous les cœurs.

## Changer un modèle

`docs/souffleur/catalogue.py` télécharge les modèles, calcule tailles et empreintes, et fabrique `ateliers/catalogue.js`. `docs/souffleur/entiers.py` prépare le décodeur 8 bits. Après tout changement, relancer les tests avec `--ecoute`.

## Tests

`python3 -m http.server 8123` à la racine, puis `python3 tests/souffleur.py`. Avec `--ecoute`, les modèles sont téléchargés (667 Mo) et l'exemple est vraiment transcrit.
Après une modification, augmenter le numéro de `CACHE` dans `souffleur/sw.js`.

## Installer et importer

- « Installer l'appli » disparaît une fois l'appli installée (`start_url` finit par `?appli`). Sans invitation du navigateur, un mode d'emploi s'affiche.
- Installée sur Android, l'appli apparaît dans le menu « Partager » (`share_target` du manifeste, reçu par `sw.js`).
- Le bouton « Importer » propose tous les fichiers : une liste de formats grise les enregistrements sur certains téléphones. Un import raté affiche toujours sa raison.
