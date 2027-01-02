import { defaultGrain, grainForSurface } from '../../content/material-grain';
import { GrainTextures } from '../material-grain';
import { MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import { finishDefaults, surfaceMaterials, type ProceduralMaterialId } from '../../content/surface-materials';
import { paintMissing, paintSurface } from './procedural';
import { patchWallWear, showWallWear } from './wall-wear';
import { patchFeet } from '../ink-feet';
import { patchMapRelief, pilotReliefApplies } from './relief-pilot';
import { previewSurfaceDepth, previewSurfaceGrain } from './surface-preview';
import { applyReflectivity } from './reflectivity';
import { patchGrainLite, showGrainLite } from './grain-lite';
import { defaultTile, parseMaterialKey } from './geometry';

/** Bump strength of a full relief (MS-5): the pattern's light and dark read as raised and sunk. */
export const RELIEF_DEPTH = 3;

/** Supplies imported textures (E4), `small` when a poster of the atlas is enough. Returning undefined keeps the visible fallback. */
export type TextureSource = (id: string, small?: boolean) => Promise<CanvasImageSource | undefined>;


/** Floors whose pattern blurs into a smear in the distance, seen from R-01's height. */
const SHARP_FLOORS = new Set(['tiles', 'wood', 'checker', 'carpet', 'carpet-tiles', 'grating', 'tread-plate', 'perforated', 'marble']);
/** Anisotropic filtering of these floors in Normal and Qualité (GRAPHISME-2, docs/257); 1 in Éco. */
const SHARPNESS = 4;

/**
 * One material per surface id, shared by every face and batch that uses it (tints are vertex
 * colours). Imported textures start with a visible fallback and swap their image once loaded:
 * the material keeps a map throughout, so the swap never recompiles a shader.
 */
export class SurfaceLibrary {
  readonly grains = new GrainTextures();
  private readonly materials = new Map<string, MeshStandardMaterial>();
  private readonly textures = new Set<Texture>();
  private readonly pictures = new Map<string, Texture>();
  private readonly loading = new Set<Promise<void>>();
  private disposed = false;
  /** Materials with a relief (MS-5) and how deep: shown in Normal and Qualité, flat in Éco. */
  private readonly reliefs = new Map<MeshStandardMaterial, number>();
  private reliefOn = true;
  /** Materials with the light default grain (grain-lite.ts): shown with the relief, off in Éco. */
  private readonly liteGrains = new Set<MeshStandardMaterial>();
  /** Materials whose walls are a little worn (wall-wear.ts): with the relief too. */
  private readonly worn = new Set<MeshStandardMaterial>();

  constructor(private readonly source?: TextureSource, private readonly resolution = 256, private readonly onChange?: () => void, private readonly reliefPilot = false, private readonly preview = { grain: false, smoothLight: false }) {}

  /** Material for a surface key (`id` or `id|roughness|emission`); textures are shared per id. */
  material(key: string) {
    let material = this.materials.get(key);
    if (material) return material;
    const { material: id, roughness: rough, emission, metalness: metal, relief, grain } = parseMaterialKey(key);
    const defaults = finishDefaults(id);
    const texture = this.texture(id);
    material = new MeshStandardMaterial({
      map: texture, vertexColors: true,
      roughness: rough ?? defaults.roughness,
      ...(emission ? { emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: emission } : {}),
    });
    const level = previewSurfaceGrain(grain, this.preview.grain);
    // Grain changes the lit surface, never the emissive map. Protect imported images by
    // accepting only the known procedural recipes, not by dropping the author's grain on glow.
    const grainPattern = level && level !== 'off' ? grainForSurface(id) : undefined;
    if (grainPattern && level) this.grains.apply(material, { ...defaultGrain(grainPattern), level });
    else if (level === undefined && !emission && !relief) {
      // No grain chosen (« Aucun » is a choice): the light default grain, so no face looks glossy.
      const pattern = grainForSurface(id);
      if (pattern) {
        patchGrainLite(material, this.grains.texture(pattern), defaultTile(id));
        showGrainLite(material, this.reliefOn);
        this.liteGrains.add(material);
      }
    }
    const depth = previewSurfaceDepth(relief, this.preview.grain && !emission, this.reliefPilot);
    if (depth && pilotReliefApplies(this.reliefPilot, id, depth, emission)) {
      patchMapRelief(material, depth * 0.075);
    } else if (relief && !grainPattern) {
      this.reliefs.set(material, relief);
      this.shapeRelief(material, relief);
    }
    // « Reflectivity » (saved as `metalness`): the face keeps its colour, its highlight grows.
    applyReflectivity(material, metal ?? defaults.metalness);
    material.name = `surface:${key}`;
    // No flat tones on walls, floors and ceilings (LUMIERE-3, docs/170, ADR 0242): on a large plain
    // face each step of the light draws a ring round its lamp. The objects keep them (bd-tones.ts).
    patchFeet(material, true);
    if (!emission) {
      patchWallWear(material);
      showWallWear(material, this.reliefOn);
      this.worn.add(material);
    }
    this.materials.set(key, material);
    return material;
  }

  /**
   * Relief of the surfaces (MS-5): on in the full look (Normal, Qualité), off in Éco. The painted
   * pattern is its own bump map: no image more, only the materials that ask for it change. The light
   * default grain follows it (one texture read per pixel spared in Éco), and so do the sharp floors.
   */
  setRelief(on: boolean) {
    if (on === this.reliefOn) return;
    this.reliefOn = on;
    for (const [material, relief] of this.reliefs) this.shapeRelief(material, relief);
    for (const material of this.liteGrains) showGrainLite(material, on);
    for (const material of this.worn) showWallWear(material, on);
    for (const [id, texture] of this.pictures) {
      if (!SHARP_FLOORS.has(id)) continue;
      texture.anisotropy = on ? SHARPNESS : 1;
      // The filtering is set when the picture goes to the GPU: once more, on the player's own choice.
      texture.needsUpdate = true;
    }
  }

  get relief() {
    return this.reliefOn;
  }

  private shapeRelief(material: MeshStandardMaterial, relief: number) {
    const bump = this.reliefOn ? material.map : null;
    if (material.bumpMap === bump) return;
    material.bumpMap = bump;
    material.bumpScale = relief * RELIEF_DEPTH;
    material.needsUpdate = true;
  }

  /** The picture of a surface id (imported textures for markings share it with surfaces). */
  texture(id: string): Texture {
    let texture = this.pictures.get(id);
    if (texture) return texture;
    const procedural = Object.hasOwn(surfaceMaterials, id) ? id as ProceduralMaterialId : undefined;
    texture = new Texture(procedural ? paintSurface(procedural, this.resolution) : paintMissing());
    texture.needsUpdate = true;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.colorSpace = SRGBColorSpace;
    if (this.reliefOn && SHARP_FLOORS.has(id)) texture.anisotropy = SHARPNESS;
    this.textures.add(texture);
    this.pictures.set(id, texture);
    if (!procedural) {
      this.draw(id, image => {
        // The GPU storage was allocated at the fallback size: release it so the picture is
        // uploaded at its own size (same Texture object, so no material recompiles).
        texture!.dispose();
        texture!.image = image;
        texture!.needsUpdate = true;
      });
    }
    return texture;
  }

  get count() {
    return this.materials.size;
  }

  /** Hands an imported picture, once loaded, to `use` (posters of the shared atlas); none without a source. */
  draw(id: string, use: (image: CanvasImageSource) => void, small = false) {
    const load = this.source?.(id, small).then(image => {
      if (!image || this.disposed) return;
      use(image);
      this.onChange?.();
    }).catch(() => undefined).finally(() => this.loading.delete(load!));
    if (load) this.loading.add(load);
  }

  /** Settles once every imported picture asked so far is loaded (or kept as its fallback). */
  async ready() {
    while (this.loading.size) await Promise.all([...this.loading]);
  }

  dispose() {
    this.disposed = true;
    this.reliefs.clear();
    this.liteGrains.clear();
    this.grains.dispose();
    for (const material of this.materials.values()) material.dispose();
    for (const texture of this.textures) texture.dispose();
    this.materials.clear();
    this.textures.clear();
    this.pictures.clear();
  }
}
