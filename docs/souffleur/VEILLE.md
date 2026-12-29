# Veille : ce qui a été regardé, gardé ou écarté

Une fois par mois, une tâche programmée complète cette page. Elle n'ouvre une demande de fusion que si les mesures progressent.

## Décembre 2026

**Gardé**
- **ReDimNet2+** (Lab260, Apache 2.0), comme oreille fine : trois moments par voix suffisent. Voir le tableau plus bas.
- **Cohere Transcribe 2** (nano sur téléphone, 2B sur ordinateur) : toujours le meilleur modèle ouvert trouvé pour la transcription, y compris loin du micro.

- **VoxLock** (Arbaz Siddiqui, Apache 2.0) : garde une voix qu'on lui montre et enlève les autres. Voir « Deux voix à la fois ».

**Écarté pour l'instant**
- **TIGER** (séparation de deux voix, Apache 2.0) : 13 secondes de calcul pour 4 secondes de son sur un ordinateur à deux cœurs, et bien moins bon que VoxLock sur les bancs d'essai publiés.
- **Pocket TTS** (Kyutai, CC BY 4.0) pour des comédiens plus vrais : la partie qui imite une voix n'est ouverte qu'après avoir accepté des conditions, et la version française complète pèse plus de 300 Mo. À reprendre avec l'accord explicite de chaque personne imitée.
- **ReDimNet2+ sur toutes les prises de parole** : pas plus juste que sur trois moments par voix, et environ une à deux secondes de calcul par extrait dans le navigateur.
- **Chanter à la place de lire** pour s'inscrire : moins bon pour reconnaître la parole (voir VOIX.md). Un petit air reste proposé en plus.
- **Un compte en ligne** pour mieux reconnaître les voix : contraire à la règle de l'appli. Les cartes de voix font le même travail sur l'appareil.

**À regarder**
- Se servir de l'oreille fine en soirée et en impro, pour comparer aux inscriptions.
- WAICT (intégrité des applis web) : encore à l'état de projet.

## Deux voix à la fois

- 70 phrases publiques, chacune couverte par une autre voix (5 décibels plus faible, égale ou plus forte) : 61,5 % de mots faux sans séparation, 47,8 % avec. La même phrase sans l'autre voix : 21,2 %.
- 16 conversations publiques resserrées pour que les gens se coupent la parole (10 à 22 % du temps à deux) : 31,8 % de mots faux, oubliés ou donnés à la mauvaise personne, puis 29,8 %. Mots oubliés : 1 892, puis 1 604.
- Les mêmes 16 conversations sans se couper la parole : aucun changement (18,5 %).
- Calcul : environ une seconde par seconde de voix mêlées, dans Chrome sur un seul cœur.

## Mesures des bruits de fond

16 dialogues à deux, avec une émission de télé ou une chanson 6 ou 12 décibels sous les voix (`mesures/mele.py`). Réglé et mesuré sur ces mêmes mélanges fabriqués : à confirmer dans une vraie soirée.

| Nombre de joueurs donné | Avant | Après |
|---|---|---|
| Télé : nombre de personnes juste | 5 sur 16 | 16 sur 16 |
| Télé : paroles à la mauvaise personne | 28,5 % | 5,8 % |
| Télé : paroles de la télé dans la pièce | 2 011 s | 0 s |
| Télé : paroles des acteurs mises de côté | 0 s | 0 s |
| Chanson : paroles des acteurs rangées avec la musique | 152 s sur 1 893 | 15 s |
| Chanson : paroles à la mauvaise personne, parmi celles gardées | 12,3 % | 14,1 % |

« Après », pour la télé : quelqu'un a répondu « Télé, radio ». Si personne ne le dit, l'appli signale la conversation à part 16 fois sur 16. Sur 11 enregistrements sans télé où l'on répond « oui » à tort, 7 secondes d'acteurs sont mises de côté ; et l'appli signale une conversation à part une fois sur 11, à tort.

Refaire la mesure : `node docs/souffleur/mesures/qui.mjs <dossier> <modèles> connu autour`.

## Mesures de l'oreille fine

Part des paroles données à la mauvaise personne, et nombre de personnes. Mêmes enregistrements avant et après, tous publics ; « abîmés » : voix jouées, distance, objet devant le micro, bruit (`mesures/abime.py`).

| Enregistrements | Nombre donné, avant | après | Nombre inconnu, avant | après | Personnes en trop, avant | après |
|---|---|---|---|---|---|---|
| 16 dialogues abîmés | 17,4 % | 9,9 % | 36,5 % | 20,0 % | 42 | 13 |
| 16 dialogues nets | 5,8 % | 5,8 % | 5,9 % | 5,9 % | 1 | 1 |
| 54 extraits à plusieurs | 9,5 % | 9,5 % | 9,3 % | 10,0 % | 5 | 4 |
| 6 réunions, micro loin | 20,3 % | 20,3 % | 19,7 % | 19,7 % | 2 | 2 |

Les réglages ont été choisis sur ces mêmes enregistrements : à confirmer sur d'autres. Quand le nombre est inconnu, 8 personnes manquent au lieu de 6 dans les 54 extraits.

Refaire la mesure : `node docs/souffleur/mesures/qui.mjs <dossier> <modèles> [connu]`.

## Musique forte et voix mêlées (29 décembre 2026)

70 phrases publiques, 11 chansons passées dans une petite enceinte et une pièce simulées (`fabm.py`, essai local). Part des mots faux.

| Une seule personne, musique à | 6 dB sous la voix | aussi forte | 5 dB au-dessus |
|---|---|---|---|
| Son tel quel | 41,9 % | 52,5 % | 76,8 % |
| Voix isolée, repère net | 44,9 % | 66,6 % | 75,7 % |
| Voix isolée, repère pris sous la musique | 45,8 % | 72,5 % | 88,9 % |

| Deux personnes à la fois, musique à | 8 dB sous la voix | 3 dB sous la voix |
|---|---|---|
| Son tel quel | 63,5 % | 77,9 % |
| Voix isolée, repère net | 57,7 % | 77,4 % |
| Voix isolée, repère pris sous la musique | 61,4 % | 80,8 % |

Conclusions : isoler la voix ne sert à rien contre la musique seule, on ne le fait donc pas. Pour deux voix à la fois sous une musique moyenne, un repère net aide : en soirée, l'appli prend désormais la voix donnée à l'inscription (`Ecriture.nette`), si l'empreinte la reconnaît clairement. Contre une musique aussi forte que les voix, rien de ce qui a été essayé n'aide.

Répétition complète dans Chrome avec deux comédiens de synthèse : la scène calme obtient 94 % des mots et 100 % à la bonne personne. Ces voix sont plus nettes que de vraies personnes : ce n'est pas une mesure de précision.
