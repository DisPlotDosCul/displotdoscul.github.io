# Le Souffleur : ce qui reste à faire

Liste tenue à jour pour reprendre le travail sans rien oublier, même dans un autre fil. Du plus important au moins important. Cocher en faisant.

## À faire
- [x] **Chacun décide pour sa vraie voix**, à l'inscription, après sa question secrète : personne d'autre ne l'entend (par défaut) ; ou les autres l'entendent pour corriger ; ou aussi pour écouter la pièce. Chacun peut toujours rouvrir la sienne avec sa réponse et corriger ses propres répliques. Le partage d'une pièce respecte ces choix.
- [x] **« Il y a d'autres gens autour ? »** avant d'enregistrer : non → toutes les voix sont aux inscrits ; oui → une voix douteuse est demandée, et les autres sont écartées, proches ou lointaines.
- [ ] **Un meilleur modèle d'empreinte de voix.** Essayer ReDimNet2+ (lab260, licence Apache 2.0, version ONNX publiée) à la place de CAM++ : annoncé bien plus solide au bruit, au téléphone et aux changements de vitesse. À garder seulement si `docs/souffleur/mesures` le confirme.
- [x] **Mieux connaître chaque voix à l'inscription** : en plus des quatre phrases, une petite voix, une grosse voix de théâtre, un chuchotement et un petit air fredonné. Chaque façon garde ses propres empreintes. Tout peut se passer.
- [x] **Après l'écriture : « Aide-moi à te reconnaître ».** L'appli repère ce qu'elle a mal su attribuer ou écrire et demande de redire ces phrases-là, de la même façon ; puis elle réanalyse.
- [x] **Les voix qui se ressemblent** (famille, amis) : le signaler à l'inscription, demander deux phrases de plus, et marquer « à vérifier » les répliques où l'écart est trop faible.
- [x] **La carte de voix**, sans compte ni serveur : dans le téléphone, fermée par son verrou, elle s'améliore à chaque pièce ; elle s'emporte dans un fichier verrouillé et s'utilise pour s'inscrire sans refaire les phrases. Aussi pour les proches, avec leur accord.
- [x] **Les façons de parler** : liste d'adjectifs pour qualifier une voix, tirée d'études fiables ; servir d'indications de jeu et de consignes d'inscription.
- [ ] **Bruits de fond** : mieux écarter la musique, la télé et les gens qui ne jouent pas.
- [ ] **Une adresse à part** (organisation « souffleur-appli »), sans automatisme et avec la branche principale protégée.
- [ ] **Veille mensuelle** des avancées en reconnaissance vocale : tâche programmée, une demande de fusion seulement si les mesures progressent.

## Règles
Celles de `docs/SOUFFLEUR.md`. En plus : aucune voix ni aucun texte d'utilisateur ne sert aux essais ; seulement des données publiques ou inventées. On n'annonce que ce qu'on a mesuré.
