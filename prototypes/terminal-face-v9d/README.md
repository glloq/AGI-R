# Terminal vivant AGI-R — V9D

Prototype autonome de visage CRT procédural, non intégré au runtime du jeu. La démonstration HTML contient son propre moteur et fonctionne localement sans serveur ni dépendance. Le module ES indépendant est destiné à une intégration ultérieure dans le runtime partagé.

## Fichiers

- `AGIR_terminal_face_ULTRA_V9D.html` : démonstration interactive autonome.
- `AGIR_terminal_engine_V9D.mjs` : moteur Canvas 2D indépendant, export `createTerminalFace(canvas, options)`.

## Intégration proposée

```js
import { createTerminalFace } from './AGIR_terminal_engine_V9D.mjs';
const canvas = document.createElement('canvas');
const terminal = createTerminalFace(canvas, { rate: 4, resolution: 128, roundFace: true, auto: true });
// THREE fourni par le runtime existant :
const texture = new THREE.CanvasTexture(canvas);
texture.generateMipmaps = false;
texture.minFilter = THREE.LinearFilter;
terminal.onFrame(() => { texture.needsUpdate = true; });
terminal.emit('success');
terminal.setLowerMessage('PAR ICI', 3000);
// Hors champ : terminal.setVisible(false); puis true lors du retour.
// Au déchargement : terminal.dispose(); texture.dispose();
```

Profil cible : 4 FPS, Canvas 128 × 96 (48 Kio RGBA bruts), rendu événementiel et aucun rendu lorsque le visage reste immobile. 40 expressions retenues, messages central (masque le visage) et inférieur, indicateurs, événements narratifs, démarrage et extinction. Les deux fichiers sont repris à l'identique depuis la V9D livrée.

## Validation / limites

- Syntaxe du module vérifiée avec `node --check`.
- Empreintes Git des deux fichiers vérifiées contre les originaux locaux.
- Pas de modification du runtime ni du Lab ; pas de qualification matérielle ni de benchmark V9E dans ce dépôt à ce stade. Le moteur non minifié fait environ 53,2 Kio, au-dessus de la cible initiale de 20 Kio.
- Avant intégration : auditer le terminal existant, raccordement au bus d'événements et cycle de vie des salles, visibilité et lisibilité des indices, benchmark multi-terminal (1/5/20/50/100) CPU/mémoire/texture ; tests ciblés puis suite projet conformément à AGENTS.md.
