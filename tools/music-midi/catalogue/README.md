# Catalogue MIDI d’AGI-R

82 boucles et 79 signaux joués une fois. Les 154 fichiers originaux totalisent 353 097 octets, sans aucun échantillon audio. Ces sources sont hors du jeu. Le Lab les propose toutes : **Sons → un haut-parleur → Choisir une musique prête** ([docs/185](../../../docs/185-musiques-pretes.md)). Une entrée ajoutée à `catalogue.json`, avec son `ambiance`, y apparaît seule.

## Importer à la main

1. Dans le Lab : **Sons → Ajouter → Musique de fond (.mid)**.
2. Importe le fichier dans le bloc **Musique** du haut-parleur.
3. Choisis le style et le mode de lecture indiqués ci-dessous. Les signaux courts et les jingles de réaction se jouent une fois, sans boucle.
4. Pour la palette personnalisée, règle ensuite les instruments et volumes dans l’ordre indiqué dans [catalogue.json](catalogue.json). Le format MIDI ne stocke pas les timbres ZzFX ni l’écho du Lab. Changer de style après ces réglages remplace les instruments et leurs volumes.

Le catalogue JSON détaille aussi les familles, tempos, échos et arrangements. Pour l’intégration moteur, voir [le format de partition du jeu](../../../docs/136-musique-midi.md).

| Composition | Famille / style musical | BPM | Point de départ Lab | Lecture |
|---|---|---:|---|---|
| [Relais de garde](01-boucles/relais-de-garde.mid) | Atelier · exploration | 88 | Atelier | Boucle |
| [Sas éteint](01-boucles/sas-eteint.mid) | Salle sombre · énigme optique | 64 | Atelier | Boucle |
| [Rendement & Sourire](01-boucles/rendement-sourire.mid) | Accueil · radio Zindustries | 106 | Salon | Boucle |
| [Borne de service](01-boucles/borne-de-service.mid) | Arcade · énergie rétro | 128 | Console rétro | Boucle |
| [Chambre des miroirs](01-boucles/chambre-des-miroirs.mid) | Salle calme · découverte | 76 | Salon | Boucle |
| [Bienvenue au Complexe](02-zindustries/bienvenue-au-complexe.mid) | Accueil | 112 | Salon | Boucle |
| [Graisse et relais](02-zindustries/graisse-et-relais.mid) | Maintenance | 91 | Atelier | Boucle |
| [Entretien annuel](02-zindustries/entretien-annuel.mid) | RH | 138 | Salon | Boucle |
| [Cadence nominale](02-zindustries/cadence-nominale.mid) | Production | 122 | Console rétro | Boucle |
| [Étage réservé](02-zindustries/etage-reserve.mid) | Direction | 66 | Salon | Boucle |
| [Protocole 04](02-zindustries/protocole-04.mid) | Tests | 97 | Atelier | Boucle |
| [Conforme !](02-zindustries/conforme.mid) | Réussite · une fois | 150 | Salon | Une fois |
| [Bal du personnel](02-zindustries/bal-du-personnel.mid) | Fête | 114 | Salon | Boucle |
| [Mise au rebut](02-zindustries/mise-au-rebut.mid) | Désespoir | 57 | Atelier | Boucle |
| [Tapis roulant](03-palette/tapis-roulant.mid) | Électro industrielle | 132 | Console rétro + réglages | Boucle |
| [Bulle de décompression](03-palette/bulle-de-decompression.mid) | Ambient | 54 | Atelier + réglages | Boucle |
| [Pointage 5/4](03-palette/pointage-56.mid) | Jazz d’atelier | 118 | Salon + réglages | Boucle |
| [Démarrage à froid](03-palette/demarrage-a-froid.mid) | Synthwave | 98 | Console rétro + réglages | Boucle |
| [Vide entre deux sas](03-palette/vide-entre-deux-sas.mid) | Minimalisme · 7/8 | 104 | Atelier + réglages | Boucle |
| [Congés refusés](03-palette/conges-refuses.mid) | Dub | 72 | Console rétro + réglages | Boucle |
| [Protocoles de chute](03-palette/protocoles-de-chute.mid) | Breakbeat | 164 | Console rétro + réglages | Boucle |
| [Le cube et le sceau](03-palette/le-cube-et-le-sceau.mid) | Canon mécanique | 88 | Salon + réglages | Boucle |
| [Badge en poche](03-palette/badge-en-poche.mid) | Funk syncopé | 107 | Salon + réglages | Boucle |
| [La dernière lampe](03-palette/la-derniere-lampe.mid) | Complainte au piano | 63 | Salon + réglages | Boucle |
| [Évasion en mode démo](03-palette/evasion-en-mode-demo.mid) | Chiptune frénétique | 148 | Console rétro + réglages | Boucle |
| [Clôture des comptes](03-palette/cloture-des-comptes.mid) | Marche funèbre | 69 | Salon + réglages | Boucle |
| [Pause obligatoire](04-trois-styles/pause-obligatoire.mid) | Ska d’entreprise | 144 | Console rétro + réglages | Boucle |
| [Salle blanche](04-trois-styles/salle-blanche.mid) | Minimalisme à cycles décalés | 86 | Atelier + réglages | Boucle |
| [Badge visiteur](04-trois-styles/badge-visiteur.mid) | Polar 70s | 98 | Salon + réglages | Boucle |
| [Grève des machines](05-contrastes/greve-des-machines.mid) | Batucada · percussions seules | 127 | Atelier + réglages | Boucle |
| [Boîte à souvenirs](05-contrastes/boite-a-souvenirs.mid) | Boîte à musique · solo | 57 | Atelier + réglages | Boucle |
| [Contrôle à deux](05-contrastes/controle-a-deux.mid) | Tango mécanique | 102 | Salon + réglages | Boucle |
| [Volant déréglé](05-contrastes/volant-deregule.mid) | Techno de hangar | 150 | Console rétro + réglages | Boucle |
| [Dérivation à l’est](05-contrastes/derivation-a-lest.mid) | Gigue · 6/8 | 104 | Salon + réglages | Boucle |
| [Cantique du cube](05-contrastes/cantique-du-cube.mid) | Choral d’orgue · a cappella instrumental | 54 | Console rétro + réglages | Boucle |
| [Prime au rendement](05-contrastes/prime-au-rendement.mid) | Disco de comité | 117 | Salon + réglages | Boucle |
| [Le bâtiment respire](05-contrastes/le-batiment-respire.mid) | Étrangeté · sans pulsation | 59 | Atelier + réglages | Boucle |
| [Les Grandes Portes](06-concert/les-grandes-portes.mid) | Ouverture de concert · ré mineur | 80 | Salon + réglages | Boucle |
| [Inauguration Z](07-fetes/inauguration-z.mid) | Fanfare de concert · ré majeur | 124 | Salon + réglages | Boucle |
| [Le Bal des automates](07-fetes/bal-des-automates.mid) | Danse classique · sol majeur | 174 | Salon + réglages | Boucle |
| [La Parade de l’excellence](07-fetes/parade-de-lexcellence.mid) | Marche festive · do majeur | 136 | Salon + réglages | Boucle |
| [La Valse des machines](07-fetes/valse-machines.mid) | Valse de salon · do majeur · 3/4 | 156 | Salon + réglages | Boucle |
| [La Polka industrielle](07-fetes/polka-industrielle.mid) | Polka mécanique · ré majeur · 2/4 | 138 | Salon + réglages | Boucle |
| [Le Carrousel Z](07-fetes/carrousel-z.mid) | Manège ancien · fa majeur · 6/8 | 153 | Salon + réglages | Boucle |
| [La Gigue des robots](07-fetes/gigue-des-robots.mid) | Danse de concert · ré majeur · 6/8 | 189 | Salon + réglages | Boucle |
| [Le Bal des directeurs](07-fetes/bal-des-directeurs.mid) | Gavotte de cour · sol majeur · 4/4 | 120 | Salon + réglages | Boucle |
| [Le Bal des automates — Cadence](07-fetes/bal-des-automates-cadence.mid) | 6/8 · groove industriel et festif | 174 | Salon + réglages | Boucle |
| [Cadence · Électrique](07-fetes/cadence-electrique.mid) | 6/8 · dance industrielle rétro | 192 | Salon + réglages | Boucle |
| [Pointage en swing](08-grooves/pointage-en-swing.mid) | Électro-swing | 132 | Salon + réglages | Boucle |
| [Pause ska](08-grooves/pause-ska.mid) | Ska industriel | 152 | Salon + réglages | Boucle |
| [Le Boogie des relais](08-grooves/boogie-des-relais.mid) | Boogie-woogie | 120 | Salon + réglages | Boucle |
| [Samba des congés](08-grooves/samba-des-conges.mid) | Samba légère | 136 | Salon + réglages | Boucle |
| [Hall des visiteurs](09-accueil-exposition/hall-des-visiteurs.mid) | Accueil · jazz lounge feutré | 94 | Salon + réglages | Boucle |
| [La Galerie neuronale](09-accueil-exposition/galerie-neuronale.mid) | Exposition · ambiance technologique | 90 | Salon + réglages | Boucle |

**Le Bal des automates — Cadence** : arrangement dense en 6/8, même mélodie, basse syncopée, contre-accords d’orgue et batterie renforcée. Les quatre pistes restent compatibles avec le moteur, mais le profil Éco (8 voix) peut omettre des notes en cas de polyphonie ; comparer les deux profils à l’écoute. Les morceaux restent hors du bundle du jeu.


## Évolutives, par couches (lot MUSIQUE-5)

Sept morceaux de l'auteur, branche `MidiCompoCouche` : quatre pistes écrites pour tenir seules ou ensemble, à faire entrer une par une avec le joueur ([docs/243](../../../docs/243-musique-qui-evolue.md)). Leurs timbres d'origine n'existent pas tous dans le moteur : les instruments du catalogue sont les plus proches.


## Jingles MIDI de réaction (lot 1)

36 mini-compositions validées par l’auteur : instrumentation ZzFX existante, 2–4 pistes, lecture unique. Les [scores compacts](10-jingles-reactions/scores-agir.json) préservent les timbres, gains et durées exactes. Voir [consignes d’intégration](10-jingles-reactions/README.md). Le déclenchement via Orchestrer reste à développer : ce lot enrichit uniquement les sources hors bundle.

| Jingle | Famille | BPM | Lecture |
|---|---|---:|---|
| [OK rétro](10-jingles-reactions/rx-midi-ok-retro.mid) | Réactions · Validation | 200 | Une fois |
| [Accord validé](10-jingles-reactions/rx-midi-accord-doux.mid) | Réactions · Validation | 150 | Une fois |
| [Clé trouvée](10-jingles-reactions/rx-midi-clef.mid) | Réactions · Validation | 160 | Une fois |
| [Connexion validée](10-jingles-reactions/rx-midi-liaison.mid) | Réactions · Validation | 168 | Une fois |
| [Pièce bien placée](10-jingles-reactions/rx-midi-piece-juste.mid) | Réactions · Validation | 188 | Une fois |
| [Énigme résolue](10-jingles-reactions/rx-midi-puzzle-resolu.mid) | Réactions · Validation | 140 | Une fois |
| [Point marqué](10-jingles-reactions/rx-midi-point.mid) | Réactions · Récompenses | 220 | Une fois |
| [Jeton collecté](10-jingles-reactions/rx-midi-jeton.mid) | Réactions · Récompenses | 210 | Une fois |
| [Combo !](10-jingles-reactions/rx-midi-combo.mid) | Réactions · Récompenses | 180 | Une fois |
| [Bonus samba](10-jingles-reactions/rx-midi-bonus-samba.mid) | Réactions · Récompenses | 156 | Une fois |
| [Trouvaille exceptionnelle](10-jingles-reactions/rx-midi-tresor.mid) | Réactions · Récompenses | 132 | Une fois |
| [Promotion Zindustries](10-jingles-reactions/rx-midi-rang.mid) | Réactions · Récompenses | 156 | Une fois |
| [Non rétro](10-jingles-reactions/rx-midi-non-retro.mid) | Réactions · Refus & échecs | 180 | Une fois |
| [Pas tout à fait](10-jingles-reactions/rx-midi-refus-gentil.mid) | Réactions · Refus & échecs | 156 | Une fois |
| [Code erroné](10-jingles-reactions/rx-midi-erreur-code.mid) | Réactions · Refus & échecs | 168 | Une fois |
| [Accès interdit](10-jingles-reactions/rx-midi-interdit.mid) | Réactions · Refus & échecs | 148 | Une fois |
| [Vie perdue](10-jingles-reactions/rx-midi-vie-perdue.mid) | Réactions · Refus & échecs | 162 | Une fois |
| [Test échoué](10-jingles-reactions/rx-midi-test-rate.mid) | Réactions · Refus & échecs | 118 | Une fois |
| [Prêt ?](10-jingles-reactions/rx-midi-ready.mid) | Réactions · Arcade | 166 | Une fois |
| [GO ! 8 bits](10-jingles-reactions/rx-midi-go-retro.mid) | Réactions · Arcade | 188 | Une fois |
| [Checkpoint](10-jingles-reactions/rx-midi-checkpoint.mid) | Réactions · Arcade | 176 | Une fois |
| [Reprise de partie](10-jingles-reactions/rx-midi-pause-reprise.mid) | Réactions · Arcade | 174 | Une fois |
| [Victoire arcade](10-jingles-reactions/rx-midi-victoire-arcade.mid) | Réactions · Arcade | 174 | Une fois |
| [Game over](10-jingles-reactions/rx-midi-game-over.mid) | Réactions · Arcade | 144 | Une fois |
| [Top de compteur](10-jingles-reactions/rx-midi-top.mid) | Réactions · Alertes & temps | 220 | Une fois |
| [Dernière seconde](10-jingles-reactions/rx-midi-derniere-seconde.mid) | Réactions · Alertes & temps | 204 | Une fois |
| [Attention](10-jingles-reactions/rx-midi-attention.mid) | Réactions · Alertes & temps | 182 | Une fois |
| [Anomalie critique](10-jingles-reactions/rx-midi-alarme.mid) | Réactions · Alertes & temps | 192 | Une fois |
| [Temps écoulé](10-jingles-reactions/rx-midi-temps-ecoule.mid) | Réactions · Alertes & temps | 160 | Une fois |
| [Urgence mécanique](10-jingles-reactions/rx-midi-urgence-mecanique.mid) | Réactions · Alertes & temps | 184 | Une fois |
| [Message entrant](10-jingles-reactions/rx-midi-message.mid) | Réactions · ZIA & systèmes | 160 | Une fois |
| [ZIA s’interroge](10-jingles-reactions/rx-midi-question.mid) | Réactions · ZIA & systèmes | 152 | Une fois |
| [ZIA heureuse](10-jingles-reactions/rx-midi-joie.mid) | Réactions · ZIA & systèmes | 168 | Une fois |
| [Surprise de ZIA](10-jingles-reactions/rx-midi-surprise.mid) | Réactions · ZIA & systèmes | 190 | Une fois |
| [Système opérationnel](10-jingles-reactions/rx-midi-boot.mid) | Réactions · ZIA & systèmes | 150 | Une fois |
| [Transition réussie](10-jingles-reactions/rx-midi-teleport.mid) | Réactions · ZIA & systèmes | 184 | Une fois |

## Industrie et tension (lot 2 — validé par l’auteur)

42 nouvelles compositions, 6 par famille : industrie, énigmes, robotique, peur, sombre, réflexion et stress. Les [scores compacts](11-industrie-tension/scores-agir.json) préservent les timbres, gains et durées exactes. Voir [consignes](11-industrie-tension/README.md).

| Jingle | Famille | BPM | Lecture |
|---|---|---:|---|
| [Cycle terminé](11-industrie-tension/rx-industrial-cycle-ok.mid) | Réactions · Industrie | 154 | Une fois |
| [Relais enclenchés](11-industrie-tension/rx-industrial-relais.mid) | Réactions · Industrie | 192 | Une fois |
| [Moteur en régime](11-industrie-tension/rx-industrial-moteur.mid) | Réactions · Industrie | 146 | Une fois |
| [Verrou de sécurité](11-industrie-tension/rx-industrial-verrou.mid) | Réactions · Industrie | 175 | Une fois |
| [Rendement conforme](11-industrie-tension/rx-industrial-production.mid) | Réactions · Industrie | 162 | Une fois |
| [Machine bloquée](11-industrie-tension/rx-industrial-panne.mid) | Réactions · Industrie | 140 | Une fois |
| [Indice dissimulé](11-industrie-tension/rx-industrial-indice.mid) | Réactions · Énigmes | 116 | Une fois |
| [Lien logique](11-industrie-tension/rx-industrial-logique.mid) | Réactions · Énigmes | 160 | Une fois |
| [Miroirs alignés](11-industrie-tension/rx-industrial-miroir.mid) | Réactions · Énigmes | 144 | Une fois |
| [Combinaison incomplète](11-industrie-tension/rx-industrial-combinaison.mid) | Réactions · Énigmes | 148 | Une fois |
| [Passage secret](11-industrie-tension/rx-industrial-decouverte.mid) | Réactions · Énigmes | 126 | Une fois |
| [Dernière pièce](11-industrie-tension/rx-industrial-resolution.mid) | Réactions · Énigmes | 134 | Une fois |
| [Servos synchronisés](11-industrie-tension/rx-industrial-servo.mid) | Réactions · Robotique | 200 | Une fois |
| [Dialogue robotique](11-industrie-tension/rx-industrial-dialogue.mid) | Réactions · Robotique | 164 | Une fois |
| [Scan terminé](11-industrie-tension/rx-industrial-scan.mid) | Réactions · Robotique | 186 | Une fois |
| [Réseau neuronal](11-industrie-tension/rx-industrial-reseau.mid) | Réactions · Robotique | 158 | Une fois |
| [Robot en veille](11-industrie-tension/rx-industrial-mise-en-veille.mid) | Réactions · Robotique | 126 | Une fois |
| [Erreur de mémoire](11-industrie-tension/rx-industrial-incoherence.mid) | Réactions · Robotique | 174 | Une fois |
| [Une présence](11-industrie-tension/rx-industrial-presence.mid) | Réactions · Peur | 78 | Une fois |
| [Sursaut](11-industrie-tension/rx-industrial-sursaut.mid) | Réactions · Peur | 162 | Une fois |
| [Derrière toi](11-industrie-tension/rx-industrial-derriere.mid) | Réactions · Peur | 100 | Une fois |
| [Sentinelle réveillée](11-industrie-tension/rx-industrial-sentinelle.mid) | Réactions · Peur | 110 | Une fois |
| [Quelque chose bouge](11-industrie-tension/rx-industrial-noir-inconnu.mid) | Réactions · Peur | 124 | Une fois |
| [Porte derrière soi](11-industrie-tension/rx-industrial-porte-ferme.mid) | Réactions · Peur | 112 | Une fois |
| [Sas sans lumière](11-industrie-tension/rx-industrial-sas-eteint.mid) | Réactions · Sombre | 92 | Une fois |
| [Zone interdite](11-industrie-tension/rx-industrial-zone-interdite.mid) | Réactions · Sombre | 102 | Une fois |
| [Archive effacée](11-industrie-tension/rx-industrial-archive.mid) | Réactions · Sombre | 108 | Une fois |
| [Protocole secret](11-industrie-tension/rx-industrial-protocole.mid) | Réactions · Sombre | 98 | Une fois |
| [Verdict négatif](11-industrie-tension/rx-industrial-condamnation.mid) | Réactions · Sombre | 122 | Une fois |
| [Silence du complexe](11-industrie-tension/rx-industrial-echec-silencieux.mid) | Réactions · Sombre | 88 | Une fois |
| [Idée en formation](11-industrie-tension/rx-industrial-idee.mid) | Réactions · Réflexion | 108 | Une fois |
| [Analyse en cours](11-industrie-tension/rx-industrial-attente.mid) | Réactions · Réflexion | 124 | Une fois |
| [Association d’idées](11-industrie-tension/rx-industrial-association.mid) | Réactions · Réflexion | 132 | Une fois |
| [Question ouverte](11-industrie-tension/rx-industrial-question-ouverte.mid) | Réactions · Réflexion | 114 | Une fois |
| [Compréhension](11-industrie-tension/rx-industrial-comprehension.mid) | Réactions · Réflexion | 120 | Une fois |
| [Doute méthodique](11-industrie-tension/rx-industrial-doute.mid) | Réactions · Réflexion | 102 | Une fois |
| [Pression croissante](11-industrie-tension/rx-industrial-pression.mid) | Réactions · Stress | 180 | Une fois |
| [Chrono critique](11-industrie-tension/rx-industrial-chrono.mid) | Réactions · Stress | 204 | Une fois |
| [Intrusion détectée](11-industrie-tension/rx-industrial-intrusion.mid) | Réactions · Stress | 176 | Une fois |
| [Panique robot](11-industrie-tension/rx-industrial-panique.mid) | Réactions · Stress | 192 | Une fois |
| [Fuite urgente](11-industrie-tension/rx-industrial-fuite.mid) | Réactions · Stress | 186 | Une fois |
| [Danger écarté](11-industrie-tension/rx-industrial-danger-passe.mid) | Réactions · Stress | 140 | Une fois |

## Stress et tension (lot 3 — validé par l’auteur)

Six boucles longues à quatre pistes : chronomètre, cadence mécanique asymétrique, poursuite, inspection, menace et réflexion sous pression. Les [scores compacts](12-stress-tension/scores-agir.json) préservent les timbres, gains et durée exacte. [Guide](12-stress-tension/README.md).

| Morceau | Famille | BPM | Lecture |
|---|---|---:|---|
| [Compteur rouge](12-stress-tension/compteur-rouge.mid) | Stress · Compte à rebours · électro industrielle | 156 | Boucle |
| [Cadence sous contrainte](12-stress-tension/cadence-sous-contrainte.mid) | Stress · 7/8 · chaîne de production | 138 | Boucle |
| [Protocole de fuite](12-stress-tension/protocole-de-fuite.mid) | Stress · Poursuite · breakbeat synthétique | 174 | Boucle |
| [Contrôle inopiné](12-stress-tension/controle-inopine.mid) | Stress · Discrétion · tension procédurale | 112 | Boucle |
| [Présence hostile](12-stress-tension/presence-hostile.mid) | Stress · Tension sourde · menace robotique | 92 | Boucle |
| [Calcul critique](12-stress-tension/calcul-critique.mid) | Stress · 5/4 · énigme sous pression | 126 | Boucle |

## Sous pression (lot 4 — propositions à écouter)

Huit boucles de stress à quatre pistes : électro industrielle, oppression cardiaque, inspection, robotique 7/8, orchestre mécanique 6/8, alarme, énigme 5/4 et breakbeat. [Scores compacts](13-sous-pression/scores-agir.json) et [guide](13-sous-pression/README.md).

| Morceau | Famille | BPM | Lecture |
|---|---|---:|---|
| [Sur-régime](13-sous-pression/sur-regime.mid) | Stress · Électro industrielle · accélération | 166 | Boucle |
| [L’Étau](13-sous-pression/etau.mid) | Stress · Battement sourd · oppression | 100 | Boucle |
| [Sous surveillance](13-sous-pression/sous-surveillance.mid) | Stress · Inspection · stress discret | 120 | Boucle |
| [La Course des relais](13-sous-pression/course-relais.mid) | Stress · 7/8 · robotique nerveuse | 174 | Boucle |
| [Décompression critique](13-sous-pression/decompression-critique.mid) | Stress · 6/8 · orchestre mécanique | 132 | Boucle |
| [Alarme muette](13-sous-pression/alarme-muette.mid) | Stress · Techno sombre · menace imminente | 150 | Boucle |
| [Le Test impossible](13-sous-pression/test-impossible.mid) | Stress · 5/4 · pression cognitive | 132 | Boucle |
| [Déraillement général](13-sous-pression/deraillement.mid) | Stress · Breakbeat · panique | 182 | Boucle |

## Spirales orchestrées — validées par l’auteur

Deux boucles avec effet de Shepard discret intégré dans la progression harmonique, le thème, la basse et les percussions. [Scores natifs](14-spirales-orchestrees/scores-agir.json) et [guide](14-spirales-orchestrees/README.md).

| Morceau | Famille | BPM | Lecture |
|---|---|---:|---|
| [Cadence hélicoïdale](14-spirales-orchestrees/cadence-helicoidale.mid) | Électro industrielle · montée | 142 | Boucle |
| [Valse des manomètres](14-spirales-orchestrees/valse-manometres.mid) | Bal des automates · montée | 154 | Boucle |

## Le Bal hélicoïdal — six boucles validées par l’auteur

Électro industrielle, électro-swing, marche, galop, polka et tango. [Scores natifs](15-bal-helicoidal/scores-agir.json) et [guide](15-bal-helicoidal/README.md).

| Morceau | Famille | BPM | Lecture |
|---|---|---:|---|
| [Rotor magnétique](15-bal-helicoidal/rotor-magnetique.mid) | Électro industrielle · pulsation | 146 | Boucle |
| [Syncope machine](15-bal-helicoidal/syncope-machine.mid) | Électro-swing · bal électronique | 132 | Boucle |
| [Marche des relais](15-bal-helicoidal/marche-relais.mid) | Marche industrielle · grandeur | 130 | Boucle |
| [Galop des pistons](15-bal-helicoidal/galop-pistons.mid) | Bal des automates · galop 6/8 | 156 | Boucle |
| [Polka pneumatique](15-bal-helicoidal/polka-pneumatique.mid) | Bal des automates · polka 2/4 | 144 | Boucle |
| [Tango des automates](15-bal-helicoidal/tango-automates.mid) | Bal des automates · tension dansante | 116 | Boucle |
| [Contretemps](16-couches/contretemps.mid) | Couches · Duo de cordes et vents · 6/8 | 135 | Salon + réglages | Boucle |
| [Déclic](16-couches/declic.mid) | Couches · Réflexion à quatre voix · 6/8 | 135 | Salon + réglages | Boucle |
| [Bascule entraînante](16-couches/bascule-entrainante.mid) | Couches · Danse à trois temps · 6/8 | 135 | Salon + réglages | Boucle |
| [Luciole](16-couches/luciole-normale.mid) | Couches · Nocturne léger · 6/8 | 120 | Salon + réglages | Boucle |
| [Quart de nuit](16-couches/quart-de-nuit-z4.mid) | Couches · Fusion feutrée · 4/4 | 100 | Atelier + réglages | Boucle |
| [Le Bureau des anomalies](16-couches/bureau-des-anomalies.mid) | Couches · Valse bancale · 3/4 | 120 | Salon + réglages | Boucle |
| [Pause réglementaire](16-couches/pause-reglementaire.mid) | Couches · Salle d’attente · bossa | 92 | Salon + réglages | Boucle |
