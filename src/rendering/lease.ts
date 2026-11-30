import { Mesh, Texture, type BufferGeometry, type Material, type Object3D } from 'three';

type Disposable = { dispose(): void };

/**
 * Gives a view its own copies of resources shared across sessions (R-01 template, kit pack).
 * A WebGLRenderer registers a `dispose` listener on every geometry, material and texture it
 * uploads; on a long-lived shared resource that listener would keep every past renderer and its
 * canvas alive. Disposing the copies with the view detaches those listeners.
 */
export class ResourceLease {
  private readonly copies = new Map<object, Disposable>();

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
    if (!copy) {
      copy = source.clone();
      const record = copy as unknown as Record<string, unknown>;
      for (const [key, value] of Object.entries(record)) if (value instanceof Texture) record[key] = this.texture(value);
      this.copies.set(source, copy);
    }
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
    for (const copy of this.copies.values()) copy.dispose();
    this.copies.clear();
  }
}
