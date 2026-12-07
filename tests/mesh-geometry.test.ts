import { describe, expect, test } from 'vitest';
import { compileMesh, hexColor, linearRgb, parseColor } from '../src/geometry/compile';
import { diagnose, signedVolume } from '../src/geometry/diagnostics';
import { faceIndex, faceNormal, makeMesh, vertexCount, type EditableMesh } from '../src/geometry/mesh';
import {
  applyMatrix, connectedFaces, deleteFaces, duplicateFaces, extrudeFaces, fillHoles, flattenVertices, flipFaces, insetFaces, joinMeshes,
  mergeByDistance, mirror, moveAlongNormals, paintFaces, paintVertices, removeDegenerate, rotateVertices, separate, unifyWinding, GeometryError,
} from '../src/geometry/operations';
import { buildPrimitive, primitives, type PrimitiveId } from '../src/geometry/primitives';
import { fromSoups, quadify } from '../src/geometry/soup';
import { triangleCount, triangulateFace } from '../src/geometry/triangulate';
import { projectBox, projectPlanar, facesWithoutUv } from '../src/geometry/uv';

const box = () => buildPrimitive('box', { w: 1, h: 1, d: 1 });
const grey = { materialColor: () => 0x808080 };

/** Closed primitives (every face has its neighbours on each edge, all facing outwards). */
const closed: PrimitiveId[] = ['box', 'cylinder', 'cone', 'frustum', 'prism', 'pyramid', 'sphere', 'icosphere', 'tube', 'torus', 'polygon',
  'profile-u', 'profile-l', 'profile-t', 'profile-i', 'profile-h', 'square-tube', 'ramp', 'gear', 'wheel', 'knob', 'pulley', 'axle'];

describe('primitives', () => {
  test.each(closed)('« %s » est fermée, orientée vers l’extérieur et low-poly', id => {
    const mesh = buildPrimitive(id);
    const report = diagnose(mesh);
    expect(report.borderEdges, 'bords ouverts').toBe(0);
    expect(report.nonManifoldEdges).toBe(0);
    expect(report.flippedEdges, 'faces retournées').toBe(0);
    expect(report.degenerate).toEqual([]);
    expect(report.isolatedVertices).toBe(0);
    expect(signedVolume(mesh)).toBeGreaterThan(0);
    // Default parameters stay inside the budget of a small prop (docs/53 § 13).
    expect(report.triangles).toBeLessThanOrEqual(400);
  });

  test('le plan et l’anneau sont des surfaces ouvertes tournées vers le haut', () => {
    for (const id of ['plane', 'ring'] as const) {
      const mesh = buildPrimitive(id);
      expect(diagnose(mesh).flippedEdges).toBe(0);
      for (const face of mesh.faces) expect(faceNormal(mesh, face)[1]).toBeCloseTo(1, 6);
    }
  });

  test('un cube a 8 sommets, 12 arêtes, 6 quads et 12 triangles ; ses dimensions sont respectées', () => {
    const mesh = buildPrimitive('box', { w: 2, h: 1, d: 0.5 });
    const report = diagnose(mesh);
    expect([report.vertices, report.edges, report.faces, report.triangles]).toEqual([8, 12, 6, 12]);
    expect(signedVolume(mesh)).toBeCloseTo(1, 9);
  });

  test('les paramètres sont bornés et l’axe principal tourne', () => {
    const mesh = buildPrimitive('cylinder', { r: 99, h: 0.4, n: 1000 });
    expect(mesh.faces.length).toBe(48 + 2);
    const lying = buildPrimitive('cylinder', { r: 0.1, h: 1, n: 8 }, { axis: 'x' });
    const xs = lying.positions.filter((_, i) => i % 3 === 0);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(1, 9);
    expect(signedVolume(lying)).toBeGreaterThan(0);
  });

  test('chaque primitive a un libellé et des paramètres valides', () => {
    for (const [id, spec] of Object.entries(primitives)) {
      expect(spec.label, id).not.toBe('');
      for (const param of spec.params) expect(param.value >= param.min && param.value <= param.max, `${id}.${param.key}`).toBe(true);
    }
  });

  test('la couleur demandée est posée sur chaque face', () => {
    const mesh = buildPrimitive('cone', {}, { color: 0xe2b13c });
    expect(mesh.faces.every(face => face.color === 0xe2b13c)).toBe(true);
  });
});

describe('triangulation', () => {
  test('déterministe et complète pour un polygone concave (profilé L)', () => {
    const mesh = buildPrimitive('profile-l');
    const cap = mesh.faces.find(face => face.verts.length === 6)!;
    const first = triangulateFace(mesh, cap.verts);
    expect(first).toEqual(triangulateFace(mesh, cap.verts));
    expect(first.length).toBe(12);
    // The triangles cover the cap's area exactly (no overlap, no gap).
    const area = (tri: number[]) => {
      const p = tri.map(corner => [0, 1].map(k => mesh.positions[cap.verts[corner]! * 3 + k]!));
      return Math.abs((p[1]![0]! - p[0]![0]!) * (p[2]![1]! - p[0]![1]!) - (p[1]![1]! - p[0]![1]!) * (p[2]![0]! - p[0]![0]!)) / 2;
    };
    let sum = 0;
    for (let i = 0; i < first.length; i += 3) sum += area(first.slice(i, i + 3));
    expect(sum).toBeCloseTo(0.08 * 0.08 - 0.07 * 0.07, 9);
  });

  test('un quad est coupé selon sa diagonale la plus courte s’il n’est pas plan', () => {
    const mesh = makeMesh([0, 0, 0, 1, 0, 0, 1, 1, 0.5, 0, 1, 0], [[0, 1, 2, 3]]);
    expect(triangulateFace(mesh, mesh.faces[0]!.verts)).toEqual([0, 1, 3, 1, 2, 3]);
  });
});

describe('opérations', () => {
  test('extruder une face d’un cube garde un volume fermé et l’identifiant de la face', () => {
    const mesh = box();
    const top = mesh.faces.find(face => faceNormal(mesh, face)[1] > 0.9)!;
    const result = extrudeFaces(mesh, [top.id], 0.5);
    const report = diagnose(result);
    expect(report.closed).toBe(true);
    expect([report.vertices, report.faces]).toEqual([12, 10]);
    expect(signedVolume(result)).toBeCloseTo(1.5, 9);
    const moved = result.faces[faceIndex(result).get(top.id)!]!;
    expect(Math.min(...moved.verts.map(v => result.positions[v * 3 + 1]!))).toBeCloseTo(1, 9);
    // New faces get new ids, never a reused one.
    expect(new Set(result.faces.map(face => face.id)).size).toBe(result.faces.length);
    expect(result.nextFace).toBe(mesh.nextFace + 4);
  });

  test('extruder deux faces voisines garde une région connexe (pas de paroi interne)', () => {
    const mesh = buildPrimitive('plane', { w: 2, d: 1, cx: 2, cz: 1 });
    const result = extrudeFaces(mesh, mesh.faces.map(face => face.id), 0.2);
    const report = diagnose(result);
    expect(report.nonManifoldEdges).toBe(0);
    expect(report.flippedEdges).toBe(0);
    // 2 top faces + 6 border walls (the shared edge makes no wall).
    expect(report.faces).toBe(8);
  });

  test('deux régions qui ne se touchent que par un coin s’extrudent chacune de son côté (trouvé par les suites au hasard)', () => {
    // Two opposite sides of a pyramid share the apex only.
    const mesh = buildPrimitive('pyramid', {});
    const apex = mesh.faces.filter(face => face.verts.length === 3);
    const [a] = apex;
    const b = apex.find(face => face !== a && face.verts.filter(v => a!.verts.includes(v)).length === 1)!;
    const result = extrudeFaces(mesh, [a!.id, b.id], 0.1);
    const report = diagnose(result);
    expect(report.nonManifoldEdges).toBe(0);
    expect(report.closed).toBe(true);
    // Each region has its own copy of the apex: 3 new corners each.
    expect(vertexCount(result)).toBe(vertexCount(mesh) + 6);
  });

  test('une région pincée (deux de ses faces ne se touchent que par un coin) garde un mesh fermé (trouvé par les suites au hasard)', () => {
    // A box bent by random edits: faces 0, 1 and 5 make one region, but faces 0 and 5 meet at corner 7
    // only (faces 3 and 4, not chosen, lie between them around it).
    const positions = [
      -0.2414, -0.2, -0.1192, 0.099, -0.2, -0.2148, -0.0234, 0.2, 0.0032, 0.4082, -0.3532, 0.2457,
      0.0236, 0.4307, 0.1708, -0.2658, -0.3532, 0.4349, -0.4089, -0.4307, -0.0722, 0.2666, -0.4307, -0.2618,
    ];
    const mesh = makeMesh(positions, [[4, 5, 3, 7], [6, 5, 4, 2, 0], [0, 2, 1], [3, 5, 6, 7], [1, 2, 4, 7], [0, 1, 7, 6]]);
    expect(diagnose(mesh).closed).toBe(true);
    const report = diagnose(extrudeFaces(mesh, [0, 1, 5], 0.1));
    expect(report.nonManifoldEdges).toBe(0);
    expect(report.closed).toBe(true);
  });

  test('une extrusion sans face est refusée explicitement', () => {
    expect(() => extrudeFaces(box(), [], 1)).toThrow(GeometryError);
  });

  test('l’incrustation garde la face au centre et un anneau de quads, volume fermé', () => {
    const mesh = box();
    const id = mesh.faces[0]!.id;
    const result = insetFaces(mesh, [id], 0.1);
    expect(diagnose(result).closed).toBe(true);
    expect(result.faces.length).toBe(6 + 4);
    expect(result.faces.some(face => face.id === id)).toBe(true);
  });

  test('supprimer une face ouvre le maillage ; « fermer l’ouverture » le referme', () => {
    const mesh = box();
    const opened = deleteFaces(mesh, [mesh.faces[2]!.id]);
    expect(diagnose(opened).borderEdges).toBe(4);
    const { mesh: closedAgain, faces } = fillHoles(opened);
    expect(faces).toHaveLength(1);
    expect(diagnose(closedAgain).closed).toBe(true);
    expect(signedVolume(closedAgain)).toBeCloseTo(1, 9);
  });

  test('fusion par distance : deux cubes côte à côte partagent leurs sommets communs', () => {
    const a = box();
    const b = applyMatrix(box(), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1]);
    const joined = joinMeshes([a, b]);
    expect(vertexCount(joined)).toBe(16);
    const { mesh, merged } = mergeByDistance(joined, 1e-4);
    expect(merged).toBe(4);
    expect(vertexCount(mesh)).toBe(12);
    // The two touching faces are now back to back on the same 4 vertices: a non-manifold seam.
    expect(diagnose(mesh).nonManifoldEdges).toBeGreaterThan(0);
  });

  test('fusionner une arête effondre les faces dégénérées', () => {
    const mesh = makeMesh([0, 0, 0, 1, 0, 0, 1, 0, 0.00001, 0, 1, 0], [[0, 1, 2], [0, 2, 3]]);
    const { mesh: merged } = mergeByDistance(mesh, 1e-3);
    expect(merged.faces).toHaveLength(1);
    expect(removeDegenerate(makeMesh([0, 0, 0, 1, 0, 0, 2, 0, 0], [[0, 1, 2]])).removed).toBe(1);
  });

  test('retourner une face est détecté puis corrigé par l’unification des normales', () => {
    const mesh = box();
    const flipped = flipFaces(mesh, [mesh.faces[3]!.id]);
    expect(diagnose(flipped).flippedEdges).toBe(4);
    const { mesh: fixed, flipped: count } = unifyWinding(flipped);
    expect(count).toBe(1);
    expect(diagnose(fixed).closed).toBe(true);
    expect(signedVolume(fixed)).toBeCloseTo(1, 9);
  });

  test('miroir : la moitié d’un objet devient un volume fermé et symétrique', () => {
    // Half a box from x = 0 to 1, open on the plane x = 0.
    const half = deleteFaces(applyMatrix(box(), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.5, 0, 0, 1]), []);
    const left = half.faces.find(face => faceNormal(half, face)[0] < -0.9)!;
    const open = deleteFaces(half, [left.id]);
    const whole = mirror(open, 0);
    const report = diagnose(whole);
    expect(report.closed).toBe(true);
    expect(signedVolume(whole)).toBeCloseTo(2, 9);
  });

  test('séparer, dupliquer, sélection connexe', () => {
    const two = joinMeshes([box(), applyMatrix(box(), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 3, 0, 0, 1])]);
    expect(connectedFaces(two, [0])).toEqual([0, 1, 2, 3, 4, 5]);
    const [rest, part] = separate(two, [6, 7, 8, 9, 10, 11]);
    expect([rest.faces.length, part.faces.length]).toEqual([6, 6]);
    expect(diagnose(part).closed).toBe(true);
    expect(() => separate(two, two.faces.map(face => face.id))).toThrow(GeometryError);
    const copy = duplicateFaces(box(), [0, 1], [0, 2, 0]);
    expect(copy.faces).toEqual([6, 7]);
    expect(copy.mesh.faces).toHaveLength(8);
  });

  test('déplacer selon la normale, aplatir, tourner', () => {
    const mesh = box();
    const top = mesh.faces.find(face => faceNormal(mesh, face)[1] > 0.9)!;
    const raised = moveAlongNormals(mesh, [top.id], 0.25);
    expect(signedVolume(raised)).toBeCloseTo(1.25, 9);
    const flat = flattenVertices(mesh, [0, 1, 2, 3, 4, 5, 6, 7], 1);
    expect(new Set(flat.positions.filter((_, i) => i % 3 === 1))).toEqual(new Set([0]));
    const turned = rotateVertices(mesh, [0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 0], Math.PI / 2, [0, 0, 0]);
    expect(signedVolume(turned)).toBeCloseTo(1, 9);
  });

  test('une matrice miroir garde les faces tournées vers l’extérieur', () => {
    const mirrored = applyMatrix(box(), [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    expect(signedVolume(mirrored)).toBeCloseTo(1, 9);
  });

  test('peinture par face et par sommet', () => {
    const mesh = paintFaces(box(), [0], 0xff0000);
    expect(mesh.faces[0]!.color).toBe(0xff0000);
    const corners = paintVertices(mesh, [0], 0x00ff00, () => 0x808080);
    const touched = corners.faces.filter(face => face.corners);
    expect(touched).toHaveLength(3);
    for (const face of touched) expect(face.corners![face.verts.indexOf(0)]).toBe(0x00ff00);
  });
});

describe('compilation', () => {
  test('un groupe par matériau, un sommet de rendu par coin, faces retrouvées par triangle', () => {
    const mesh: EditableMesh = { ...box(), faces: box().faces.map((face, i) => ({ ...face, material: i < 2 ? 1 : 0 })) };
    const compiled = compileMesh(mesh, grey);
    expect(compiled.groups.map(group => group.material)).toEqual([0, 1]);
    expect(compiled.triangles).toBe(12);
    expect(compiled.renderVertices).toBe(24);
    expect([...compiled.groups[1]!.faceOfTriangle]).toEqual([0, 0, 1, 1]);
    expect(compiled.groups[0]!.indices).toBeInstanceOf(Uint16Array);
  });

  test('les couleurs sont linéaires, les normales plates ou lissées selon la face', () => {
    const mesh = buildPrimitive('cylinder', { n: 12 }, { color: 0xffffff });
    const flat = compileMesh(mesh, grey);
    expect(flat.groups[0]!.colors[0]).toBeCloseTo(1, 6);
    const smooth = compileMesh({ ...mesh, faces: mesh.faces.map(face => (face.verts.length === 4 ? { ...face, smooth: true } : face)) }, grey);
    // A side corner's normal is radial (horizontal) once smoothed; the caps (beyond 60°) stay flat.
    const n = smooth.groups[0]!.normals;
    expect(Math.abs(n[1]!)).toBeLessThan(1e-6);
    expect(Math.hypot(n[0]!, n[2]!)).toBeCloseTo(1, 6);
    expect(linearRgb(0x808080)[0]).toBeCloseTo(0.2158605, 6);
  });

  test('la compilation est reproductible octet pour octet', () => {
    const a = compileMesh(buildPrimitive('gear'), grey);
    const b = compileMesh(buildPrimitive('gear'), grey);
    expect(Buffer.from(a.groups[0]!.positions.buffer).equals(Buffer.from(b.groups[0]!.positions.buffer))).toBe(true);
    expect([...a.groups[0]!.indices]).toEqual([...b.groups[0]!.indices]);
  });

  test('couleurs hexadécimales', () => {
    expect(hexColor(0xe2b13c)).toBe('#e2b13c');
    expect(parseColor('#E2B13C')).toBe(0xe2b13c);
    expect(parseColor('rouge')).toBeUndefined();
  });
});

describe('soupes de triangles et UV', () => {
  test('une soupe de triangles est soudée puis redevient des quads', () => {
    const compiled = compileMesh(box(), grey);
    const group = compiled.groups[0]!;
    // As the kit gives them: unindexed triangles.
    const positions: number[] = [];
    const colors: number[] = [];
    for (const index of group.indices) {
      positions.push(group.positions[index * 3]!, group.positions[index * 3 + 1]!, group.positions[index * 3 + 2]!);
      colors.push(0.5, 0.5, 0.5);
    }
    const mesh = fromSoups([{ positions, colors }]);
    const report = diagnose(mesh);
    expect([report.vertices, report.faces, report.closed]).toEqual([8, 6, true]);
    expect(quadify(mesh).faces).toHaveLength(6);
  });

  test('projections UV : cubique sur toutes les faces, planaire sur une face', () => {
    const mesh = box();
    expect(facesWithoutUv(mesh)).toHaveLength(6);
    const boxed = projectBox(mesh, mesh.faces.map(face => face.id), 2);
    expect(facesWithoutUv(boxed)).toEqual([]);
    for (const face of boxed.faces) {
      const us = face.uvs!.filter((_, i) => i % 2 === 0);
      expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(2, 9);
    }
    const planar = projectPlanar(mesh, [0], 1);
    expect(planar.faces[0]!.uvs).toHaveLength(8);
    expect(compileMesh(planar, grey).groups[0]!.uvs).toBeInstanceOf(Float32Array);
  });

  test('le nombre de triangles d’un maillage suit ses polygones', () => {
    expect(triangleCount(buildPrimitive('profile-i'))).toBe(12 * 2 + 10 * 2);
  });
});
