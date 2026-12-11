# Rendu : lumière, ombres, traits BD

- **Contenu** : contour, traits au pied, aplats, masque des pièces, lampes fixes, ombres, reflets, matériaux éclairés.
- **Mesuré** (2026-12-11, 3e2c1fa) : 12,8 ko gz initiaux ; `room-mask.ts` 4,1. GPU : OP-8 saute le modèle d'éclairage hors portée (+9 % d'images/s, Complexe Normal en logiciel).
- **Déjà fait (ne pas refaire)** : GR-4, GR-7 (traits sans passe en plus) ; GR-5 (salles noires) ; GR-9, GR-10 (lampe et LED) ; GR-11 (conduits noirs) ; GR-12 (lumière par étage, étage du dessus coupé) ; OP-8.
- **Pistes restantes** : flou bon marché de certaines lumières, harmonisation (demande de greg, non chiffré) ; ne pas importer `floor-plan-ducts` (+12 ko) ni `floor-plan-storeys` (+4 ko) dans le rendu.
- **Revu le** : 2026-12-10.
