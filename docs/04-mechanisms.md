# Composants, signaux, énigmes et optique

## Bibliothèque à construire progressivement
Transform/Parent/Pivot/Anchor, Mesh/Material/LOD, Collider/Trigger/RigidBody, Interactable/Inspectable/Collectable/Container/Socket, Rotatable/Translatable/Hinge/Slider/Lever/Crank/Gear, Button/Switch/Keypad/Display, Light/Projector/Mirror/Filter/Lens/Beam, Timer/Counter/StateMachine, AudioEmitter, Terminal/Dialogue, Persistent/Resettable. Une entité compose plusieurs comportements ; prefabs réutilisables.

## Ports typés
Types bool, number, angle (radians en runtime), vec3, color, entityId, event (impulsion). Définir sens in/out, unité, défaut, plage, propriétaire. Les liens déclaratifs relient des ports compatibles ; conversion explicite. Un port d'entrée a un producteur sauf opérateur d'agrégation. Valeurs stables et événements ponctuels sont distincts. Ordre stable topologique, calcul dirty uniquement, cycles combinatoires refusés ; rétroaction autorisée uniquement via mémoire/tickDelay explicite. Limite d'événements par tick, trace de propagation, erreur récupérable. Tolérances en unités documentées.

Opérateurs : AND/OR/NOT/XOR, compare/threshold, add/multiply/clamp/mapRange, select, sequence, timer, counter, latch, edge, transmission ratio, proximity, alignment, beamHit, socketOccupied. État sérialisable séparé de la vue. Conditions composées all/any/not ; actions atomiques et idempotentes setState, emit, unlock, playAnimation, reveal, grantItem, dialogue, teleport. Règles déclenchées sur événement et réévaluées à restauration ; pas de récompense dupliquée.

Exemple de configuration indicative :
```json
{
  "schemaVersion": 1,
  "id": "lab-crank",
  "entities": [
    {"id":"crank","prefab":"crank","components":{"rotatable":{"axis":"z","min":0,"max":6.283185,"snap":0.261799}}},
    {"id":"mirror","prefab":"mirror","components":{"rotatable":{"axis":"y"}}},
    {"id":"lamp","prefab":"projector","components":{"switch":{"initial":false}}}
  ],
  "links": [
    {"from":"crank.angle","to":"mirror.angle","adapter":{"type":"multiply","factor":2}}
  ],
  "rules": [
    {"id":"unlock","on":["signal.changed"],"when":{"all":[{"type":"beamHit","source":"lamp","target":"receiver"},{"type":"flag","key":"fragmentFound","value":true}]},"then":[{"type":"unlock","target":"exit"}],"once":true}
  ]
}
```
Exemple partiel illustratif, pas un schéma final ; receiver et exit seraient déclarés dans une salle complète. Codex doit écrire le schéma exact avant fixtures.

## Interaction et optique
Raycast depuis caméra active, couche interaction distincte collision, sélection stable, portée et visibilité vérifiées. Rotation contrôlée, déplacement sur axe/plan/grille, snap optionnel, saisie locale et annulation. Les surfaces convertissent impact en coordonnées locales/UV pour Canvas, SVG ou écran interactif, focus exclusif et navigation clavier.

Rayons réfléchis géométriquement (loi de réflexion, occlusion, longueur et rebonds bornés), rendu ligne/mesh séparé ; projection image locale, ombre calculée avec proxy ou shadow map précise. Shader optique paramétrable : baseTexture, hiddenTexture, mask, channel, viewingAngle/distance, lightDirection, opacity, frequency/phase pour moiré. Ne jamais décider qu'une réponse est correcte en lisant approximativement un pixel GPU. Une énigme visuelle peut exiger une réponse textuelle ou une position calculée. Textures fonctionnelles préservées, anti-aliasing et zoom testés sur plusieurs profils.

## Validation
LocalAnswerValidator au prototype (réponses inspectables), interface AnswerValidator async pour serveur futur ; normalisation configurable, accents/casse/espaces explicitement, réponses multiples autorisées. Validation physique et textuelle séparée. Hints progressifs facultatifs, pas de verrou 24 h imposé. Les énigmes sont data-driven, aucune exécution de JS arbitraire depuis une salle. Tests : rotation/limites, cycle refusé, mémoire de signal, règle composée, once/reload, miroir, reset objet, profil graphique identique en logique.
