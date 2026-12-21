# NutriStrat

Appli de nutrition pratique (nom provisoire), dans `nutristrat/`. Plan complet : Claude Doc « NutriStrat : architecture et plan (v0) ».

- JavaScript pur en modules, sans framework ni compilation. Gratuit, sans compte, sans publicité, sans traceur.
- `engine/` : calculs seulement (fonctions pures, aucun accès à la page ni au stockage). `ui/` : affichage. `storage/` : ce qui est gardé sur le téléphone. `platform/` : ce qui changera pour une appli native (Capacitor). `data/` : données sourcées (à venir).
- Règle de rigueur : aucun chiffre inventé. CG = IG mesuré × glucides disponibles (Ciqual) / 100, arrondie une seule fois à l'affichage ; la catégorie (basse ≤ 10,0 ; modérée 10,1 à 19,9 ; élevée ≥ 20,0) se lit sur la valeur affichée.
- Après toute modification d'un fichier de l'appli : augmenter `VERSION` dans `nutristrat/sw.js`, et ajouter tout nouveau fichier à sa liste `FICHIERS`.
- Tests : `cd nutristrat && npm test` (Node 22, aucune installation). Ils tournent aussi sur GitHub à chaque modification.
- Icônes : `icones/icone.svg` et `outils/icone-masquable.svg`, converties en PNG par `node outils/icones.cjs`.
