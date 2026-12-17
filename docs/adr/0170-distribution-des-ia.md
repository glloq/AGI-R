# 0170 — Distribution des IA et peintre de visage à la demande

Décision du 17 décembre 2026 (lots IA-1, IA-2, docs/96).

greg veut plusieurs IA (ZIA, Chef, Maintenance, Chat gris, Chat roux) sans changer la logique de ZIA. Le choix est de garder une seule simulation (`runtime/zia.ts`, `FaceMotion`, `ziaScreenView`) et de rendre seulement le dessin modulaire : un écran porte `zia.who` (champ optionnel, absent = ZIA), et `ConsoleScreen` choisit son peintre. ZIA garde `motion-painter.ts` ; les autres passent par `cast-painter.ts`, chargé à la demande par le premier écran qui montre l'une d'elles.

Les deux peintres lisent le même `FaceFrame` de 16 nombres : les états, les gestes, la cadence de 5 images/s et le plafond de 3 écrans animés restent communs, et les parités existantes ne bougent pas. Les nombres propres à la moustache du banc V18 sont dérivés de la pose ; des poses par émotion et par personnage viendront avec IA-3 sans changer le format.

Revenir en arrière : retirer `who` des documents (l'écran redevient celui de ZIA) et le module à la demande. Preuves : `tests/complexe-distribution.test.ts`, `tests/e2e/zia-distribution.spec.ts`.
