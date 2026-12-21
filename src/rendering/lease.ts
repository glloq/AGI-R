import { Color, Euler, Material, Mesh, Texture, Vector2, type BufferGeometry, type Object3D } from 'three';

type Disposable = { dispose(): void };

const SKIPPED = new Set(['uuid', 'id', 'name', 'version', 'userData', 'onBeforeCompile', 'onBuild', 'onBeforeRender', 'customProgramCacheKey']);

/**
 * What a plain material looks like, as a key: two materials with the same key draw the same
 * thing (colours are in the vertices of the kit and of the Meshs assets; a material only shades).
 * Undefined when the material cannot be compared safely: a patched shader (its uniforms may be
 * driven from outside), a shader material, clipping planes or any other object field.
 */
export function materialSignature(material: Material): string | undefined {
  if (material.onBeforeCompile !== Material.prototype.onBeforeCompile) return undefined;
  if ('uniforms' in material) return undefined;
  const parts: string[] = [material.type];
  for (const [key, value] of Object.entries(material)) {
    if (SKIPPED.has(key) || key.startsWith('_listeners') || typeof value === 'function' || value === undefined) continue;
    if (value === null || typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') parts.push(`${key}=${value}`);
    else if (value instanceof Color) parts.push(`${key}=${value.getHexString()}`);
    else if (value instanceof Texture) parts.push(`${key}=${value.uuid}`);
    else if (value instanceof Vector2) parts.push(`${key}=${value.x},${value.y}`);
    else if (value instanceof Euler) parts.push(`${key}=${value.x},${value.y},${value.z},${value.order}`);
    else if (key === 'defines') parts.push(`${key}=${JSON.stringify(value)}`);
    else return undefined;
  }
  let user: string;
  // The grain zone only picks a template's variant before the lease (imported-model.ts): not a look.
  const userData = { ...material.userData as Record<string, unknown> };
  delete userData.agirGrainZone;
  try { user = JSON.stringify(userData); } catch { return undefined; }
  return `${parts.join('|')}|user=${user}`;
}

/**
 * Gives a view its own copies of resources shared across sessions (R-01 template, kit pack).
 * A WebGLRenderer registers a `dispose` listener on every geometry, material and texture it
 * uploads; on a long-lived shared resource that listener would keep every past renderer and its
 * canvas alive. Disposing the copies with the view detaches those listeners.
 */
export class ResourceLease {
  private readonly copies = new Map<object, Disposable>();
  /** Identical materials of different sources (two Meshs assets with the same zone) share one copy. */
  private readonly alike = new Map<string, Material>();

  private geometry(source: BufferGeometry) {
    let copy = this.copies.get(source) as BufferGeometry | undefined;
    if (!copy) this.copies.set(source, copy = source.clone());
    return copy;
  }

  private texture(source: Texture) {
    let copy = this.copies.get(source) as Texture | undefined;
    if (!copy) this.copies.set(source, copy = source.clone());
    return copy;
  }

  private material(source: Material) {
    let copy = this.copies.get(source) as Material | undefined;
    if (copy) return copy;
    const signature = materialSignature(source);
    copy = signature === undefined ? undefined : this.alike.get(signature);
    if (!copy) {
      copy = source.clone();
      const record = copy as unknown as Record<string, unknown>;
      for (const [key, value] of Object.entries(record)) if (value instanceof Texture) record[key] = this.texture(value);
      if (signature !== undefined) this.alike.set(signature, copy);
    }
    this.copies.set(source, copy);
    return copy;
  }

  adopt(root: Object3D) {
    root.traverse(node => {
      if (!(node instanceof Mesh)) return;
      node.geometry = this.geometry(node.geometry);
      node.material = Array.isArray(node.material)
        ? node.material.map(material => this.material(material))
        : this.material(node.material);
    });
    return root;
  }

  dispose() {
    for (const copy of new Set(this.copies.values())) copy.dispose();
    this.copies.clear();
    this.alike.clear();
  }
}
