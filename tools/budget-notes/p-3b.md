# P-3b : points de reprise, bord rayé, plateforme qui apparaît (+2 ko)

- Quoi : marqueurs au sol (`rendering/floor-markers.ts` : bord rayé du trou noir, anneau du point de reprise), point de reprise et piège « Apparaît » dans le moteur (`world.ts`, `route-clips.ts`), schéma et fiche (`platform-panel.ts`, cartes).
- Combien : +2 ko gzip sur main (409,8 ko, cible 450, limite 500).
- Pourquoi pas à la demande : les marqueurs et la logique de chute servent en jeu dès qu'un niveau a un trou noir ou un point de reprise ; la fiche du Studio est déjà dans le même module que la fiche de plateforme. Un chargement à la demande coûterait un module de plus pour moins de 1 ko.
