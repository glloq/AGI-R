# Coûts — suivi/réactions slime (préparation)

Aucune mesure de FPS sur le PC cible. Les coûts ci-dessous sont des bornes d'appels calculées, pas des durées CPU. Noyaux TypeScript purs, non reliés au World ou à une boucle de rendu. Aucun shader, texture, maille ou nouvelle dépendance apportés par ce lot.

| Balles actives à 5 Hz | Décisions/s sans plafonnement | LOS/s au plus | Probes/s libres (droit) | Probes/s hautes (6 par décision) | Ticks de mouvement/s si toutes mobiles |
|---:|---:|---:|---:|---:|---:|
| 1 | 5 | 5 | 5 | 30 | 30 |
| 8 | 40 | 40 | 40 | 240 | 240 |
| 32 | 160 | 160 | 160 | 960 | 960 |
| 128 | 640 | 640 | 640 | 3840 | 3840 |

Hors champ n'est pas hors simulation. Une boule immobile, non activée ou hors portée ne devrait effectuer aucun mouvement et donc aucun sweep inutile ; hors portée, distance² seulement toutes les 1 s. Les 6 probes maximum incluent une reprise de contournement précédemment tenu. Blocage recycle à 2 Hz, pas 5 Hz. Les balayages incluent un nombre variable de corps et de sous-pas, coût différent des sondes décisionnelles.

**Budget du noyau scheduler à raccorder au futur gestionnaire** : 8 décisions/tick × 30 = 240/s ; 240 LOS/s et 1440 sondes/s au plus. Jusqu'à 48 actifs à 5 Hz théoriquement, 128 actifs ~1,875 Hz en moyenne si tous réclament 5 Hz et restent éligibles (round-robin). La précision physique ne change pas. Si la latence augmente, ralentir/arrêter l'intention au-delà de 0,5 s plutôt que laisser traverser ; ne pas sauter les collisions ou les sorties utiles au jeu. Pas de cap de présence globale dans le moteur ; démarrer avec 1–8 actifs par salle et qualifier les autres cas stress.

À instrumenter dans le monitor/bench seulement : nombre d'acteurs actifs/en sommeil, décisions dues/traitées/reportées, latence P95 de décision, LOS, probes, corps examinés et sweep/substeps, collisions bloquées, changements d'état et de géométrie, événements émis par tick, coût CPU IA vs simulation vs rendu, draw calls et tris, heap et durée de frame P50/P95/P99, et FPS. Implémenter les compteurs sans allocations par tick (profil debug/bench). Comparer sans slime, immobile, actif direct, contournement bloqué, saut, 1/8/32/128 acteurs. Les résultats d'un microbench ne remplacent pas le benchmark du monde complet.

Les réglages par défaut se trouvent dans src/runtime/slime-steering.ts ; éviter les duplications par instance. L'état JS contient un nombre borné de champs, sans buffer de chemin ou historique de trajectoire. Ne pas annoncer un nombre d'octets exact pour les objets JavaScript : overhead dépend du moteur JS. Pour une évolution mesurée, struct-of-arrays si beaucoup de slimes réellement nécessaires (pas la priorité). Aucune sauvegarde de rayons, copies de mesh ou tableaux de positions temporaires à chaque tick.

Cible jeu 20 FPS, cap 30 ; budget initial ≤ 500 Kio gzip, objectif 450 Kio. Les modules préparatoires ne sont pas importés par le jeu, delta au boot attendu nul, à vérifier avec build/budget sur checkout exact. Le futur raccordement doit utiliser le chargeur families existant et mesurer le delta lazy.
