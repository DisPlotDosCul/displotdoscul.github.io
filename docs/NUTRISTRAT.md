# NutriStrat

Appli de nutrition pratique (nom provisoire), dans `nutristrat/`. Plan complet : Claude Doc « NutriStrat : architecture et plan (v0) ».

- JavaScript pur en modules, sans framework ni compilation. Gratuit, sans compte, sans publicité, sans traceur.
- `engine/` : calculs seulement (fonctions pures, aucun accès à la page ni au stockage). `ui/` : affichage. `storage/` : ce qui est gardé sur le téléphone. `platform/` : ce qui changera pour une appli native (Capacitor). `data/` : données sourcées.
- Règle de rigueur : aucun chiffre inventé. CG = IG mesuré × glucides disponibles (Ciqual) / 100, arrondie une seule fois à l'affichage ; la catégorie (basse ≤ 10,0 ; modérée 10,1 à 19,9 ; élevée ≥ 20,0) se lit sur la valeur affichée.
- Après toute modification d'un fichier de l'appli : augmenter `VERSION` dans `nutristrat/sw.js`, et ajouter tout nouveau fichier à sa liste `FICHIERS`.
- Tests : `cd nutristrat && npm test` (Node 22, aucune installation). Ils tournent aussi sur GitHub à chaque modification.
- Icônes : `icones/icone.svg` et `outils/icone-masquable.svg`, converties en PNG par `node outils/icones.cjs`.

## Explorateur de nutriments (onglet Cuisiner, étape 1)

- `data/aliments.json` : 2 145 aliments de base de la table Ciqual 2025 (ANSES, Licence Ouverte), 65 constituants. Produit par `python3 -I outils/import_ciqual.py <dossier des XML Ciqual>` (fichiers sur ciqual.anses.fr). Ne jamais l'éditer à la main. Codage : nombre ; `null` = « - » inconnu (jamais 0) ; `"t"` = traces ; `"<x"` = moins de x ; `q` = code de confiance A à D par constituant.
- `data/nutriments.json` : catégories affichées et définition de chaque nutriment (constituant lu, repli, somme, conversion d'unité, repère ANSES par jour, limite de sécurité). Repères : ANSES 2021 et 2016, valeur la plus haute entre hommes et femmes ; les valeurs « calcul » sont dérivées de l'énergie et le disent.
- `data/familles.json` : groupe affiché, origine et portion par défaut de chaque famille, avec un statut (officiel, estimé, provisoire) et sa source ; règles par nom (riz, jaune d'œuf, poudres…).
- `data/biodispo.json` : messages courts de biodisponibilité et consignes de sécurité (haricots rouges). Ils accompagnent une teneur, ils ne la corrigent jamais.
- `data/sources.json` : toutes les sources citées ; un test vérifie que chaque source citée existe.
- Classement : par portion par défaut, pour 100 g ou 100 kcal en bascule ; traces et « < x » à part ; inconnus comptés et cachés ; pourcentage arrondi à 5 % et plafonné ; « bon apport » ≥ 15 %, « apport élevé » ≥ 30 % (pas les mentions légales « source de / riche en ») ; alerte quand une portion dépasse la limite de sécurité par jour.
- Rapport de recherche à l'origine de ces choix : « Nutriments références et biodisponibilité » (25/12/2026), dans les fichiers du projet.

## Mon plat et liste de courses (onglet Cuisiner, étape 2)

- Bouton « + » à côté de chaque aliment classé (portion habituelle) et bouton dans la fiche (quantité choisie). Le plat est gardé sur le téléphone (`storage/plat.js`) et nettoyé à la lecture (`engine/plat.js`).
- « Ce que le plat apporte » : total par nutriment ; « au moins » quand une teneur manque, « environ » quand il y a des traces ; alerte si le plat dépasse une limite de sécurité par jour (sur les seules teneurs mesurées, donc jamais exagérée).
- Liste de courses rangée par rayon, à cocher, partageable. Riz, pâtes, lentilles et haricots choisis cuits s'achètent secs : quantité ÷ rendement de cuisson mesuré (`data/achats.json`, Bognár 2002).
- Les teneurs du plat sont celles des aliments tels que choisis (cuits ou crus) : les pertes de cuisson viendront avec la recette (méthode EuroFIR, jamais appliquée à un aliment Ciqual déjà cuit).
