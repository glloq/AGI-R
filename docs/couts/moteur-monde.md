# Moteur : monde, signaux, réactions

- **Contenu** : `src/runtime` hors robot et physique (`world.ts`, signaux, réactions, optique, parcours).
- **Mesuré** (2026-12-11, 3e2c1fa) : 49,2 ko gz initiaux ; `world.ts` seul 24,6 ko, `reactions.ts` 4,2, `robot-mood.ts` 4,1, `optics/photo-path.ts` 2,6. Coût par image : scène de physique en conduite 25 972 octets alloués par pas (OP-4, `bench:alloc`).
- **Déjà fait (ne pas refaire)** : OP-1 (familles, terminaux à la demande, −7,7 ko) ; OP-6 (moteur des animations à la demande, −7,8 ko) ; famille `blocks` à la demande (ADR 0151) ; OP-8 (lumière sans effet sautée : +9 % d'images/s sur Complexe Normal).
- **Pistes restantes** : OP-3, famille optique et photo à la demande (~8 ko pour une visite sans optique, moyen : `world.ts` l'appelle à chaque pas) ; découper `world.ts` par familles (plateformes, pièges, ascenseurs) chargées selon les besoins du niveau.
- **Revu le** : 2026-12-10.

- **OPTIM-2d** (2026-12-20, docs/119) : photo et optique en famille `photo` à la demande (attendue seulement par les salles qui ont un mécanisme optique ou photo) : jeu 437,2 → 431,7 ko.
- **USINE-1** (2026-12-22, docs/161) : ligne de production en famille `parts` à la demande ; 0 octet de code de plus pour un niveau sans ligne, hors schéma (+2,8 ko avec les trajets et les zones de véhicules).
- **VERINS-1** (2026-12-25, docs/195) : plateforme à vérins en famille `jacks` à la demande (logique 1,9 ko gz, dessin en plus, un appel pour toutes) ; jeu initial 447,5 → 448,9 ko (schéma, collision, accroches). Avec une plateforme : 2 à 3 µs de plus par pas (Complexe, Node), rien sans.
