# Veille : ce qui a été regardé, gardé ou écarté

Une fois par mois, une tâche programmée complète cette page. Elle n'ouvre une demande de fusion que si les mesures progressent.

## Décembre 2026

**Gardé**
- **ReDimNet2+** (Lab260, Apache 2.0), comme oreille fine : trois moments par voix suffisent. Voir le tableau plus bas.
- **Cohere Transcribe 2** (nano sur téléphone, 2B sur ordinateur) : toujours le meilleur modèle ouvert trouvé pour la transcription, y compris loin du micro.

**Écarté pour l'instant**
- **ReDimNet2+ sur toutes les prises de parole** : pas plus juste que sur trois moments par voix, et environ une à deux secondes de calcul par extrait dans le navigateur.
- **Chanter à la place de lire** pour s'inscrire : moins bon pour reconnaître la parole (voir VOIX.md). Un petit air reste proposé en plus.
- **Un compte en ligne** pour mieux reconnaître les voix : contraire à la règle de l'appli. Les cartes de voix font le même travail sur l'appareil.

**À regarder**
- Se servir de l'oreille fine en soirée et en impro, pour comparer aux inscriptions.
- Séparer deux personnes qui parlent en même temps, avec un seul micro.
- WAICT (intégrité des applis web) : encore à l'état de projet.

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
