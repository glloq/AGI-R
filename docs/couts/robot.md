# Robot R-01 : conduite, physique, dessin, capsule

- **Contenu** : `runtime/robot*`, conduite, suspension, poussée, terrain, ascenseurs ; `rendering/robot*`, capsule, console.
- **Mesuré** (2026-12-11, 3e2c1fa) : 20,5 ko gz initiaux ; `robot-lowpoly.ts` 2,5, `robot-photo.ts` 3,3. Coût CPU : `bench:physics`, `bench:feel` (pas de mesure récente notée).
- **Déjà fait (ne pas refaire)** : OP-4 (allocations par pas) ; dessin de la capsule à la demande (ADR 0148) ; caisses et plaques en famille à la demande (ADR 0151).
- **RIG-13** (2026-12-22) : bras sortis vivants, ~0,07 ms par image où ils bougent, 0 appel de dessin ; gestes au repos < 20 % des images, aucun après 60 s.
- **CONSO-1** (2026-12-22) : consommation par forme et crans sous la batterie, 0 appel de dessin, page écrite seulement quand le cran change.
- **Pistes restantes** : photo du robot (`robot-photo.ts`) chargée à la première photo (~3 ko, faible) ; refaire `bench:physics` après P-2b / P-3 (plateformes, pièges) : non mesuré.
- **Revu le** : 2026-12-09.
