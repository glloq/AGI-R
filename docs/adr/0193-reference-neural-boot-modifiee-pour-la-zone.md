# 0193 — La référence V77 du Neural Boot évolue avec le jeu (zone d'envoi)

Décision du 20 décembre 2026 (docs/121, BOOT-2).

La page public/demos/AGI-R_NeuralBoot_V77_runtime.html reste **la seule source** du dessin du
Neural Boot : la zone d'envoi autour du cube y est ajoutée, puis le moteur est régénéré par
tools/neural-boot-extract.mjs. Son empreinte (tests/neural-boot.test.ts) est mise à jour à chaque
changement voulu, l'ancienne notée dans docs/neural-boot-v77-integration.md.

Écarté : ajouter la zone par des remplacements dans l'extracteur (deux sources du dessin, la page de
démonstration ne montrerait plus le vrai boot) ; dessiner la zone côté jeu par-dessus le canevas du
boot (elle ne suivrait pas la caméra du mini-monde).

Revenir en arrière : reprendre l'ancienne page (blob b86dcfec…) et l'empreinte d'avant, puis
régénérer le moteur.
