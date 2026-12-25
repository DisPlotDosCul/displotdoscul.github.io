# Bulles d'idées, Carnet SPM, Beethoven

Trois applis nées dans Claude, installables depuis le site (17 décembre 2026).

- `commun/pont.js` remplace ce que Claude fournissait : dictée (reconnaissance vocale du navigateur), téléchargements, base en ligne (Firebase), fenêtre « Mes données ».
- Tout est gardé sur l'appareil. La sauvegarde en ligne s'active à la main ; chemins `bulles/users/<compte>/…` et `spm/users/<compte>/…`.
- Carnet SPM : données de santé, sauvegarde en ligne réservée à l'administratrice (voir `firestore.rules`).
- Après une modification de `firestore.rules` : console Firebase > Firestore Database > Règles > Publier.
- Après une modification de `pont.js` : augmenter `?v=` dans les deux pages et dans leur `sw.js`.
- Tests : `python3 -m http.server 8123`, puis `python3 tests/applis.py` ; règles : `tests/regles_applis.mjs`.

# Bouton « Installer » de toutes les applis

- `commun/installer.js` (25 décembre 2026) : un `<button data-installer hidden>` dans la page suffit. Il lance l'installation du navigateur, ou montre les gestes à faire (iPhone, Android, ordinateur), et disparaît dans l'appli installée.
- `commun/sw-base.js` : hors-ligne commun ; chaque appli a un petit `sw.js` avec sa liste de fichiers.
- Une appli est installable avec : `manifest.webmanifest` (dont `id`), icônes PNG 192 et 512, `apple-touch-icon` PNG.
- NutriStrat a son propre code (`nutristrat/platform/web.js` et `ui/installer.js`), car elle ne charge rien hors de son dossier. Ciné-club, Le Souffleur, Cap Logement et Prix du loyer gardent leur bouton d'origine.
- Après une modification d'`installer.js` : augmenter `?v=` dans les pages et les `sw.js`.
- Test : `node tests/installer.cjs`.
