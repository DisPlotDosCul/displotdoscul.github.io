# Connaître une voix : ce que disent les études, et ce qu'on en a fait

## Quel enregistrement apprend le mieux une voix ?

| Question | Ce qu'on sait | Dans l'appli |
|---|---|---|
| Lire suffit ? | Mélanger lecture, chant et fredonnement donne moins d'erreurs que la lecture seule (46 personnes, PLOS ONE, 2020). | Quatre phrases d'abord, puis d'autres façons de parler. |
| Chanter, utile ? | Oui en plus des phrases. À la place des phrases, c'est moins bon : on ne chante pas comme on parle. | Un petit air à la fin, facultatif. |
| Chuchoter ? | Les cordes vocales ne vibrent plus : c'est un cas à part, où les modèles se trompent bien plus souvent. | Une phrase chuchotée, gardée à part. |
| Petite voix, grosse voix ? | Changer exprès sa hauteur ou son timbre est ce qui éloigne le plus une voix d'elle-même. | Une phrase de chaque. |
| Redire après coup ? | Mesuré ici, sur des dialogues abîmés exprès : trois répliques par personne rendues à la main font passer les erreurs de 39 % à 9 %. | « M'aider à reconnaître cette voix » : l'appli choisit les phrases où elle a hésité. |

## Des phrases choisies critère par critère

| Ce qu'il faut savoir d'une voix | Ce qui le donne | La phrase |
|---|---|---|
| Son grain, qui vient de la forme du nez et de la bouche | Les voyelles et les sons « m » et « n » portent le plus d'identité ; les « s », « f », « ch » n'en portent pas plus que la moyenne. | « Maman m'emmène en montagne, un matin de novembre. » |
| Sa musique : hauteur, montée des questions | Une question longue, presque toute chantée par les cordes vocales. | « On mange où, demain midi ? Au moulin, au marché, ou à la maison ? » |
| Ce qu'elle devient de loin | L'écart entre la voix prise de près et la voix entendue de loin est la première cause d'erreur. | « Ohé, tout le monde !… », dite de sa place, le téléphone au milieu de la table |
| Ce qu'elle devient quand on joue | Petite voix, grosse voix, chuchotement, air fredonné. | Une phrase de chaque, facultative |
| Ce qui la sépare d'une voix proche | Si deux inscrits se ressemblent trop, deux phrases de plus. | Choisies par l'appli |
| Le bruit de fond | Rien à dire : il est mesuré pendant toute la soirée, toutes les dix secondes. | Aucune |

Mesuré ici, à durée égale, sur 31 voix publiques inscrites en clair puis reconnues dans une version très abîmée (une seule empreinte, donc un cas exprès très dur) : trois secondes riches en « m » et « n » en reconnaissent 25 %, contre 19 % pour trois secondes prises au hasard ; cinq secondes, 28 % contre 24 %. Les sons « s », « f », « ch » n'apportent rien (21 %).

## Des comédiens plus vrais

Jusqu'à la version 12, la voix du comédien était déformée pour suivre la vraie phrase : hauteur du corps entier, mélodie et rythme centième par centième. Mesuré sur 21 personnes et 42 phrases publiques, avec une oreille automatique qui note le naturel de 1 à 5 (UTMOS) et une empreinte de voix :

| Réglage | Naturel | Ressemblance |
|---|---|---|
| Avant : tout suit la vraie phrase | 1,7 | 0,17 |
| Sans suivre la mélodie ni le rythme | 2,2 | 0,18 |
| Voix du comédien telle quelle, 5 pas de calcul | 3,0 | 0,30 |
| Voix telle quelle, 8 pas | 3,4 | 0,29 |
| Voix telle quelle, 10 pas | 3,4 | 0,29 |
| Voix telle quelle, hauteur changée d'un seul demi-ton | 3,3 | 0,21 |

La déformation rendait donc la voix robotique **et** moins ressemblante. Depuis la version 13, le comédien est choisi au plus près de la vraie voix, puis parle avec son propre son. La vraie phrase lui donne sa vitesse (demandée au modèle, pas étirée après coup), ses silences et sa force, d'après l'heure de chaque mot : l'enregistrement n'a plus besoin d'être ouvert. Dans l'appli, sur 42 phrases : naturel 3,6, durée à 4 % de la vraie. L'ancienne façon est restée au choix jusqu'au 29 décembre 2026 (« Suit sa mélodie »), puis a été remplacée : voir plus bas.

UTMOS a appris sur de l'anglais et du chinois : ses notes servent à comparer deux réglages, pas à dire si une voix française est parfaite. La ressemblance reste loin d'une imitation : avec dix comédiens et leurs mélanges, le mieux possible serait de 0,23 (autre oreille, ReDimNet2+), et l'appli atteint 0,18.

**Imiter vraiment quelqu'un** demanderait un modèle de clonage. Rien n'est fait dans ce sens : il faut d'abord l'accord explicite de chaque personne imitée, et un modèle dont les conditions le permettent (voir VEILLE.md).

## Suivre la mélodie sans devenir un robot (29 décembre 2026)

Mesuré sur 20 phrases publiques. Naturel : UTMOS, de 1 à 5. Mélodie : à quel point la voix monte et descend comme la vraie phrase, de -1 à 1. Compris : ce que le modèle d'écoute relit.

| Réglage | Naturel | Mélodie | Compris |
|---|---|---|---|
| Une prise, telle quelle | 3,29 | 0,14 | 0,88 |
| La meilleure de 3 prises | 3,19 | 0,35 | 0,87 |
| Avant : tout refait, période par période | **2,01** | 0,69 | 0,89 |
| La note pliée, moitié du chemin, 3 demi-tons au plus | 2,92 | 0,40 | |
| La même, sur la meilleure de 3 prises | 2,83 | 0,54 | |
| La note pliée jusqu'au bout, 6 demi-tons | 2,70 | 0,56 | |

L'ancienne méthode abîmait la voix même sans rien changer (3,43 → 2,43) : elle reconstruisait aussi les souffles et les consonnes, et étirait le temps. La nouvelle (`plier`, `ateliers/allure.js`) recopie tel quel tout ce qui n'est pas chanté, ne touche pas au temps, et cherche chaque période là où deux voisines se ressemblent le plus : sans écart, le son ressort identique. Le rythme, lui, vient du modèle, comme pour la façon naturelle. S'il y a de l'avance, le comédien dit la phrase trois fois et garde la prise la plus proche (`NAT.prises`).

Dans l'appli, sur 14 répliques de la pièce d'exemple : 3,52 pour la façon naturelle, 3,22 en suivant la mélodie.

## Une troupe plus grande (29 décembre 2026)

277 voix essayées : les dix de départ, leurs mélanges à deux ou trois, d'autres doses, et des voix qui s'éloignent d'une autre (« F1+M4:-0.2 »). Chacune a dit trois phrases ; on garde celles qui sont assez naturelles (2,85 ou plus) et bien comprises (0,90 ou plus). Il en reste 212, dont les 71 d'avant, gardées pour les pièces qui s'en servent déjà. Toutes viennent des comédiens de Supertonic : aucune n'est faite à partir de la voix de quelqu'un.

| 31 vraies personnes | 71 voix | 212 voix |
|---|---|---|
| Ressemblance (ReDimNet2+, une oreille qui n'a pas servi à choisir) | 0,179 | 0,195 |
| Écart de hauteur, en demi-tons | 2,5 | 2,2 |
| Naturel de la voix choisie | 2,97 | 3,06 |

Le gain est réel mais petit : c'est une voix plus proche, pas une imitation. `oreille/troupe.json` : `[hauteur, éclat, empreinte, naturel]` ; une voix sous 2,85 n'est plus choisie toute seule.

## Bien prononcer (29 décembre 2026)

Supertonic lit les lettres sans dictionnaire. En français, il se trompe toujours sur les mêmes mots. Vérifié avec un reconnaisseur de sons du français (Cnam-LMSSC, wav2vec2-french-phonemizer) comparé à la prononciation attendue (espeak-ng), sur environ 3 700 mots courants et 430 phrases de tous les jours :

- « -ille » dit « -il » (fille, vanille) ; « ch » dit [ch] au lieu de [k] (écho, orchestre, chorale) ; dernière consonne prononcée (tabac, gentil, outil, banc) ;
- « ils parlent » dit « ils parlan » ; « six heures » dit « siks heures », « sept » avec son p, « soixante » dit « soiksante » ;
- « con ou quoi » dit « connou quoi » : une liaison de trop, devant une voyelle ;
- 1998, 92, 80 euros, « 1er » : bredouillés.

`ateliers/diction.js` récrit ces mots-là pour le comédien seulement (« fille » devient « fiye ») ; l'écran ne change pas. Pour chaque mot, jusqu'à neuf écritures ont été dites par deux à cinq voix, et la mieux entendue gardée. Vérification sur 159 phrases changées, avec trois voix qui n'avaient pas servi à choisir : 738 sons faux avant, 272 après, dont une bonne part vient du reconnaisseur lui-même. Pour ajouter un mot : le mesurer d'abord avec `docs/souffleur/diction.py`.

## Quelles voix prend-on ?

- **Ce qu'une oreille reconnaît.** Méta-analyse de Laukka et Elfenbein (2021, 37 études) : beaucoup d'émotions, agréables ou non, se reconnaissent à la voix même entre cultures, et mieux au sein d'une même culture. Cowen et ses collègues (2019) en distinguent au moins 12 dans la façon de parler, et 24 dans les cris, rires et soupirs.
- **Ce qui est fréquent.** Le neutre d'abord. Selon les corpus, il représente de la moitié à plus des trois quarts des répliques, et la joie domine souvent le reste. Il n'existe pas, à notre connaissance, de statistique fiable sur « la petite voix mignonne » ou « la voix sournoise » dans la vie courante.
- **Pourquoi on change de voix.** Dominer, séduire, parler à un bébé, imiter : ces changements sont décrits dans la revue de Hughes et Puts (2021) et le numéro de la Royal Society dirigé par Leongómez et Pisanski (2021). Voix grave pour s'imposer, par exemple.
- **Des étiquettes toutes faites.** ParaSpeechCaps (2025) classe la parole avec 59 étiquettes, en séparant ce qui tient à la personne (rauque, nasillarde) et ce qui tient au moment (chuchoté, rieur). `app/facons.js` reprend cette séparation : les thèmes « Timbre » et « Force et rythme » d'un côté, les intentions de l'autre.

`app/facons.js` compte environ 390 mots, rangés en 12 thèmes. C'est une liste écrite pour le théâtre, pas un résultat d'étude.

## Sources

- https://pmc.ncbi.nlm.nih.gov/articles/PMC7657545
- https://sage.figshare.com/collections/Cross-Cultural_Emotion_Recognition_and_In-Group_Advantage_in_Vocal_Expression_A_Meta-Analysis/4858011
- https://www.nature.com/articles/s41562-019-0533-6
- https://pmc.ncbi.nlm.nih.gov/articles/PMC6586540
- https://pmc.ncbi.nlm.nih.gov/articles/PMC8558778
- https://pmc.ncbi.nlm.nih.gov/articles/PMC8558768
- https://arxiv.org/abs/2503.04713
- Part du neutre : https://arxiv.org/pdf/2603.07138 et https://arxiv.org/pdf/2110.14957
- Voyelles et nasales : https://www.isca-archive.org/interspeech_2015/gallardo15b_interspeech.pdf, https://arxiv.org/pdf/1807.05813 (revue des travaux de Huang et Epps, et de Moez), https://scholarlypublications.universiteitleiden.nl/access/item%3A3210580/view
- Voix de loin : https://aclanthology.org/2024.lrec-main.1234.pdf (RoboVox, en français), https://arxiv.org/pdf/2005.08046
