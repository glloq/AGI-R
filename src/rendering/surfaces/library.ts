import { MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import { finishDefaults, surfaceMaterials, type ProceduralMaterialId } from '../../content/surface-materials';
import { paintMissing, paintSurface } from './procedural';
import { parseMaterialKey } from './geometry';
import { patchTones } from '../bd-tones';
import { patchFeet } from '../ink-feet';

/** Supplies imported textures (E4). Returning undefined keeps the visible fallback. */
export type TextureSource = (id: string) => Promise<CanvasImageSource | undefined>;


/**
 * One material per surface id, shared by every face and batch that uses it (tints are vertex
 * colours). Imported textures start with a visible fallback and swap their image once loaded:
 * the material keeps a map throughout, so the swap never recompiles a shader.
 */
export class SurfaceLibrary {
  private readonly materials = new Map<string, MeshStandardMaterial>();
  private readonly textures = new Set<Texture>();
  private readonly pictures = new Map<string, Texture>();
  private readonly loading = new Set<Promise<void>>();
  private disposed = false;

  constructor(private readonly source?: TextureSource, private readonly resolution = 256, private readonly onChange?: () => void) {}

  /** Material for a surface key (`id` or `id|roughness|emission`); textures are shared per id. */
  material(key: string) {
    let material = this.materials.get(key);
    if (material) return material;
    const { material: id, roughness: rough, emission, metalness: metal } = parseMaterialKey(key);
    const defaults = finishDefaults(id);
    const texture = this.texture(id);
    material = new MeshStandardMaterial({
      map: texture, vertexColors: true,
      roughness: rough ?? defaults.roughness,
      metalness: metal ?? defaults.metalness,
      ...(emission ? { emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: emission } : {}),
    });
    material.name = `surface:${key}`;
    // Flat tones of the comic look on walls, floors and ceilings, like on the objects (ADR 0135).
    patchTones(material);
    patchFeet(material);
    this.materials.set(key, material);
    return material;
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
  draw(id: string, use: (image: CanvasImageSource) => void) {
    const load = this.source?.(id).then(image => {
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
    for (const material of this.materials.values()) material.dispose();
    for (const texture of this.textures) texture.dispose();
    this.materials.clear();
    this.textures.clear();
    this.pictures.clear();
  }
}
