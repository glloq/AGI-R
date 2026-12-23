# Le niveau ne démarre qu'une fois le joueur là (NB-8)

Demande de greg (2026-12-22) : pendant le Neural Boot, on entendait les sons du niveau et les
discussions de ZIA ; le chargement se prépare, le niveau attend le joueur.

## Constat (mesuré)

- **Lab publié** (`/AGI-R/Lab/…`, page « jouer ») : la salle partait dès qu'elle était prête, derrière
  le mini-monde. Le Neural Boot n'y est plus depuis le groupe de PR 456 (docs/154, petite fenêtre de
  chargement) ; vérifié : aucun son du niveau tant que cette fenêtre est là.
- **Jeu**, premier démarrage : la salle était déjà retenue (0 pas de simulation, aucun son, aucun message).
- **Jeu**, « Recommencer », batterie vide et changement de salle : la salle quittée était en pause, mais
  sa voix et ses sons déjà lancés finissaient sous le mini-monde.

## Fait

- `session.leaving()` : la salle quittée s'arrête et se tait dès que le mini-monde arrive (elle reprend
  si la suivante ne peut pas s'ouvrir).
- Garde générale : le lecteur de sons d'une salle retenue (`held`) ou quittée ne joue rien, quel que
  soit le système qui le demande. Les sons sont toujours préparés d'avance.
- Le calage du départ en capsule (CAPSULE-5) ne change pas : il part du transfert.

## Tests

`tests/e2e/neural-boot.spec.ts` : salle avec ZIA et haut-parleur, muette derrière le boot, premier
message entendu et lu après l'entrée, voix coupée au moment de « Recommencer ».
