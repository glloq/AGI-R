# O00 — Catalogue des ports mécanismes (extrait statique)
Source : [room.ts L596–677](../../src/content/room.ts#L596-L677), commit 45ee94be1272dbda754ba7f4650ac560b59c6902. 63 mécanismes déclarés. Statut de chaque ligne : **E-SCHEMA**, présence native au registre confirmée, effet runtime/validation individuelle NON QUALIFIÉ. Le code ci-dessous est une transcription des déclarations ; pas un nouveau schéma.
`booleanPair` = a,b booléens ; `gateInputs` = a,b,c,d booléens ; c,d optionnels pour and/or/xor ; compare.with optionnel. `output` unique par entité ; interactive et delayed sont les drapeaux natifs. Pas d'output déclaré ≠ absence de comportement. L'unité, le défaut et les contraintes dépendent de la configuration du mécanisme, à compléter avec preuve World et tests.
| ID | Déclaration (source) |
|---|---|
| [switch](../../src/content/room.ts#L610) | `switch: { output: 'boolean', interactive: true }` |
| [exit](../../src/content/room.ts#L611) | `exit: { inputs: { in: 'boolean' }, interactive: true }` |
| [slider](../../src/content/room.ts#L612) | `slider: { inputs: { in: 'number' } }` |
| [terminal](../../src/content/room.ts#L613) | `terminal: { output: 'boolean', interactive: true }` |
| [boolean-select](../../src/content/room.ts#L614) | `'boolean-select': { inputs: { ...booleanPair, select: 'boolean' }, output: 'boolean' }` |
| [number-select](../../src/content/room.ts#L615) | `'number-select': { inputs: { a: 'number', b: 'number', select: 'boolean' }, output: 'number' }` |
| [to-number](../../src/content/room.ts#L616) | `'to-number': { inputs: { in: 'boolean' }, output: 'number' }` |
| [count](../../src/content/room.ts#L617) | `count: { inputs: { up: 'boolean', down: 'boolean', reset: 'boolean' }, output: 'number', delayed: true }` |
| [game-state](../../src/content/room.ts#L618) | `'game-state': { output: 'boolean', delayed: true }` |
| [door](../../src/content/room.ts#L620) | `door: { inputs: { in: 'boolean' }, output: 'boolean' }` |
| [photo-clue](../../src/content/room.ts#L621) | `'photo-clue': {}` |
| [photo-reader](../../src/content/room.ts#L622) | `'photo-reader': { inputs: { angle: 'number' }, output: 'boolean' }` |
| [lamp](../../src/content/room.ts#L623) | `lamp: { inputs: { in: 'boolean' } }` |
| [articulated](../../src/content/room.ts#L624) | `articulated: { inputs: { in: 'boolean', value: 'number' } }` |
| [lever](../../src/content/room.ts#L625) | `lever: { output: 'number', interactive: true }` |
| [gear](../../src/content/room.ts#L626) | `gear: { inputs: { in: 'number' }, output: 'number' }` |
| [crank](../../src/content/room.ts#L627) | `crank: { output: 'number', interactive: true }` |
| [mirror](../../src/content/room.ts#L629) | `mirror: { inputs: { in: 'number', tilt: 'number' } }` |
| [lens](../../src/content/room.ts#L630) | `lens: { inputs: { in: 'number' } }` |
| [elevator](../../src/content/room.ts#L631) | `elevator: { inputs: { in: 'boolean' }, output: 'boolean' }` |
| [light](../../src/content/room.ts#L632) | `light: { inputs: { in: 'boolean' } }` |
| [light-sensor](../../src/content/room.ts#L633) | `'light-sensor': { output: 'boolean' }` |
| [aperture](../../src/content/room.ts#L634) | `aperture: { inputs: { in: 'number' } }` |
| [splitter](../../src/content/room.ts#L635) | `splitter: { inputs: { in: 'number' } }` |
| [prism](../../src/content/room.ts#L636) | `prism: { inputs: { in: 'number' } }` |
| [photo-matrix](../../src/content/room.ts#L637) | `'photo-matrix': { output: 'boolean' }` |
| [decal](../../src/content/room.ts#L638) | `decal: { output: 'boolean' }` |
| [item](../../src/content/room.ts#L639) | `item: { interactive: true }` |
| [socket](../../src/content/room.ts#L640) | `socket: { output: 'boolean', interactive: true }` |
| [ai-console](../../src/content/room.ts#L641) | `'ai-console': { output: 'boolean', interactive: true }` |
| [zone](../../src/content/room.ts#L642) | `zone: { output: 'boolean' }` |
| [teleport](../../src/content/room.ts#L643) | `teleport: {}` |
| [capsule](../../src/content/room.ts#L644) | `capsule: { output: 'boolean' }` |
| [projector](../../src/content/room.ts#L645) | `projector: { inputs: { in: 'boolean' } }` |
| [photo-projector](../../src/content/room.ts#L646) | `'photo-projector': { inputs: { in: 'boolean' }, output: 'boolean', interactive: true }` |
| [optical-filter](../../src/content/room.ts#L647) | `'optical-filter': { inputs: { in: 'boolean' } }` |
| [receiver](../../src/content/room.ts#L648) | `receiver: { output: 'boolean' }` |
| [not](../../src/content/room.ts#L649) | `not: { inputs: { in: 'boolean' }, output: 'boolean' }` |
| [and](../../src/content/room.ts#L650) | `and: { inputs: gateInputs, output: 'boolean' }` |
| [or](../../src/content/room.ts#L651) | `or: { inputs: gateInputs, output: 'boolean' }` |
| [xor](../../src/content/room.ts#L652) | `xor: { inputs: gateInputs, output: 'boolean' }` |
| [sum](../../src/content/room.ts#L653) | `sum: { inputs: { a: 'number', b: 'number' }, output: 'number' }` |
| [compare](../../src/content/room.ts#L654) | `compare: { inputs: { in: 'number', with: 'number' }, output: 'boolean' }` |
| [signal-timer](../../src/content/room.ts#L655) | `'signal-timer': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true }` |
| [latch](../../src/content/room.ts#L656) | `latch: { inputs: { set: 'boolean', reset: 'boolean', toggle: 'boolean' }, output: 'boolean', delayed: true }` |
| [tick-delay](../../src/content/room.ts#L657) | `'tick-delay': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true }` |
| [sequence](../../src/content/room.ts#L658) | `sequence: { inputs: { ...booleanPair, c: 'boolean', reset: 'boolean' }, output: 'boolean' }` |
| [plate](../../src/content/room.ts#L659) | `plate: { output: 'boolean' }` |
| [push-block](../../src/content/room.ts#L660) | `'push-block': { interactive: true }` |
| [weight-plate](../../src/content/room.ts#L661) | `'weight-plate': { output: 'boolean' }` |
| [facing-sensor](../../src/content/room.ts#L662) | `'facing-sensor': { output: 'boolean' }` |
| [security-camera](../../src/content/room.ts#L663) | `'security-camera': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true }` |
| [printer](../../src/content/room.ts#L664) | `printer: { inputs: { in: 'boolean' }, output: 'boolean', delayed: true }` |
| [speaker](../../src/content/room.ts#L665) | `speaker: { inputs: { in: 'boolean' }, output: 'boolean', delayed: true, interactive: true }` |
| [counter](../../src/content/room.ts#L666) | `counter: { output: 'boolean', interactive: true }` |
| [timed-button](../../src/content/room.ts#L667) | `'timed-button': { output: 'boolean', interactive: true }` |
| [selector](../../src/content/room.ts#L668) | `selector: { output: 'number', interactive: true }` |
| [step-button](../../src/content/room.ts#L669) | `'step-button': { output: 'number', interactive: true }` |
| [keypad](../../src/content/room.ts#L670) | `keypad: { output: 'number', interactive: true }` |
| [animation](../../src/content/room.ts#L671) | `animation: { inputs: { start: 'boolean', stop: 'boolean', reset: 'boolean', pause: 'boolean', enable: 'boolean', reverse: 'boolean', speed: 'number', progress: 'number' }, output: 'boolean', delayed: true }` |
| [animation-state](../../src/content/room.ts#L675) | `'animation-state': { output: 'boolean' }` |
| [animation-value](../../src/content/room.ts#L676) | `'animation-value': { output: 'number' }` |
| [conveyor](../../src/content/room.ts#L677) | `conveyor: { inputs: { in: 'boolean', reverse: 'boolean', speed: 'number' }, output: 'boolean', delayed: true }` |
 
## Champs à compléter par port lors d'O00b
ID stable `mechanism/port`, sens, type, unité, défaut, bornes, propriétaire effectif, politique maître unique, lecture/écriture, événement ou état, fonction World fichier:ligne, test et résultat, coût et stratégie de simulation. Ne pas transformer ce document en registre runtime parallèle. Les capacités et événements de réaction sont recensés dans [O00-audit.md](O00-audit.md), à compléter en catalogue des commandes et conditions.

## O00b — complément transversal
[Catalogue des autorités runtime](O00b-autorites-runtime.md) : robot, joueur, vue, stats et 12 propriétés natives. Port mécanisme en attente/refusé possible : World.commitOutputs transaction et Reactions.flush retry. Valeur forcée test uniquement, état visuel distinct du fonctionnel. Pour chaque entrée compléter sa source effective, garde, consigne, retour réel, unité/valeur par défaut et test. Ne pas déduire une garantie de résultat du type déclaré. Porte/convoyeur et autres mécanismes à compléter individuellement en O00c.

## O00c — enrichissement métier
Voir [O00c §2](O00c-mecanismes-ressources.md) pour sémantique, unités, défauts établis de groupes de mécanismes. Réutiliser mechanismFields, mechanismTraits, inputRange et reactionWords. signalKind n'implique pas ports.output. Ne pas inventer états de retour (convoyeur.out = présence ; elevator.out = plateforme en haut ; animation.out = joue). Les ports non détaillés restent E-SCHEMA, non qualifiés individuellement. Limites Room 500 entités/150 fils.
