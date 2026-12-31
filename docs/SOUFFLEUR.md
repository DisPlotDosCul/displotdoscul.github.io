# Le Souffleur

Une conversation devient une pièce de théâtre. Appli installable, dans `souffleur/` (décembre 2026).

## Ce qu'elle fait

- **Impro** : tout le monde s'inscrit (prénom, portrait, voix, une case d'accord), puis on commence ensemble. La pièce est à tous. On peut aussi commencer sans s'inscrire.
- **Soirée** : chacun s'ajoute quand il arrive, même pendant l'enregistrement, et partage sa voix ou la garde derrière une question secrète.
- **Importer** un son. Il est recopié dans le coffre, puis ouvert par tranches : on peut quitter l'appli, elle reprend où elle en était. Les textes de noScribe, `.vtt`, `.srt` et `.txt` s'ouvrent aussi.
- **Écrire** en coulisses : qui parle, quoi, dans quelle langue. On dit la langue qu'on parle surtout, celles qui passent, qui est là et les noms qu'on prononce. Les passages incertains sont signalés pour être réécoutés ; ceux qui sont trop brouillés deviennent `[~]`. Pendant ce temps on peut lire, importer, enregistrer ou éteindre l'écran.
- **Lire** : livre de théâtre dont les pages tournent, une couleur, une tête et une voix par personnage, traduction en italique, lecture à voix haute depuis n'importe quelle phrase, à la vitesse voulue. Chaque comédien (femme ou homme) est choisi et réglé d'après la vraie voix : hauteur, douceur, rythme.
- **La voix de chacun** : ses notes, ses harmoniques, et des conseils de jeu.
- **Retravailler** : corriger à l'oreille (lent, éclairci, en boucle), réécrire pour la scène sans toucher à la transcription, couper, déplacer, ajouter des didascalies. Des mots choisis dans une phrase passent à quelqu'un d'autre d'un geste. Chaque correction s'apprend.
- **Exporter l'enregistrement** : rangé sur le téléphone ou envoyé, sans les voix qui ont refusé (voir plus bas).
- **Des pièces à jouer** : la même scène inventée, dans douze décors sonores. L'appli connaît le texte, donc elle se donne une note.
- **Partager** : pour Le Souffleur, en page `.html` lisible partout, en PDF, en Word, en texte ou en son. Une pièce reçue rejoint l'étagère de l'autre.

## Règles à garder

1. **Rien ne sort de l'appareil.** Pas de serveur, pas de compte, pas de statistiques. Trois barrières : la règle de la page (`Content-Security-Policy` dans `index.html`), celle que `sw.js` pose sur chaque atelier (`connect-src 'self'`), et `ateliers/verrou.js`, à importer en premier dans tout atelier qui touche à un son ou à un texte. Seul `ateliers/installateur.js` va sur internet, chercher les modèles chez Hugging Face, et il ne reçoit jamais rien des gens. « Réglages, Rien ne sort d'ici » refait l'essai en direct.
2. **Rien n'est rangé en clair.** Tout ce qui vient des gens passe par `coffre.garder()` (`app/coffre.js`). Ne jamais écrire un titre, un nom ou un texte dans `localStorage`.
3. **Aucun code tiers chargé à distance.** Les moteurs sont dans `moteur/`. Chaque modèle est figé à une version et vérifié par empreinte (`ateliers/catalogue.js`).
4. **Les mots gardés par une personne** (`sec: 1`) ne doivent apparaître ni dans une sauvegarde, ni dans l'annulation, ni à l'écran pendant l'écriture d'une soirée, ni dans la page partagée. Sa voix est remplacée par du silence dans l'enregistrement et rangée à part (`l/<pièce>/<personne>/…`), chiffrée avec sa clé.
5. **Aucun code pour ouvrir l'appli.** La clé du coffre est une `CryptoKey` non exportable rangée dans IndexedDB (`clef`). Un coffre d'avant (`serrure`) demande son code une dernière fois.
6. **Ce que l'appli apprend reste dans l'appareil** (`carnet`, dans le coffre) et s'oublie d'un geste. L'empreinte d'une voix n'est gardée qu'avec l'accord de la personne.
7. **Seulement des voix et des visages inventés** dans l'exemple et dans les tests.

**Limite connue.** Toutes les applis du site partagent la même adresse, donc le même espace de rangement du navigateur : une faille dans une autre appli pourrait atteindre le coffre du Souffleur. Une adresse à part (une autre organisation GitHub, ou un nom de domaine) réglerait ça.

## Les fichiers

| Où | Quoi |
| --- | --- |
| `app/coffre.js` | Chiffrement, clé de l'appareil, questions secrètes |
| `app/piece.js` | Format d'une pièce, annulation, typographie |
| `app/livre.js` | Mise en pages, pages qui tournent |
| `app/son.js`, `app/micro.js` | Son rangé par morceaux de 10 s, micro réglé pour les voix lointaines |
| `app/decoupe.js` | Longs fichiers MP3, M4A et WAV ouverts par tranches de 90 s, pour ne pas saturer un téléphone |
| `app/arrivages.js` | Import : copie chiffrée du fichier, tranches, reprise |
| `app/oreille.js` | Dialogue avec l'atelier d'écriture, passage du texte à la pièce |
| `app/ecrire.js` | File d'attente, arrière-plan (`Fond`), avancée et ruban du son |
| `app/partage.js`, `app/formats.js` | Page partagée, son en Opus, PDF, Word, pièces reçues, fichiers `.souffleur` |
| `recevoir.html` | Reçoit une pièce ouverte ailleurs et la passe à l'appli, de fenêtre à fenêtre |
| `app/voix.js` | Lecture à voix haute, vitesse et silences |
| `app/timbres.js`, `ateliers/timbre.js` | Portrait des voix : notes, harmoniques, choix du comédien |
| `app/carnet.js` | Ce qu'on apprend des corrections, voix connues |
| `app/troupe.js` | La même personne d'une pièce à l'autre, même sous un autre nom : qui joue quel rôle |
| `ateliers/diction.js` | Les mots que les comédiens lisent de travers, récrits pour eux |
| `app/morceaux.js` | Réglages, « Place et options » : l'essentiel (`oreille`), puis ce qui est au choix, avec le vrai poids |
| `app/jeux.js` | Les pièces à jouer : décors, texte qui défile, note |
| `app/etanche.js`, `ateliers/verrou.js` | L'essai « Rien ne sort d'ici », le verrou des ateliers |
| `app/volets.js` | Menus, « Qui est qui », corrections, traduction |
| `app/visages.js` | Portraits : dessin, hasard, caméra |
| `app/accueil.js`, `app/soiree.js` | Étagère et import ; impro, soirée, « Mes tirades » |
| `ateliers/ecoute-atelier.js` | L'atelier qui écrit (`ecriture.js`, `ecoute.js`) |
| `ateliers/ouie-atelier.js` | L'atelier de l'ouïe (`ouie.js`) : qui parle, bruits, empreintes. Il travaille en avance |
| `ateliers/` | Et aussi : voix, portraits, traduction |

## Comment elle écoute

1. Première écoute de tout l'enregistrement pour **faire connaissance avec les voix** (Nemotron 3 Diarization, mémoire des voix par ordre d'arrivée).
2. Seconde écoute, sur le son éclairci, en connaissant déjà tout le monde. C'est elle qui sépare les voix proches.
3. Chaque prise de parole est écrite seule (Cohere Transcribe 2 Nano) et comparée à une longue écoute qui donne le contexte. Si elles diffèrent, troisième écoute sur le son éclairci ; si le doute reste, la phrase est signalée.
4. **La langue** : la première choisie est attendue, les autres sont possibles, et plus la phrase est courte, plus on s'en tient à la langue attendue de cette personne. Le modèle ne peut écrire qu'en lettres latines.
5. **Les mots connus** (`carnet`) : quand un mot entendu sonne comme un nom connu, le modèle réécoute et le nom ne gagne que si le son peut le dire (`Ecriture.retoucher`).
6. **La mise au propre** (`ateliers/relecture.js`), une fois tout écrit : une phrase entendue chez deux personnes reste à celle dont la voix domine à cet instant ; un mot dit pendant que cette voix se tait passe à l'autre ; un mot deviné sans y croire, que les autres écoutes n'ont pas entendu, devient `[~]`.
7. Un modèle de bruits (CED-tiny) note chaque seconde : on parle, on chante, il y a de la musique. Une voix couverte par la musique ne compte pas comme une personne : ses mots vont dans « La musique », mise de côté mais jamais effacée. Les rires et les débuts de musique deviennent des didascalies.
8. Une empreinte (CAM++) vérifie à qui est chaque prise de parole. Elle réunit une personne entendue comme deux voix, et sépare deux personnes confondues. Elle sert aussi à corriger le nombre de personnes et à reconnaître les inscrits d'une soirée.

**Mesures (25 décembre 2026).**

- Seize dialogues français transcrits à la main (Simsamu, licence MIT ; 55 minutes, appels d'urgence joués, l'une des deux voix sort d'un haut-parleur). Avant et après la mise au propre, le choix de la langue et le nouveau choix entre les écoutes :

  | | avant | après |
  | --- | --- | --- |
  | Écart avec la transcription humaine | 21,5 % des mots | 18,5 % |
  | Mots donnés à la mauvaise personne | 2,4 % | 1,2 % |
  | … parmi les trois premiers mots d'une réplique | 3,8 % | 2,5 % |
  | Répliques dans une langue jamais parlée | 14 sur 770 (dix dialogues) | 2 sur 1 225 |

  Une partie de l'écart vient des hésitations et des mots coupés, que chacun transcrit à sa façon. Les mots remplacés par `[~]` étaient faux trois fois sur quatre.
- Noms connus : en donnant les noms propres de ces dialogues, douze phrases de plus les écrivent juste (« Avicenne », « Detoury », « Kardegic »), une avec un nom qui n'a pas été dit.
- Essayé et laissé de côté : une seconde longue écoute avec un vote mot à mot (18,4 % au lieu de 18,9 % avant `[~]`, pour un quart de temps en plus), des empreintes glissantes pour recouper les prises de parole (aucun gain sur 17 extraits publics).

- Fausse conversation de 7 voix de synthèse (bruit, voix lointaines, étouffées, saturées, simultanées, français et espagnol) : 186 mots retrouvés sur 204, 7 voix sur 7.
- Nombre de personnes, sur 14 extraits publics dont on connaît la réponse (VoxConverse, AMI, Simsamu ; 2 à 8 personnes, la moitié avec de la musique aussi forte que les voix) : juste 12 fois, une personne oubliée 2 fois. Prises de parole données à la mauvaise personne : 2 % du temps au plus. Le modèle a pu croiser certains de ces extraits pendant son entraînement : le chiffre est sans doute flatteur.
- Deux vrais enregistrements privés (36 et 52 minutes), utilisés seulement pour les réglages et jamais mis dans le dépôt. Phrases à vérifier : un tiers dans une conversation, près de la moitié quand la musique couvre tout. Les 52 minutes ont été écrites en 76 minutes dans Chrome, sur un petit processeur à deux cœurs sans carte graphique, avec 1,4 Go de mémoire au plus fort.

**Vitesse.** Quatre choses, sans toucher à ce qui est écouté :

- **Poids en 8 bits.** Dans un navigateur, des poids 4 bits sont relus à chaque calcul. L'appareil les convertit une fois (`ateliers/entiers.js`, plans dans `oreille/*8.json`), puis oublie les originaux. Précision inchangée : sur 105 extraits difficiles, 9,0 % des mots diffèrent de la version complète, contre 8,7 % en 4 bits (soit un ou deux mots) ; sur « qui parle », 8,8 % d'erreur contre 9,0 %.
- **Un moteur plus rapide.** `moteur/ort-wasm-relaxedsimd-threaded.*` est ONNX Runtime 1.31.1 compilé avec l'instruction « relaxed SIMD » (recette plus bas). Avant la première écriture, `Copiste.accorder()` essaie ce moteur, puis le moteur ordinaire ou la carte graphique : celui qui écrit exactement le bon texte et va le plus vite est retenu (`accord.json`).
- **Deux ateliers en même temps** : l'ouïe prend de l'avance pendant que l'autre lit.
- **Des brouillons vérifiés.** Quand un passage a déjà été lu, on propose ce texte au modèle par paquets, et on ne garde que ce qu'il aurait écrit lui-même.

Mesures dans Chrome, deux cœurs, sans carte graphique : dix minutes d'entretien écrites en 5 minutes au lieu de 12 ; scène d'exemple (68 s, 7 voix) en 40 s au lieu de 116 ; 186 mots retrouvés sur 204, comme avant. Mémoire au plus fort : 1,5 Go. `sw.js` ajoute les en-têtes qui permettent d'utiliser tous les cœurs.

**Voix de comédiens.** Supertonic parle deux fois trop vite et laisse une demi-seconde de vide avant et après chaque phrase : `voix-atelier.js` ralentit, rogne le vide et met toutes les voix au même niveau. Ses deux gros modèles passent en 8 bits : une phrase de 2,8 s se fabrique en 1,8 s au lieu de 4,9 (un seul cœur), et 115 Mo restent au lieu de 358. Textes relus par l'oreille : aussi compréhensibles qu'avant.

**Arrière-plan.** Une page web s'arrête quand on la ferme vraiment. Tant que l'appli reste ouverte derrière les autres, ou écran éteint, une boucle inaudible (30 Hz, −50 dB) et une notification la tiennent éveillée. L'avancée est rangée toutes les 27 secondes d'enregistrement ; à la réouverture, l'écriture reprend seule.

## Ce que la version 6 ajoute

**Repérer les erreurs (`douter`, dans `relecture.js`).** Chaque mot reçoit une probabilité d'être faux : hésitation du modèle, désaccord entre les écoutes, voisins fragiles, mot absent du lexique. Les poids sont appris sur les seize dialogues Simsamu (validation croisée, une moitié contre l'autre). Avant : 18 % des répliques signalées, 29 % des erreurs dedans. Maintenant, selon l'exigence choisie : 31 % des répliques et 52 % des erreurs, 44 % et 66 %, 59 % et 78 %.

**Corriger partout (`app/partout.js`).** Un nom, ou un mot qui n'existe pas, est corrigé d'office dans le reste de la pièce, variantes comprises. Des mots ordinaires ont pu être bien entendus ailleurs : l'enregistrement est réécouté (`trancher`) avant de changer quoi que ce soit. Sur les dialogues d'essai : 1 correction d'office à tort pour 220 fautes, et la réécoute sépare bien les bons endroits des mauvais (marge de 5 : 10 bons, 0 mauvais).

**Les lieux (`oreille/lieux.txt`).** Un nom de lieu écrit comme on l'entend (« porte choisie ») est comparé à la liste par le son, puis vérifié sur l'enregistrement. Phrases de synthèse bruitées : 14 lieux justes sur 60 sans la liste, 37 avec ; aucun changement sur les seize dialogues ordinaires.

**Dire comme la vraie phrase (`ateliers/allure.js`).** Au choix depuis la version 13 (« Calquée sur la vraie »). La phrase du comédien est alignée sur la vraie (timbre, force), puis elle en prend le rythme, les silences, la mélodie et la force (PSOLA), entre 8,5 et 17,5 lettres par seconde. Sur 24 phrases : la mélodie suit la vraie (corrélation 0,02 → 0,59), et la phrase reste aussi compréhensible (6,0 % et 6,6 % d'écart à la relecture). Une phrase sans silence à la fin a été coupée : elle est refaite, plus longue.

**La troupe (`oreille/troupe.json`).** Dix comédiens et leurs mélanges, avec hauteur, éclat et empreinte. Chaque personne reçoit d'office la voix la plus proche ; ce qui est réglé à la main (`main`) ne bouge plus.

**Réécouter (`app/reecrire.js`).** `MOTEUR` est à augmenter quand l'écriture progresse vraiment : les pièces d'avant proposent alors d'être réécoutées. `fondre` garde tout ce que quelqu'un a touché (`ed`, `fixe`, `vu`, `t`, `j`, `z`). La version d'avant reste dans `a/<pièce>`.

**Le micro (`app/veilleur.js`).** Aucun seuil fixe : une voix, c'est ce qui dépasse nettement le bruit de la pièce. Essayé avec des voix de synthèse jusqu'à 40 décibels plus faibles.

**L'écoute approfondie, sur ordinateur (`grande`, dans `ecoute-atelier.js`).** Le premier passage reste au petit modèle ; il rend ensuite sa mémoire, et Cohere Transcribe 2.0 (2 milliards de paramètres, licence Apache 2.0) fait le second. Sur les seize dialogues : 18,47 % → 16,35 % de mots différents (faux 642 → 552, oubliés 832 → 756, en trop 353 → 309). 1,7 Go à télécharger, 2,2 Go rangés, et Chrome monte à 4,6 Go de mémoire en tout : `grandOrdi()` ne la propose donc pas sur un téléphone. L'encodeur est coupé en deux moitiés, chargées l'une après l'autre. Avec lui, le repérage signale 22 % des répliques et 43 % des erreurs restantes au premier niveau, 43 % et 68 % au dernier. Parakeet Ultra fait moins bien que le petit modèle sur ces dialogues.

**D'un appareil à l'autre (`emporter`).** Le fichier `.souffleur` contient la pièce, les corrections, les empreintes et tout l'enregistrement.

**Les ateliers disent bonjour (`ouvrirAtelier`).** Juste après une mise à jour, Chrome peut ne jamais livrer le code d'un atelier, sans erreur. Sans réponse au bout de dix secondes, un autre est ouvert.

## Ce que la version 7 ajoute (27 décembre 2026)

**La voûte des vraies voix (`app/voute.js`).** Le coffre a sa clé dans l'appli : une fausse appli, mise à la place de la vraie par un pirate, aurait donc la clé. Les vrais enregistrements ont une seconde serrure, que l'appli n'a pas : une clé d'accès de l'appareil (WebAuthn, extension « prf »), qui ne rend un secret qu'après l'empreinte, le visage ou le code de l'écran. Chaque pièce a sa propre serrure ; en ouvrir une n'ouvre pas les autres. Sont fermés : le son (`s/`), les empreintes des voix (`v/`, `w/`, `m/`) et les voix gardées pour soi (`l/`).
Ce que ça ne fait pas : pendant l'écriture, le son est lisible par l'appli ; et si un pirate était dans l'appli au moment où quelqu'un ouvre une pièce, il pourrait entendre celle-là. Aucune page web ne peut promettre mieux tant que son code vient d'un site (voir WAICT, encore à l'état de projet). Seul l'effacement est sans reste. La clé d'accès est liée à l'adresse : avant un déménagement, il faut « Emporter » les pièces.

**Le ton (`Ton`, `ateliers/ton.js`).** Pour lire avec la bonne intonation quand les voix sont fermées ou effacées, on retient d'avance la mélodie, la force et les sons de la langue, débarrassés du timbre de la personne.

**Reconnaître quelqu'un (`ateliers/versions.js`, `reconnaitre`).** Chaque inscription est entendue de dix-sept façons (de loin, étouffée, dans le bruit, plus grave, plus aiguë), et comparée à vingt-quatre voix de synthèse témoins (`oreille/temoins.bin`). Mesuré sur seize dialogues à deux, abîmés exprès (voix jouées, distance, objet devant le micro, bruit) : paroles non reconnues 48 % → 9 %, voix à qui il faut demander un nom 3,7 → 0,6 par soirée, bonne personne proposée 97 fois sur 100. Sur les mêmes dialogues non abîmés : rien ne change (94 %).

**Combien de personnes (`verifier`, `ajuster`).** Sur ces dialogues abîmés, l'appli seule trouve en moyenne trois personnes de trop, avant comme après : c'est donc demandé avant d'écrire, et modifiable ensuite. Quand le nombre est donné, les répliques données à la mauvaise personne passent de 39 % à 17 %. Quand trois répliques par personne ont été rendues à la main, la réanalyse descend à 9 %.

**Trier les voix (`app/tri.js`).** Chaque réplique garde sa voix d'origine (`l.s`) : réunir, séparer ou changer d'avis n'efface rien. **En soirée**, une voix douteuse se fait entendre avant qu'on réponde, et rien ne s'efface sans l'avoir choisi ; si on ferme, la question attend.

**Réanalyser.** Pour toutes les pièces, soirées comprises. Les répliques rendues à la main servent de modèles, et il faut une bonne raison pour changer ce que la pièce disait déjà.

## Ce que la version 10 ajoute (28 décembre 2026)

**Une réanalyse qui se voit et qui tient.** Elle passe par le même chemin qu'une première écriture (`Plumes.confier`) : avant, elle oubliait de lancer la boucle inaudible (`Fond`), et le téléphone l'endormait dès qu'on quittait l'appli. Une pastille (`#suivre`) montre où elle en est depuis la pièce. « Je vérifie qui parle » avance aussi (les 7 derniers pour cent, `ECRIT`). Si l'appareil ferme l'appli deux fois de suite à cette étape, elle reprend avec une vérification plus légère (`f.sobre`) au lieu de tourner en rond. Sur un téléphone, les comédiens rendent leur mémoire pendant l'écriture (`NAT.reposer`). Si une autre appli a pris le son, elle le dit au retour (`Fond.revenir`).

**Une télé, une autre table (`ateliers/conversations.js`).** Le volume ne dit pas qui joue : un acteur peut être loin et la télé forte. Les tours de parole, si. Les gens d'une même conversation se laissent parler ; une télé n'attend personne. On compte donc, pour chaque paire de voix, le temps où elles se couvrent, contre celui que donnerait le hasard (les mêmes voix décalées de 7 à 58 secondes). Autour de 0,3 dans une conversation, autour de 1,1 entre inconnus ; on réunit sous 0,65. Quand quelqu'un a dit qu'il y avait une télé ou des gens autour (`f.tele`, `f.autres`), `Ecriture.isoler` garde la conversation qu'on entend le mieux et range l'autre dans « Autour, sans jouer » (`FOND`), jamais effacée : « Remettre », ou « C'était nous » pour échanger. Si les autres participaient à la conversation, ce sont ceux qui ont le moins parlé qui passent en fond. Si personne n'a rien dit, l'appli signale seulement (`P.apart`). En soirée et en impro, une voix inconnue qui appartient à une autre conversation que les inscrits n'est plus demandée.

**La musique (`Ecriture.rendre`).** Une chanson en fond faisait partir de vraies paroles dans « La musique ». Une voix qui parle surtout sans musique est celle d'un acteur : ses mots lui reviennent, marqués « à vérifier ».

**Des boutons qui répondent (`Ecoute`, `app/voix.js`).** Tout ce qui fait entendre quelque chose a trois états : au repos, « elle arrive », en train de parler. Un second appui arrête. À l'ouverture d'une fiche, la voix et celles des autres comédiens se préparent d'avance (`preparerEssais`), sur une phrase courte. La taille du texte se voit avant que le livre ne se remette en page.

## Ce que les versions 11 à 13 ajoutent (28 décembre 2026)

**Un seul geste pour enregistrer (`app/micro.js`).** `preparer` ouvre le micro et enregistre aussitôt. `garder` vérifie toutes les deux secondes que du son arrive vraiment, et rappelle une pause oubliée. Une soirée ouverte sans rien y ajouter est effacée en sortant (`Soiree.quitter`, `Bibli.retirer`).

**Deux voix à la fois (`ateliers/isoler.js`, `Ecriture.seulement`).** Quand quelqu'un d'autre parle pendant plus de 15 % d'une prise, VoxLock garde la voix qu'on lui montre (trois secondes où elle est seule, trouvées dans l'enregistrement) et enlève l'autre, seulement sur les instants mêlés. Cette écoute remplace la version éclaircie : le nombre d'écoutes ne change pas. Poids en 8 bits (28 Mo, `docs/souffleur/isoler.py`), téléchargés la première fois que deux voix se mêlent. Mesures dans `souffleur/VEILLE.md`.

**La petite fenêtre (`app/fenetre.js`).** Un téléphone ne laisse qu'une appli jouer du son : la musique d'une autre appli coupe la boucle inaudible, et l'écriture risque de s'endormir. Deux parades : la même boucle passe par un chemin qui ne réclame pas le son (`Fond.discret`), et une vidéo muette flottante, dessinée par l'appli, montre l'avancée. Vérifié dans Chrome sur ordinateur ; pas encore sur un vrai téléphone.

**Prendre de l'avance (`app/devance.js`).** Pendant l'enregistrement, si l'appareil est branché, a au moins 8 Go de mémoire (4 sur ordinateur) et a déjà écrit une pièce, le premier passage se fait au fur et à mesure. Le texte final est le même, réplique pour réplique (50 sur 50 à l'essai) ; aucun son ne manque à l'enregistrement. L'appli s'arrête d'elle-même si le micro prend du retard, et ne recommence jamais sur un appareil où elle est tombée.

**Les questions les plus utiles d'abord (`app/utiles.js`).** Une réplique vaut les erreurs qu'on y attend (`l.dt`) et celles que sa réponse règle ailleurs. Cinq réponses corrigent 15 % des erreurs au lieu de 9 % dans l'ordre de la pièce, dix réponses 24 % au lieu de 17 %. Un mot vérifié à un endroit est juste ailleurs 84 fois sur 100, contre 38 pour un mot vu une seule fois : les autres passages ne sont plus montrés. `recouper` fait la même chose tout seul avec les mots qui reviennent : 20 % de mots soulignés en moins, et 52 % d'entre eux vraiment faux au lieu de 45 %.

**Des comédiens qui parlent avec leur vraie voix (`naturelle` dans `ateliers/voix-atelier.js`, `rythme` dans `app/voix.js`).** Plus aucune déformation du son : vitesse, silences et force seulement. Note de naturel de 1,7 à 3,4 sur 5, et une voix plus ressemblante. Mesures dans `souffleur/VOIX.md`. `Timbres.adoucir` remet à plat la hauteur forcée des anciennes pièces.

**Où passe le temps.** Mesuré dans Chrome sur deux cœurs, pour 231 secondes d'enregistrement : lire les sons 66 s, écrire les mots 60 s, savoir qui parle 71 s (en même temps), vérifier qui est qui à la fin 87 s, à peu près constant même pour un long enregistrement. Essayé sans gain net : ne pas réécouter une prise quand la première lecture est sûre (12 % d'écoutes en moins, mais 18,66 % d'erreurs au lieu de 18,47), se passer plus souvent de la version éclaircie (6 % d'écoutes en moins, 18,76 %). Le code lui-même ne contient aucune fonction inutilisée et ne pèse rien à côté des modèles.

## Ce que la version 8 ajoute (27 décembre 2026)

**Chacun décide pour sa vraie voix (`app/soiree.js`, `app/piece.js`).** À l'inscription, en impro comme en soirée : « Moi seul·e » (la vraie voix est dans un livret chiffré avec la question secrète, les mots restent dans la pièce : `P.livrets[k].voix`), « Les autres, pour corriger » (`P.qui[k].vv` : audible dans le panneau d'une phrase, jamais dans un partage ni dans « Vraies voix »), ou « Les autres, et dans la pièce ». « Cacher aussi mes mots » garde l'ancien comportement. Avec sa réponse, chacun rouvre sa voix, corrige ses répliques, ou l'efface.

**La carte de voix (`app/carnet.js`).** Sans compte ni serveur : jusqu'à 72 empreintes de 512 nombres, aucun son. Elle s'enrichit à chaque pièce (`nourrir`) avec les façons de parler encore inconnues, à condition qu'elles ressemblent déjà assez à la personne : une erreur d'attribution ne la salit donc pas. Elle sert à s'inscrire sans refaire les phrases, et voyage dans un fichier `.voix` (« SOUFFLEURV », AES-GCM, clé tirée d'une phrase de huit lettres au moins).

**Mieux connaître chacun.** Inscription : quatre phrases, puis petite voix, grosse voix, chuchotement et petit air, tous facultatifs. Après l'écriture, `Tri.redire` choisit les phrases où l'appli a hésité, les fait réécouter puis redire de la même façon, et propose de réanalyser. Voir `docs/souffleur/VOIX.md`.

**Qui d'autre est là ?** `f.autres === 0` (« personne d'autre ») : toute voix est à quelqu'un d'inscrit. Sinon, une voix inconnue est demandée ou écartée. Deux inscrits qui se ressemblent sont repérés (`semblables`) et leurs répliques trop serrées sont marquées à vérifier.

**L'oreille fine (`ateliers/fine.js`).** ReDimNet2+ donne une empreinte bien plus sûre que CAM++, mais lente. À la fin de l'écriture, elle n'écoute que les trois meilleurs moments de chaque voix (`Ecriture.demeler`) et dit lesquelles sont la même personne. Sur seize dialogues à deux abîmés exprès : paroles à la mauvaise personne 17,4 % → 9,9 % quand le nombre est donné ; personnes en trop 42 → 13 quand il ne l'est pas ; rien de moins bon ailleurs, à une ou deux voix près (`docs/souffleur/VEILLE.md`). Ses poids (13 Mo, en 8 bits, fabriqués par `docs/souffleur/fine.py`) viennent de ce site, sont vérifiés, puis gardés sur l'appareil. Sans réseau la première fois, l'appli s'en passe.

**Les façons de dire (`app/facons.js`).** Environ 390 mots en 12 thèmes, pour l'indication de jeu.

Listes de mots : tirées de wordfreq (données sous licence CC BY-SA 4.0), sans accents, du plus courant au plus rare.

## Changer un modèle

`docs/souffleur/catalogue.py` télécharge les modèles, calcule tailles et empreintes, et fabrique `ateliers/catalogue.js`. `docs/souffleur/entiers.py` prépare les versions 8 bits, une ligne par modèle :

```
python3 docs/souffleur/entiers.py plume-e.onnx plume-e8.onnx plume-e8.json encoder_model_q4.onnx_data plume-e8.bin --points
python3 docs/souffleur/entiers.py plume-d.onnx plume-d8.onnx plume-d8.json decoder_model_merged_q4.onnx_data plume-d8.bin --tous
python3 docs/souffleur/entiers.py voix.onnx voix8.onnx voix8.json model_q4.onnx_data voix8.bin
python3 docs/souffleur/entiers.py tts-son.onnx tts-son8.onnx tts-son8.json tts-son.onnx tts-son8.bin --points --dedans
python3 docs/souffleur/entiers.py tts-voix.onnx tts-voix8.onnx tts-voix8.json tts-voix.onnx tts-voix8.bin --points --dedans
```

La grande oreille a son propre outil, qui prend le dessin de la version q4 et les poids de la version q4f16 :

```
python3 docs/souffleur/grande.py encoder_model_q4.onnx encoder_model_q4.onnx_data encoder_model_q4f16.onnx encoder_model_q4f16.onnx_data dossier
python3 docs/souffleur/entiers.py decoder_model_merged_q4.onnx grande-d8.onnx grande-d8.json grande-d.data grande-d8.bin --tous
```

Après tout changement, relancer les tests avec `--ecoute`.

## Refabriquer le moteur rapide

Sources d'ONNX Runtime 1.31.1 et Emscripten 4.0.23, avec la liste des opérations utiles (`docs/souffleur/operations.config`). Compter une bonne heure sur deux cœurs.

```
python3 tools/ci_build/build.py --build_dir build --config Release --skip_submodule_sync --build_wasm --enable_wasm_simd --enable_wasm_relaxed_simd --enable_wasm_threads --disable_ml_ops --disable_generation_ops --disable_types string float4 float8 optional sparsetensor --include_ops_by_config operations.config --enable_wasm_api_exception_catching --skip_tests --target onnxruntime_webassembly --cmake_generator Ninja
```

Un nouveau modèle peut demander une opération absente de la liste : le moteur ordinaire, lui, les a toutes.

## Tests

`python3 -m http.server 8123` à la racine, puis `python3 tests/souffleur.py`. Avec `--ecoute`, les modèles sont téléchargés (667 Mo) et l'exemple est vraiment transcrit.
Après une modification, augmenter le numéro de `CACHE` dans `souffleur/sw.js`.

## Installer et importer

- « Installer l'appli » disparaît une fois l'appli installée (`start_url` finit par `?appli`). Sans invitation du navigateur, un mode d'emploi s'affiche.
- Installée sur Android, l'appli apparaît dans le menu « Partager » (`share_target` du manifeste, reçu par `sw.js`).
- Le bouton « Importer » propose tous les fichiers : une liste de formats grise les enregistrements sur certains téléphones. Un import raté affiche toujours sa raison.

## Ce que chacun laisse sortir (29 décembre 2026)

`q.va`, choisi à l'inscription avec deux cases vides au départ, puis dit à voix haute dans la première phrase (`PRESENTATION[langue].a`) :

| `va` | Texte partagé | Son exporté |
| --- | --- | --- |
| `voix` | oui | oui |
| `mots` | oui | non |
| `rien` | non | non |

`motsDehors` et `voixDehors` (`app/piece.js`) servent partout où quelque chose part : page, PDF, Word, texte, son, impression, copie `.souffleur`. `bandeLibre` (`app/partage.js`) ne garde du son que les moments où parlent les personnes d'accord ; un moment partagé avec quelqu'un qui refuse, ou que personne n'a reconnu, est coupé. Quand on réunit deux voix, le choix le plus prudent l'emporte. On peut restreindre son choix à tout moment ; pour l'élargir, il faut le redire de sa voix.

Pièce importée : le texte part sans case, le son demande l'accord des gens. Pièce enregistrée ici sans inscription : une case, pour les deux.

## Lire sans trou ni sursaut (29 décembre 2026)

- Chaque réplique part à une heure fixée sur l'horloge du son : la fin de la précédente, plus le vrai silence de l'enregistrement (`apresElle`). Au-delà de 1,2 s, le blanc est raccourci. Si quelqu'un coupait la parole, il la coupe encore, de 0,35 s au plus.
- Les premières répliques se préparent dès la couverture. Avant le premier mot, l'appli attend d'avoir quelques secondes d'avance (`NAT.reserve`), davantage sur un appareil lent.
- Le comédien prend de 4 à 8 pas de calcul selon l'avance (`NAT.pas`). Naturel mesuré par UTMOS sur 24 phrases : 3 pas, 1,97 sur 5 ; 4 pas, 2,82 ; 5 pas, 3,21 ; 8 pas, 3,52.
- Si rien ne s'entend 0,2 s après l'appui, l'attente se voit (`Attente`, `app/voix.js`) : le tour de la lampe se remplit, une barre dit où on en est. Le réveil des comédiens est estimé d'après le dernier, mesuré sur cet appareil. Si une réplique tarde au milieu de la pièce, l'attente revient après 0,35 s.
- Le son monte en 1,4 s au départ. Les éclats de voix sont retenus des deux tiers, et le niveau général a baissé de 3 décibels.
- Mesuré dans Chrome sur 2 cœurs, 14 répliques : premier mot 0,3 s après l'appui si les comédiens sont réveillés, 7 à 9 s s'ils ne le sont pas ; écart avec le silence voulu : 0,00 s. À confirmer sur un téléphone.

## L'écoute rapide (29 décembre 2026)

« Rapide » saute la dernière vérification des voix et la séparation des voix mêlées. Les mots s'écrivent de la même façon. Sur 90 secondes d'un dialogue public, dans Chrome sur 2 cœurs : 61 s au lieu de 92, hors démarrage, et la bonne personne dans les deux cas. Un seul essai. La pièce peut être réanalysée ensuite en écoute normale.

## Les portraits (29 décembre 2026)

L'expression est mesurée sur les 478 points du visage (`expression`, `ateliers/visage.js`) et comparée à vingt portraits neutres : bouche qui monte ou qui tombe, ouverte, dents serrées, de travers ; sourcils ; yeux grands ouverts, plissés ou fermés. Les cheveux prennent la couleur de leurs parties éclairées, loin des bords, et le front passe dessous. Essayé sur 48 photos publiques, jamais mises en ligne ici. Pas de langue tirée.

## Le comédien tout seul, et la même personne partout (29 décembre 2026)

**Le comédien le plus proche vient tout seul.** `Timbres.avance` mesure chaque voix à la fin de l'écriture, tant que le son est ouvert, et `attribuer` donne les comédiens : même une pièce dont l'enregistrement se verrouille ensuite les a déjà. `Timbres.accorder` repasse quand la pièce s'ouvre, quand la voûte s'ouvre, et quand des répliques changent de personne (plus de 30 %, et plus de deux) ; il ne remplace une voix déjà adoptée que si l'autre est nettement plus proche. Ce qui est choisi à la main (`q.main`) ne bouge jamais. Avant, une pièce écrite en soirée ou en impro ne passait jamais par là, et il fallait toucher « Comme sa vraie voix ».

**Toute la troupe se feuillette**, de la voix la plus proche à la plus lointaine (« Voix suivante » dans la fiche d'un personnage).

**Une personne, plusieurs rôles (`app/troupe.js`).** Un personnage garde son nom et sa tête ; `q.carte` dit quelle personne du carnet le joue.
- Dans la fiche : « Qui joue ce rôle ? ». Les personnes connues sont rangées par ressemblance ; une nouvelle demande son accord (case à cocher).
- Dans « Qui est qui » : « Quelqu'un d'une autre pièce ? » compare les voix avec le carnet et avec les autres pièces. Rien n'est cherché sans ce geste, chaque lien est confirmé, et une pièce verrouillée n'est pas ouverte.
- Deux voix qui se ressemblent dans une même pièce : « Non », « Oui, réunir » ou « Oui, deux rôles ».
- La page d'une personne montre tous ses rôles. Se tromper se défait : la carte oublie ce que ce rôle lui avait appris (`Troupe.delier`).
- Rien de tout cela ne part avec une pièce partagée : ni la carte, ni le vrai prénom.
