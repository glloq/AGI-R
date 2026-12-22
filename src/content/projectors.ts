/**
 * Picture projectors (lot PROJ-1, greg 2026-12-21, docs/135): the objects of the kit that throw a
 * still image, a few images in turn, an animation or an AI's face on the surface in front of them,
 * and the canvases that catch it. Pure data shared by the schema, the Lab and the view.
 */
type Vec3 = readonly [number, number, number];

interface ProjectorModel {
  readonly label: string;
  /** Heading of the « Projecteurs » tool: where it goes. */
  readonly group: 'Au plafond' | 'Sur un meuble ou au sol' | 'Au mur';
  /** Its lens, in shares of its box (−0.5 to 0.5, front +z). */
  readonly lens: Vec3;
  /** Default aim in degrees, positive downwards. */
  readonly pitch: number;
  /** Default width of the picture (m). */
  readonly width: number;
}

export const PROJECTORS = {
  'ceiling-projector': { label: 'Vidéoprojecteur au plafond', group: 'Au plafond', lens: [0.18, -0.33, 0.47], pitch: 8, width: 2 },
  'desk-projector': { label: 'Vidéoprojecteur de salle', group: 'Sur un meuble ou au sol', lens: [0.22, 0.02, 0.5], pitch: -8, width: 1.8 },
  'pocket-projector': { label: 'Mini-projecteur', group: 'Sur un meuble ou au sol', lens: [0, 0.08, 0.5], pitch: -10, width: 1.2 },
  'carousel-projector': { label: 'Projecteur à diapositives', group: 'Sur un meuble ou au sol', lens: [0, -0.16, 0.5], pitch: -8, width: 1.6 },
  'film-projector': { label: 'Projecteur à bobines', group: 'Sur un meuble ou au sol', lens: [-0.1, -0.08, 0.5], pitch: -5, width: 2 },
  'overhead-projector': { label: 'Rétroprojecteur', group: 'Sur un meuble ou au sol', lens: [0, 0.41, 0.12], pitch: -12, width: 1.6 },
  'wall-projector': { label: 'Projecteur mural orienté au sol', group: 'Au mur', lens: [0, -0.32, 0.385], pitch: 55, width: 1.4 },
} as const satisfies Record<string, ProjectorModel>;

export type ProjectorId = keyof typeof PROJECTORS;
export const projectorIds = Object.keys(PROJECTORS) as ProjectorId[];
export const isProjector = (model: string | undefined): model is ProjectorId => model !== undefined && Object.hasOwn(PROJECTORS, model);

/** Canvases: their white area in shares of the box (centre height and depth, width, height), seen from +z. */
export const CANVASES = {
  'projection-screen': { label: 'Toile murale déroulée', centre: 0, depth: 0.02, width: 0.92, height: 0.84 },
  'tripod-canvas': { label: 'Toile sur trépied', centre: 0.16, depth: 0.016, width: 0.92, height: 0.6 },
} as const;
export type CanvasId = keyof typeof CANVASES;
export const isCanvas = (model: string | undefined): model is CanvasId => model !== undefined && Object.hasOwn(CANVASES, model);

export const pictureFormats = ['16:9', '4:3', '1:1', '3:4'] as const;
export type PictureFormat = (typeof pictureFormats)[number];
/** Width over height. */
export const formatRatio = (format: PictureFormat | undefined) => {
  const [w, h] = (format ?? '16:9').split(':').map(Number);
  return w! / h!;
};

export interface Projection {
  readonly width: number;
  /** Tilt of the lens, degrees, positive downwards. */
  readonly pitch: number;
  readonly format?: PictureFormat | undefined;
  /** `false`: the beam is not shown in the air. */
  readonly beam?: boolean | undefined;
}

/** What a new projector, or one without settings of its own, projects with. */
export const defaultProjection = (model: ProjectorId): Projection => ({ width: PROJECTORS[model].width, pitch: PROJECTORS[model].pitch });
