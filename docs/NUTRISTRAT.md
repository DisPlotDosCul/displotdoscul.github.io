# NutriStrat

Appli de nutrition pratique (nom provisoire), dans `nutristrat/`. Plan complet : Claude Doc « NutriStrat : architecture et plan (v0) ».

- JavaScript pur en modules, sans framework ni compilation. Gratuit, sans compte, sans publicité, sans traceur.
- `engine/` : calculs seulement (fonctions pures, aucun accès à la page ni au stockage). `ui/` : affichage. `storage/` : ce qui est gardé sur le téléphone. `platform/` : ce qui changera pour une appli native (Capacitor). `data/` : données sourcées.
- Règle de rigueur : aucun chiffre inventé. CG = IG mesuré × glucides disponibles (Ciqual) / 100, arrondie une seule fois à l'affichage ; la catégorie (basse ≤ 10,0 ; modérée 10,1 à 19,9 ; élevée ≥ 20,0) se lit sur la valeur affichée.
- Après toute modification d'un fichier de l'appli : augmenter `VERSION` dans `nutristrat/sw.js`, et ajouter tout nouveau fichier à sa liste `FICHIERS`.
- Tests : `cd nutristrat && npm test` (Node 22, aucune installation). Ils tournent aussi sur GitHub à chaque modification.
- Icônes : `icones/icone.svg` et `outils/icone-masquable.svg`, converties en PNG par `node outils/icones.cjs`.

## Explorateur de nutriments (onglet Cuisiner, étape 1)

- `data/aliments.json` : 2 154 aliments de base (dont le sel et trois sauces salées pour les recettes) de la table Ciqual 2025 (ANSES, Licence Ouverte), 65 constituants. Produit par `python3 -I outils/import_ciqual.py <dossier des XML Ciqual>` (fichiers sur ciqual.anses.fr). Ne jamais l'éditer à la main. Codage : nombre ; `null` = « - » inconnu (jamais 0) ; `"t"` = traces ; `"<x"` = moins de x ; `q` = code de confiance A à D par constituant.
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
- Les teneurs du plat sont celles des aliments tels que choisis (cuits ou crus) : les pertes de cuisson sont calculées avec la recette, à l'étape 3.

## Recette (onglet Cuisiner, étape 3)

- `engine/recette.js` : générateur déterministe, sans IA ni réseau. Entrée : le plat, le temps disponible (15, 30, 45, 60 min ou sans limite), le four, le placard coché. Sortie : jusqu'à trois recettes (celles qui tiennent dans le temps d'abord ; sinon la plus rapide, avec le dépassement), plus les « autres façons ».
- Formats : bol, poêlée, plaque au four, velouté, salade, bol sucré. Styles (méditerranéen, français, japonais, chinois, thaï, indien, mexicain) choisis selon les aliments du plat et le placard ; ils donnent la graisse, la base aromatique, les épices, l'umami, l'acide, l'herbe et le croquant.
- `data/cuisine.json` : rôle et état de chaque aliment tirés de sa famille et de son nom Ciqual (règles par motif, la première qui donne une propriété gagne), temps de cuisson par technique avec leur source (la dernière règle de chaque technique est la règle par défaut, sans source, affichée « indicatif »), modèles de cuisine, placard (50 ingrédients, 11 cochés par défaut).
- Ordre des étapes pour une personne seule (`ordonner`) : départs (ail, four, eau), longues cuissons (les plus longues d'abord, une cuisson qui en attend une autre passe après elle), préparations à froid, cuissons à la minute, assemblage. Une vapeur est lancée avant les préparations à froid si cela finit plus tôt. Les durées de préparation sont des estimations.
- Règles du rapport « Science du goût et cuisson » : sel ≤ 1,5 g par plat sel des ingrédients compris (OMS), acide en fin de cuisson, umami ajouté si le plat n'en a pas, ail écrasé et reposé 10 min puis chauffé 3 min au plus (sinon mangé cru), moutarde en poudre sur les choux longuement cuits, gras avec les caroténoïdes, croquant, amertume adoucie, sécurité (températures à cœur, riz, haricots rouges).
- Pertes à la cuisson (`apport`) : méthode EuroFIR, facteur par ingrédient tiré de `data/retention.json` (table USDA R6, 2007, domaine public, 78 lignes), plafonné à 1. Facteur 1 pour un aliment cru ou que la recette cuit jusqu'à l'état décrit par Ciqual. Protéines, glucides, fibres et lipides : pas de perte (seul le poids change). Minéraux grillés à sec : pas de perte. Sans ligne de la table (vitamine K, vitamine E…) : chiffre avant cuisson, en le disant ; un aliment qui apporte moins de 5 % du total ne bloque pas le chiffre. Velouté : compté comme bouilli égoutté, donc estimation basse.
- Écran (`ui/vues/recette.js`) : réglages gardés sur le téléphone, étapes à cocher, minuteurs, écran gardé allumé (Wake Lock), recette à partager.
- Tests : `tests/recette.test.js` génère toutes les recettes de 7 plats d'essai à tous les temps et vérifie sources, ordre, sel, ail, épices, velouté, plaque.
- Nombre de personnes (1 à 8, `personnes` dans les réglages, partagé avec la liste de courses) : le format se choisit sur la part d'une personne, puis toutes les masses sont multipliées, placard compris (huile, ail, oignon, épices, acide, herbes, croquant). Sel : 1,5 g par assiette. Les apports (`apport`) restent donnés pour une part. À partir de 3 personnes, un avertissement dit de prendre une grande poêle ou deux plaques.
- Formule (critères de Licia, mémoire « recette idéale ») : tableau Ingrédient | Quantité (grammes d'abord, puis la mesure : cuillères, gousse, demi-oignon) | Rôle (nutriment pour lequel l'aliment a été choisi, ou rôle de goût pour le placard ; « Apporte : » liste les nutriments dont il est une source principale). Le sel s'écrit en grammes et en toutes lettres (« un quart de cuillère à café »), jamais en fraction chiffrée.
- Apports, pour chaque nutriment suivi : ingrédients qui l'apportent (`principalesSources` : 10 % du total au moins, trois au plus, jusqu'à 80 %), marge face à la limite de sécurité (total avant cuisson, teneurs mesurées, donc borne haute ; colonne `limite.col` pour la vitamine A), et « Pour compléter dans la journée » : pour les nutriments sous le repère, les trois aliments les plus riches par portion hors plat, exclusions respectées, sans dépasser une limite, de groupes différents et sans le même aliment sous deux formes. Pas de chiffre pour 100 g : le poids final après cuisson n'est pas connu.

## Ce que je ne mange pas (#/exclusions, depuis Mon profil)

- `engine/exclusions.js` : alimentation végétarienne ou végétalienne (reprise de la question « Vous mangez… » du profil : une seule réponse), 14 allergènes de l'annexe II du règlement (UE) 1169/2011, aliments retirés un par un (`storage/exclusions.js`).
- Repérage par famille Ciqual et par mots entiers du nom, avec exceptions (« lait de coco », « haricot beurre », « noix de coco », « sans soja »). En cas de doute, l'aliment est écarté (bouillons pour le céleri, fruits séchés et vinaigres pour les sulfites, pâtes fraîches pour les œufs). Ciqual ne connaît ni les traces ni les recettes de marque : l'écran le dit, l'étiquette fait foi.
- Effets : l'explorateur ne classe plus les aliments exclus (et dit combien), le placard des recettes les grise, « Pour compléter » les évite ; le plat et la recette préviennent si un aliment exclu y est déjà. Chaque fiche d'aliment affiche les allergènes repérés et un bouton « Ne plus me proposer cet aliment ».
- Tests : `tests/exclusions.test.js` (vrais positifs, noms trompeurs, régimes, classement filtré).

## Profil (bouton en haut à droite)

- `engine/profil.js` (pur), `storage/profil.js` (clé `profil`, sur le téléphone seulement), `ui/vues/profil.js` (`#/profil`). Rapport à l'origine des choix : « Nutrition selon sport et rythme de vie » (26/12/2026), dans les fichiers du projet.
- Questions à choix, toutes facultatives : âge, repères femme / homme / sans réponse, état (enceinte, allaitement, ménopause), règles abondantes, alimentation, activité, heures, situations, quotidien, coucher, objectif. Une réponse à une question masquée ne compte plus (`effectif`).
- Repères adaptés (`reperesAdaptes`), appliqués à `def.repere` par `appliquerProfil` dans `ui/donnees.js` (l'explorateur, le plat et les recettes les lisent tous). Sans réponse : la plus haute des deux valeurs, comme avant. Femme : A 650, E 9, B5 5, B6 1,6, magnésium 300, cuivre 1,5, zinc 9,3 ; calcium 950 dès 25 ans ; fer 16 si règles abondantes ou incertaines, 11 sinon et dès la ménopause ; zinc 14 / 11 (900 mg de phytates) en alimentation végétarienne (choix de l'appli). B1, B3, ALA, acide linoléique et protéines suivent l'énergie de référence (2600 / 2100 kcal, 2308 / 1877,8 après 65 ans) ; protéines 1 g/kg après 65 ans (poids de référence 65,1 / 55,6 kg), 1,2 g/kg pour un sportif adulte qui a donné sa tranche de poids.
- Prudence : calories masquées par défaut (classement « pour 100 kcal » et énergie de référence seulement si la personne les demande) ; tranche de poids de 10 kg facultative, jamais écrite nulle part, ignorée avant 18 ans ; mode « sans chiffres de poids ni de calories » ; grossesse et allaitement signalés comme non pris en compte ; avant 18 ans, avertissement et pas de quantités par kilo ; aucun objectif de perte de poids.
- Pistes (`pistes`) : chaque phrase porte sa confiance et ses sources (`data/sources.json`), ou dit « aucune étude trouvée ». Correspondance heures → glucides affichée comme extrapolation ; caféine jamais proposée pour la performance (ANSES) ; contorsion : « aucune étude », pistes adaptées de la danse.
- Signaux d'alerte facultatifs : réponses jamais enregistrées ; un « oui » affiche le message d'orientation (sans score) et passe l'appli en mode sans chiffres. Aucun numéro d'écoute tant qu'il n'a pas été vérifié sur un site officiel.
- Avant d'ouvrir de vrais repères de grossesse : rechercher la sécurité alimentaire (ANSES) et l'avis ANSES 2019 sur la grossesse ; relire les valeurs « V1 » du rapport PDF ouvert.
- Tests : `tests/profil.test.js` (valeurs, calculs retrouvant les données, tranche jamais écrite, pas de kcal par défaut, sources existantes).

## Crayon à idées de l'administratrice et tâche du soir

- Un onglet ✎ sur le bord droit de l'appli, visible seulement par l'administratrice : `ui/crayon.js`. NutriStrat n'a pas de compte ; `platform/administratrice.js` lit la connexion du Ciné-club que Firebase range sur le téléphone (même site, donc même mémoire), sans charger Firebase, et compare l'empreinte SHA-256 de l'adresse (vérifiée) à celle de `firestore.rules`. Pour toute autre personne, rien ne part sur Internet.
- Dictée vocale en français : `platform/dictee.js`, reprise du Ciné-club (écoute continue, mots répétés d'Android retirés, relance après une pause).
- Chaque note est gardée sur le téléphone (`storage/crayon.js`), puis chiffrée (`platform/chiffrement.js` : AES-GCM + RSA-OAEP avec la clé publique de la tâche) et déposée dans la collection `pourclaude` de la base du Ciné-club, avec un identifiant `nutristrat_…`. Sans réseau, elle part plus tard. Une note effacée avant le passage de la tâche est retirée de la collection.
- La tâche programmée « NutriStrat : améliorations du soir » (22 h 40, heure de Paris) lit seulement les identifiants `nutristrat_…`, applique ce qu'elle peut, publie sur main et envoie un récapitulatif. Celle du Ciné-club ne lit que les identifiants `n_…`. La clé privée n'est que dans la tâche.
- Suivi : `outils/notes-claude-traitees.json` (identifiants, dates et statuts, jamais le texte des notes). L'appli le lit pour afficher sous chaque note ce que la tâche en a fait. Le service worker ne garde jamais de copie de `outils/`.
