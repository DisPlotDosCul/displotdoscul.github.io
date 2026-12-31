# Des recommandations de programmateur

Un film aimé devient un départ, pas un produit à reproduire. Les propositions
doivent donner envie d'un rapprochement : une question, une image, un rythme, une
contradiction. Les estimations personnelles orientent le choix sans devenir son texte.

| Approche | Geste de programmation | Données nécessaires |
|---|---|---|
| Double programme | Un film aimé suivi d'un autre qui prolonge une question, une forme ou un motif. | Notes, thèmes ou mots-clés, résumés, durée pour composer une séance complète. |
| Rime lointaine | Retrouver un motif dans un autre pays, une autre époque ou un autre mouvement. | Notes ou premier film choisi, thèmes, mots-clés, pays, année, mouvement, cinéaste, familles et estimations. |
| Contrepoint | Faire dialoguer deux regards opposés sur un même sujet : une tendresse après une inquiétude, un geste collectif après une solitude. | Thèmes communs, résumés, contrastes entre familles, avertissements fiables pour qualifier le contraste. |
| Passeur | Partir d'un cinéaste ou d'un courant connu pour rencontrer une voix voisine encore inexplorée. | Cinéastes, mouvements, pays, périodes, films vus, estimations et parts des familles. |
| Carte blanche | Une petite séance de trois films : un souvenir, une découverte et une porte ouverte. | Films aimés, diversité des familles et des formes, thèmes, durées, états de visionnage. |

## Choix réalisé : la rime lointaine

C'est l'approche la plus ouverte avec les données actuelles : conserver une
affinité et changer d'horizon. Trois rapprochements sont proposés à partir de films
aimés, ou d'un premier film choisi librement. Chaque proposition présente le film
de départ, le film à découvrir et une phrase sensible. Aucun score de recommandation
ni liste de membres ayant aimé le film n'accompagne la proposition.

Une rime doit partager un thème, un mot-clé ou un mouvement ; le cinéaste doit
changer, ainsi que le pays, l'époque d'au moins vingt ans ou le mouvement. Les parts
des cinq familles nuancent cette proximité. Les estimations personnelles existantes,
lorsqu'elles sont disponibles, départagent les possibilités ; leurs seuils restent
dix notes, ou cinq avec la Boussole cinéma. Aucune estimation n'est fabriquée pour
un compte qui n'a pas assez de notes.

Les films vus sont écartés au moment de composer la séance. Les choix restent
stables pendant la consultation et la notation, jusqu'au changement de catégorie
ou au bouton « D'autres rimes ». Le choix d'un autre premier film est aussi explicite.
Les listes et les données Firebase ne sont pas réécrites.

Les phrases reprennent un motif réellement présent dans les métadonnées communes,
ou un mouvement commun ; elles ne prétendent pas résumer une scène précise. Les
voisinages dépendent de la qualité des fiches, dont certaines sont « à vérifier ».
La rime est une proposition de regard, pas une promesse de goût.

Les films qui appartenaient uniquement aux suggestions antérieures restent dans
le catalogue et dans la recherche, même si leur ancienne rubrique change de forme.

## Validation

Le test `python3 tests/cineclub_recommandations.py` vérifie trois propositions
distinctes sans score affiché, l'exclusion des films vus, une phrase par lien,
l'ouverture d'une fiche, la stabilité pendant une notation et le renouvellement
explicite de la séance. Il vérifie aussi le choix manuel d'un premier film et la
préservation des anciens films dans la recherche.

Les essais du 20 octobre 2026 passent à 360 et 1 440 pixels, jour et néon, sans
débordement horizontal ni erreur de console. Un compte sans notes et sans avis
d'autres membres peut composer une séance en choisissant son premier film.
Les seuls enregistrements de test sont les notes explicitement données au profil
fictif ; aucune donnée réelle n'est utilisée.

| | Jour | Néon |
|---|---|---|
| Téléphone | [Capture](captures/recommandations/telephone-jour.png) | [Capture](captures/recommandations/telephone-neon.png) |
| Ordinateur | [Capture](captures/recommandations/ordinateur-jour.png) | [Capture](captures/recommandations/ordinateur-neon.png) |

## Questions à valider

- [ ] La rime lointaine est-elle la bonne porte d'entrée parmi les cinq approches ?
- [ ] Trois propositions à la fois et une phrase par rapprochement conviennent-elles ?
- [ ] Le changement de pays, d'époque ou de mouvement ouvre-t-il assez le choix ?

## Soirée ciné qui respecte les goûts de chacun (15 novembre 2026)

Problème vu par Licia : une soirée avec sa mère proposait des films à son goût à elle, malgré dix minutes de mode Express.
Causes : la Soirée utilisait un modèle simplifié qui ignorait le questionnaire de la Boussole et reprenait, en dessous de
trois notes, l'estimation du catalogue (faite pour Licia) ; « Pas aimé » valait 4/10 ; Express proposait d'abord les films
pointus du club, souvent pas vus, donc sans avis.
- La Soirée lit les notes **et** le questionnaire de chaque personne ; sans rien, elle reste neutre (6,5).
- Chacun compte par rapport à sa propre moyenne, et la personne la moins convaincue compte double : un film doit plaire à tous.
- Un message signale quand on connaît encore peu les goûts de quelqu'un.
- Boutons : Adoré (9), Bien (7), Bof (5), Pas aimé (2) ; la note sur 10 reste disponible.
- Express propose d'abord les films qu'on a le plus de chances d'avoir vus (connus, grand public), et apprend des réponses
  toutes les cinq réponses (beaucoup de « Pas vu » sur les films anciens ? il en propose moins).

## Express qui s'adapte (15 novembre 2026)

Chaque film est choisi au moment de l'afficher (`xpNext`), selon trois questions : l'a-t-on sans doute vu (films connus
au départ, puis ce que les « Vu » et « Pas vu » apprennent, surtout par courant, époque et pays) ; va-t-il plaire (notes
et Boussole : on va vers les catégories aimées, on quitte celles qui ne plaisent pas) ; que nous apprendrait-il (une
catégorie jamais essayée est tentée de temps en temps). Au début, on cherche surtout des films vus ; le goût pèse de plus
en plus avec les notes. Simulation : une personne qui ne connaît que Hollywood et n'aime que les comédies passe de 4 films
vus sur 10 au départ à 6 et 7 sur 10 ensuite, avec surtout des comédies.

## Suggestions à égalité (31 décembre 2026)

L'estimation affichée est arrondie au dixième et plafonnée à 9,9 : chez quelqu'un qui note haut, des dizaines de films arrivaient à
égalité, et l'ordre alphabétique décidait (le podium montrait « 2 ou 3 choses… », « 2001 », « 37°2 »). `RECO.S` garde la valeur
précise, et `estCmp` départage avec elle, au podium comme dans les listes « susceptibles de te plaire ». Le podium compte aussi les films
marqués « Pas vu » ou « Oublié », qui en étaient exclus.
