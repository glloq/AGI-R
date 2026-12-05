/**
 * Shadow maps while R-01 pushes a block (ADR 0083, « astuce 4 »). A pushed block that casts a
 * shadow would redraw every shadow map at each frame of the push: the costliest part of a push on
 * an old GPU. Its map is redrawn at most every PERIOD seconds of simulation while it slides, and
 * always on the first frame after it stops: the shadow at rest is exact, never left behind. The
 * block's soft contact shadow follows it at every frame meanwhile (contact-shadows.ts). Play only:
 * the editor redraws at once. Pure: no GPU, no clock of its own.
 */
export class PushedShadows {
  /** Shortest time between two redraws caused by a sliding block (s of simulation): 5 per second. */
  static readonly PERIOD = 0.2;
  private pending = false;
  private moved = false;
  private last = -Infinity;

  /** A pushed block that casts a shadow moved in this frame. */
  slid() {
    this.pending = true;
    this.moved = true;
  }

  /**
   * Once per frame, before the shadow maps are planned: whether they must be redrawn for the pushed
   * blocks. `dirty`: they are redrawn anyway in this frame (the blocks are drawn where they are).
   * `waiting` is true when a redraw is still owed: the caller asks for another frame.
   */
  due(seconds: number, dirty: boolean): { redraw: boolean; waiting: boolean } {
    const moved = this.moved;
    this.moved = false;
    if (!this.pending) return { redraw: false, waiting: false };
    if (dirty || !moved || seconds - this.last >= PushedShadows.PERIOD - 1e-9) {
      this.pending = false;
      this.last = seconds;
      return { redraw: true, waiting: false };
    }
    return { redraw: false, waiting: true };
  }
}
