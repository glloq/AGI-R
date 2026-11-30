import { MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import { surfaceMaterials, type ProceduralMaterialId } from '../../content/surface-materials';
import { paintMissing, paintSurface } from './procedural';

/** Supplies imported textures (E4). Returning undefined keeps the visible fallback. */
export type TextureSource = (id: string) => Promise<CanvasImageSource | undefined>;

const roughness: Partial<Record<ProceduralMaterialId, number>> = { 'brushed-metal': 0.45, 'tread-plate': 0.5, tiles: 0.55 };
const metalness: Partial<Record<ProceduralMaterialId, number>> = { 'brushed-metal': 0.6, 'tread-plate': 0.5, grating: 0.4 };

/**
 * One material per surface id, shared by every face and batch that uses it (tints are vertex
 * colours). Imported textures start with a visible fallback and swap their image once loaded:
 * the material keeps a map throughout, so the swap never recompiles a shader.
 */
export class SurfaceLibrary {
  private readonly materials = new Map<string, MeshStandardMaterial>();
  private readonly textures = new Set<Texture>();
  private disposed = false;

  constructor(private readonly source?: TextureSource, private readonly resolution = 256, private readonly onChange?: () => void) {}

  material(id: string) {
    let material = this.materials.get(id);
    if (material) return material;
    const procedural = Object.hasOwn(surfaceMaterials, id) ? id as ProceduralMaterialId : undefined;
    const texture: Texture = new Texture(procedural ? paintSurface(procedural, this.resolution) : paintMissing());
    texture.needsUpdate = true;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.colorSpace = SRGBColorSpace;
    this.textures.add(texture);
    material = new MeshStandardMaterial({
      map: texture, vertexColors: true,
      roughness: procedural ? roughness[procedural] ?? 0.85 : 0.8,
      metalness: procedural ? metalness[procedural] ?? 0.05 : 0.05,
    });
    material.name = `surface:${id}`;
    this.materials.set(id, material);
    if (!procedural && this.source) {
      void this.source(id).then(image => {
        if (!image || this.disposed) return;
        texture.image = image;
        texture.needsUpdate = true;
        this.onChange?.();
      }).catch(() => undefined);
    }
    return material;
  }

  /** The picture of a surface id (imported textures for markings share it with surfaces). */
  texture(id: string): Texture {
    return this.material(id).map!;
  }

  get count() {
    return this.materials.size;
  }

  dispose() {
    this.disposed = true;
    for (const material of this.materials.values()) material.dispose();
    for (const texture of this.textures) texture.dispose();
    this.materials.clear();
    this.textures.clear();
  }
}
