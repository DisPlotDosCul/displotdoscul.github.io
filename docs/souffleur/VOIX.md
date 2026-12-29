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

La déformation rendait donc la voix robotique **et** moins ressemblante. Depuis la version 13, le comédien est choisi au plus près de la vraie voix, puis parle avec son propre son. La vraie phrase lui donne sa vitesse (demandée au modèle, pas étirée après coup), ses silences et sa force, d'après l'heure de chaque mot : l'enregistrement n'a plus besoin d'être ouvert. Dans l'appli, sur 42 phrases : naturel 3,6, durée à 4 % de la vraie. L'ancienne façon reste au choix, voix par voix (« Calquée sur la vraie »).

UTMOS a appris sur de l'anglais et du chinois : ses notes servent à comparer deux réglages, pas à dire si une voix française est parfaite. La ressemblance reste loin d'une imitation : avec dix comédiens et leurs mélanges, le mieux possible serait de 0,23 (autre oreille, ReDimNet2+), et l'appli atteint 0,18.

**Imiter vraiment quelqu'un** demanderait un modèle de clonage. Rien n'est fait dans ce sens : il faut d'abord l'accord explicite de chaque personne imitée, et un modèle dont les conditions le permettent (voir VEILLE.md).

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
