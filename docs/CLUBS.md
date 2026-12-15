# La Clairière (musiques) et Le Chapiteau (spectacles)

Deux réseaux de conseils entre amis sur le modèle du Ciné-club (15 décembre 2026).

- `clubs/club.js`, `clubs/club.css` : moteur et structure communs ; `clairiere/` et `chapiteau/` : textes, recherche, décor.
- Même projet Firebase, donc même compte, pseudo, amis, bulle, blocages et signalements (à traiter dans le Ciné-club).
- Collections : `musiques`, `spectacles`, `avisMusiques`, `avisSpectacles`. **Publier `firestore.rules`** (Firestore Database > Règles > Publier) : avant, le fil affiche « Bientôt ouvert ».
- Musiques : Deezer (JSONP dans un cadre isolé ; l'adresse de l'extrait expire, elle est redemandée à chaque écoute).
- Spectacles : « Que faire à Paris », lu en direct. Ailleurs qu'à Paris : ajout à la main.
- Carte du logement : `logement/carte/promenades.json` (Ville de Paris, espaces verts ; SNCF, formes des lignes).
- Essais : `tests/regles_clubs.mjs` (70 cas dans l'émulateur Firestore).
