import { boxesMesh, type Box } from './shelving';
import type { EditableMesh } from './mesh';

/*
 * Parametric control desk or technical rack (lot MEUBLES-5, docs/134, greg 2026-12-21): one shape
 * of the forms library for the control rooms and server rooms of a level. A row of modules, each a
 * control desk (writing surface in front, stepped button panel, a riser with its screens) or a rack
 * (tall cabinet of rack units, a screen at eye level, rows of lights). Modules, module width,
 * height, depth, screens and button rows per module, and a style. Painted boxes in one mesh (the
 * screens are lit faces of the mesh, no light of their own); it collides as its box. The objects on
 * it (outil Déco › Garniture) stand on the writing surface (`consoleTop`), or on top of the racks.
 *
 * Local frame: x across, y up from the floor (0), z from the back (−z, against the wall) to the front (+z).
 */

export const CONSOLE_STYLES = [
  { label: 'Gris industriel', body: 0x8f989f, panel: 0x5f6b75, desk: 0xb9bfc4 },
  { label: 'Bleu nuit', body: 0x2c3e55, panel: 0x1f2b3a, desk: 0x5d7f98 },
  { label: 'Beige années 70', body: 0xd8cfb4, panel: 0x8a7f66, desk: 0xc9b98a },
  { label: 'Noir', body: 0x2c343a, panel: 0x1b1f23, desk: 0x4a5259 },
] as const;

export const CONSOLE_KINDS = ['Pupitre', 'Baie'] as const;

const SCREENS = [0x58d8a0, 0x3a8fd8, 0xe2b13c] as const;
const LIGHTS = [0xd84a3a, 0x58d8a0, 0xe2b13c, 0x3a8fd8] as const;
const DARK = 0x1b1f23;

const pick = (value: number | undefined, count: number) => Math.min(count - 1, Math.max(0, Math.round(value ?? 0)));

/** The parameters with their defaults (the form library clamps them before). */
function read(p: Readonly<Record<string, number>>) {
  const h = p.h ?? 1.25;
  return {
    kind: pick(p.kind, CONSOLE_KINDS.length), modules: Math.max(1, Math.round(p.modules ?? 2)), mw: p.mw ?? 0.8, h, d: p.d ?? 0.8,
    screens: pick(p.screens, 3), buttons: pick(p.buttons, 4), style: CONSOLE_STYLES[pick(p.style, CONSOLE_STYLES.length)]!,
    // The writing surface of a desk: at 75 cm, lower on a low desk.
    desk: Math.min(0.75, 0.6 * h),
  };
}

/** The modules' spans across (x0, x1, centred frame). */
export function consoleModules(p: Readonly<Record<string, number>>): [number, number][] {
  const { modules, mw } = read(p);
  return Array.from({ length: modules }, (_, i) => [-modules * mw / 2 + i * mw, -modules * mw / 2 + (i + 1) * mw]);
}

/**
 * Where objects stand: a desk's writing surface (in front of its button panel), or the top of the
 * racks; `kind` says which.
 */
export function consoleTop(p: Readonly<Record<string, number>>) {
  const { kind, modules, mw, h, d, desk } = read(p);
  const [x0, x1] = [-modules * mw / 2, modules * mw / 2];
  return kind === 0 ? { kind, y: desk, x0, x1, z0: d / 2 - 0.35 * d, z1: d / 2 } : { kind, y: h, x0, x1, z0: -d / 2, z1: d / 2 };
}

/** The painted boxes of the desk or rack. */
export function consoleBoxes(p: Readonly<Record<string, number>>): Box[] {
  const { kind, h, d, screens, buttons, style, desk } = read(p);
  const [z0, z1] = [-d / 2, d / 2];
  const boxes: Box[] = [];
  consoleModules(p).forEach(([a, b], index) => {
    const w = b - a;
    if (kind === 0) {
      const riser = z0 + 0.3 * d;
      const panel = z1 - 0.35 * d;
      boxes.push([a, 0, z0, b, desk - 0.03, panel, style.body]);
      boxes.push([a + 0.03, 0, panel, b - 0.03, 0.08, z1 - 0.1, DARK]);
      boxes.push([a, desk - 0.03, z0, b, desk, z1, style.desk]);
      boxes.push([a, desk, z0, b, h, riser, style.body]);
      // The button panel: three steps rising toward the riser.
      const steps = 3;
      const depth = (panel - riser) / steps;
      for (let s = 0; s < steps; s++) {
        const top = desk + 0.05 * (steps - s);
        boxes.push([a + 0.01, desk, riser + s * depth, b - 0.01, top, riser + (s + 1) * depth, style.panel]);
        if (s < buttons) {
          const count = Math.max(2, Math.floor((w - 0.1) / 0.09));
          for (let k = 0; k < count; k++) {
            const x = a + 0.05 + (k + 0.5) * (w - 0.1) / count;
            boxes.push([x - 0.02, top, riser + s * depth + 0.25 * depth, x + 0.02, top + 0.015, riser + s * depth + 0.7 * depth, LIGHTS[(k + s + index) % LIGHTS.length]!]);
          }
        }
      }
      // Screens on the riser's front, side by side, in a dark bezel.
      const y0 = desk + 0.2;
      const y1 = Math.min(h - 0.06, y0 + 0.36);
      if (screens && y1 - y0 > 0.12) {
        const sw = (w - 0.06) / screens;
        for (let k = 0; k < screens; k++) {
          const x = a + 0.03 + k * sw;
          boxes.push([x + 0.01, y0, riser, x + sw - 0.01, y1, riser + 0.02, DARK]);
          boxes.push([x + 0.03, y0 + 0.03, riser + 0.02, x + sw - 0.03, y1 - 0.03, riser + 0.025, SCREENS[(k + index) % SCREENS.length]!]);
        }
      }
    } else {
      // A rack: the cabinet, a plinth, rack units on its front, one screen, rows of lights.
      boxes.push([a, 0, z0, b, h, z1 - 0.02, style.body]);
      boxes.push([a + 0.005, 0, z1 - 0.02, b - 0.005, 0.08, z1, DARK]);
      const units = Math.max(2, Math.floor((h - 0.3) / 0.18));
      for (let u = 0; u < units; u++) {
        const y = 0.12 + u * (h - 0.3) / units;
        boxes.push([a + 0.04, y, z1 - 0.02, b - 0.04, y + 0.12, z1 - 0.01, u % 2 ? style.panel : DARK]);
        if (u < buttons * 2) for (let k = 0; k < 3; k++) boxes.push([b - 0.1 - k * 0.04, y + 0.05, z1 - 0.01, b - 0.08 - k * 0.04, y + 0.07, z1, LIGHTS[(u + k + index) % LIGHTS.length]!]);
      }
      if (screens && h > 1.3) {
        const y = Math.min(h - 0.4, 1.3);
        boxes.push([a + 0.06, y, z1 - 0.012, b - 0.06, y + 0.28, z1 - 0.004, DARK]);
        boxes.push([a + 0.09, y + 0.03, z1 - 0.004, b - 0.09, y + 0.25, z1, SCREENS[index % SCREENS.length]!]);
      }
    }
  });
  return boxes;
}

/** The desk or rack as one mesh, centred on the origin like every primitive (the box fits it). */
export function buildConsole(p: Readonly<Record<string, number>>): EditableMesh {
  return boxesMesh(consoleBoxes(p), read(p).h);
}
