# Âges conseillés et sujets sensibles

Chaque fiche affiche un âge conseillé (« dès 12 ans ») et, dans « Âge et contenus
sensibles », l'âge pour une personne sensible et les sujets délicats avec leur intensité.
La classification officielle n'est ni affichée ni utilisée : elle est moins précise, et la
commission du CNC (Centre national du cinéma et de l'image animée) ne classe que les films
en salle. La recherche et la grille complète sont dans le doc
« Ciné-club — Âges conseillés et points d'attention ».

## Grille

Âge conseillé selon l'intensité : 1 évoqué, 2 montré, 3 intense. L'âge du film est le plus
élevé de ses sujets ; l'âge « personne sensible » est le palier suivant (6, 9, 12, 14, 16, 18, 21, 25). Un âge vérifié peut être
n'importe quel âge de 0 à 25 ans (8, 11, 17, 19…) : le cerveau continue de mûrir jusqu'à 25 ans environ.

| Clé | Sujet | Évoqué | Montré | Intense |
| --- | --- | --- | --- | --- |
| `peur` | Images effrayantes | tous | 6 | 12 |
| `danger` | Dangers réalistes | tous | 9 | 12 |
| `mort` | Mort et deuil | tous | 6 | 9 |
| `violence` | Violence et sang | 6 | 12 | 16 |
| `suicide` | Suicide | 12 | 14 | 16 |
| `automut` | Automutilation | 12 | 16 | 16 |
| `tca` | Troubles alimentaires | 12 | 14 | 16 |
| `sexuel` | Violences sexuelles | 12 | 16 | 18 |
| `famille` | Violences familiales | 12 | 14 | 16 |
| `drogue` | Drogues et alcool | tous | 12 | 16 |
| `discri` | Discrimination | tous | 12 | 16 |
| `sensoriel` | Lumières clignotantes, caméra qui tremble | sans âge | | |

La grille est la constante `AGE_G` de `carnet-de-films/index.html`.

## D'où viennent les sujets

Ils s'additionnent ; pour un même sujet, l'intensité la plus forte l'emporte.

1. Les anciens avertissements `av` des fiches (provisoire) : violence explicite → violence
   intense, images choquantes → images effrayantes intenses, maltraitance → violences
   familiales, les autres → sujet montré. Mots-clés `horreur`, `enfants-inquietants`, `violence`.
2. `carnet-de-films/ddtd.json` : Does the Dog Die, lu chaque mois par
   `.github/workflows/cineclub-ddtd.yml` (`outils-ddtd/recuperer.py`), et aussitôt qu'on change
   la traduction des sujets. Un sujet compte avec au moins 3 « oui » et deux fois plus de « oui »
   que de « non ». **Ces sujets servent aux signalements et à « Mes sujets sensibles », pas au
   calcul de l'âge** : Does the Dog Die dit si un sujet est là, pas comment il est montré
   (le premier passage, le 17 décembre, donnait 16 ans au *Voyage de Chihiro*). Les votes bruts
   sont gardés dans `outils-ddtd/brut.json` (non chargé par le site) pour recalibrer plus tard
   avec les votes de sévérité, sans nouvelle requête. La mention « Powered by DoesTheDogDie.com »
   s'affiche sur les fiches concernées, comme l'exigent leurs conditions.
3. `complements.json → fiches → pa` : sujets vérifiés à la main.
4. `complements.json → fiches → age` : `{ "c": âge conseillé, "s": personne sensible, "src": sources }`,
   vérifié à partir des organismes spécialisés (Common Sense Media, Kijkwijzer, BBFC, FSK, Benshi) ;
   il remplace le calcul. Exemple : *Les Trois Brigands*, 6 ans et 9 ans pour une personne sensible.

Sans aucun sujet connu, la fiche n'affiche pas d'âge plutôt qu'un « tous âges » non vérifié.

## Répercussions à l'âge adulte, recherche et Espoir (17 décembre)

Trois champs de plus dans `complements.json → fiches`, affichés dans « Âge et contenus sensibles » :

- `rp` : `{ "k": "peser" | "revoir", "t": raison }`. « Peut peser à l'âge adulte » (peur ou deuil qui
  marque, comme les ânes de *Pinocchio*) ou « À revoir en grandissant » (modèle amoureux ou humour sur un
  sujet grave, comme *La Belle et la Bête* de Disney). Pour les œuvres jeunesse.
- `rech` : liste de sujets dont la note « Ce que dit la recherche » s'affiche (repliée). Les notes et
  leurs sources sont la constante `RECH` de `carnet-de-films/index.html` ; chacune dit quand les études
  directes manquent. Les sujets viennent des sections Santé mentale (sous-parties psychoses, bipolarité,
  personnalités, troubles alimentaires, dépression, traumatismes, addictions, hôpital psychiatrique), des
  sujets vérifiés (`pa`, `av`) et des sujets Does the Dog Die nets (au moins 5 « oui » et trois fois plus
  que de « non »).
- `espoir` : une phrase. Affiche l'étiquette « Espoir » pour tout le monde, à côté de l'âge, quand un
  personnage traverse une crise et s'en sort (effet Papageno).

Les âges vérifiés du 17 décembre viennent de Common Sense Media (âge et raisons), ou de Benshi pour des classiques français ; quand aucun des deux n'a
de fiche, la source utilisée est écrite dans `src`.

## Recalibrage de Does the Dog Die

`python3 outils-ddtd/recalibrer.py` compare l'âge que donneraient les votes de sévérité de Does the Dog Die
aux âges vérifiés, sans requête réseau, et écrit `outils-ddtd/recalibrage.md`. Résultat du 17 décembre :
sur 134 films, aucune règle ne tombe à 2 ans près pour plus de 40 % d'entre eux (écart moyen de 4 ans), les votes de sévérité sont trop rares
(un seul vote pour près des deux tiers des sujets notés). Does the Dog Die reste donc réservé aux signalements.

## Mes sujets sensibles

Dans le panneau « Aa », chacun coche les sujets qu'il préfère éviter (enregistré sur
l'appareil, `carnetSensiblesV1`). Les fiches concernées sont signalées
(« ⚠️ Contient un de tes sujets sensibles »), ou masquées avec « Masquer ces films ».
Les avertissements restent repliés pour les autres : la recherche montre qu'imposés à tous,
ils n'aident pas et ajoutent de l'anxiété.

## Clé Does the Dog Die

Gratuite : compte sur doesthedogdie.com, clé sur la page profil, puis dans GitHub
**Settings → Secrets and variables → Actions → New repository secret**, nom `DDTD_API_KEY`.
Sans clé, le travail mensuel s'arrête sans rien changer. On peut aussi le lancer à la main :
**Actions → Ciné-club — sujets sensibles Does the Dog Die → Run workflow**.
Offre gratuite : usage non commercial, 5 000 requêtes par mois (le script s'arrête à 4 500).
Plus tard, peut-être : l'offre payante et ses « Scene Alerts » (alertes minutées écrites par
des professionnels), à demander à licensing@doesthedogdie.com.

## Vérification

```sh
python3 tests/cineclub_ages.py --donnees-seules   # données, traduction Does the Dog Die, syntaxe
python3 tests/cineclub_ages.py                    # + navigateur : âge, personne sensible, signalé puis masqué
```
