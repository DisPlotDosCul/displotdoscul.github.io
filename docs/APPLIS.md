# Bulles d'idées, Carnet SPM, Beethoven

Trois applis nées dans Claude, installables depuis le site (17 décembre 2026).

- `commun/pont.js` remplace ce que Claude fournissait : dictée (reconnaissance vocale du navigateur), téléchargements, base en ligne (Firebase), fenêtre « Mes données ».
- Tout est gardé sur l'appareil. La sauvegarde en ligne s'active à la main ; chemins `bulles/users/<compte>/…` et `spm/users/<compte>/…`.
- Carnet SPM : données de santé, sauvegarde en ligne réservée à l'administratrice (voir `firestore.rules`).
- Après une modification de `firestore.rules` : console Firebase > Firestore Database > Règles > Publier.
- Après une modification de `pont.js` : augmenter `?v=` dans les deux pages et dans leur `sw.js`.
- Tests : `python3 -m http.server 8123`, puis `python3 tests/applis.py` ; règles : `tests/regles_applis.mjs`.
