# BOOT-1 et BOOT-2 : Neural Boot plus fluide, zone d'envoi autour du cube (2026-12-20)

Demande de greg (2026-12-20 1 h) ; détail et mesures : docs/121, ADR 0193.

## Fait
- BOOT-1 : images des surfaces de la salle peintes une à une derrière le boot (avant, dans la tâche
  qui construit la salle) ; R-01 bêta ajusté une tranche après la lecture de son fichier. À ÷4 :
  gels cumulés 2,9 → 2,3 s, le plus long 0,55 → 0,32 s.
- BOOT-2 : cercle rouge (noir dans la lumière) autour du cube ; la boule qui y attend est envoyée
  seule dans le monde quand la salle est prête ; message sous le cercle ; invite « Avance avec Z
  jusqu'au cercle ».

## À tester en direct
- Ouvrir le jeu, avancer dans le cercle avant la fin du chargement, lâcher les touches : l'envoi se
  fait seul quand le journal affiche « Niveau prêt ».
- Rester hors du cercle : le message invite à y entrer ; une fois prêt, « Monde prêt : entre dans
  le cercle ».
- Ressenti des à-coups de la boule pendant le chargement sur le PC de greg.

## Tests
- e2e neural-boot.spec 7/7 (dont la zone) ; vitest 461/463 (2 échecs déjà présents sur main).
