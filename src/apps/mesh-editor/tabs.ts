import type { MeshAsset } from '../../content/mesh-asset';
import { parkedInfo, type MeshEditorModel, type ParkedAsset } from './model';

/**
 * Tabs of the Meshs atelier (docs/59 § 3): several assets open at once, one edited. The model is
 * the only editor: switching tabs parks the asset being edited (its document, a shortened
 * history, its selection) and resumes the other one. Only the active tab keeps its full undo
 * history; the others keep `PARKED_STEPS` steps. No DOM: the strip is drawn by `index.ts`.
 */

/** Assets open at once: enough to edit the pieces of an assembly side by side, few enough for old PCs. */
export const MESH_TAB_LIMIT = 6;

export interface MeshTab {
  readonly key: string;
  /** Set while the tab is not the active one. */
  parked?: ParkedAsset;
  /** Last time the tab was the active one (to free the oldest unmodified tab). */
  used: number;
}

export interface MeshTabView {
  readonly key: string;
  readonly asset: MeshAsset;
  readonly dirty: boolean;
  readonly active: boolean;
  readonly bytes: number;
}

export class MeshTabs {
  private list: MeshTab[];
  private activeKey: string;
  private counter = 0;
  private clock = 0;

  constructor(private readonly model: MeshEditorModel, private readonly limit = MESH_TAB_LIMIT) {
    const first = this.make();
    this.list = [first];
    this.activeKey = first.key;
  }

  private make(): MeshTab {
    this.counter += 1;
    return { key: `tab-${this.counter}`, used: ++this.clock };
  }

  get active() { return this.activeKey; }
  get size() { return this.list.length; }
  get full() { return this.list.length >= this.limit; }

  /** The tabs in their order, with what each shows. */
  get tabs(): MeshTabView[] {
    return this.list.map(tab => {
      if (!tab.parked) return { key: tab.key, asset: this.model.asset, dirty: this.model.dirty, active: true, bytes: this.model.historyBytes };
      const info = parkedInfo(tab.parked);
      return { key: tab.key, asset: info.asset, dirty: info.dirty, active: false, bytes: info.bytes };
    });
  }

  /** Estimated bytes of every tab's history. */
  get bytes() { return this.tabs.reduce((sum, tab) => sum + tab.bytes, 0); }

  /** The tab holding asset `id`, if one does. */
  holding(id: string) { return this.tabs.find(tab => tab.asset.id === id)?.key; }

  /** An empty, unmodified asset: a tab that can take the next asset opened instead of a new one. */
  get blank() {
    return this.model.asset.nodes.length === 0 && !this.model.canUndo && !this.model.asset.published.length;
  }

  /** Makes `key` the edited tab (parks the one edited until now). */
  activate(key: string) {
    if (key === this.activeKey) return true;
    const target = this.list.find(tab => tab.key === key);
    if (!target?.parked) return false;
    const current = this.list.find(tab => tab.key === this.activeKey)!;
    current.parked = this.model.park();
    const parked = target.parked;
    delete target.parked;
    target.used = ++this.clock;
    this.activeKey = key;
    this.model.resume(parked);
    return true;
  }

  /**
   * Opens a new tab and makes it the edited one; `load` then opens its asset in the model
   * (`model.open`, `model.create`). The empty tab being edited is reused instead. At the limit, the
   * oldest unmodified tab is closed; when all are modified, nothing opens (`undefined`).
   */
  add(load: () => void): { key: string; closed?: MeshAsset } | undefined {
    if (this.blank) {
      this.model.detach();
      load();
      return { key: this.activeKey };
    }
    let closed: MeshAsset | undefined;
    if (this.full) {
      const free = this.list.filter(tab => tab.parked && !parkedInfo(tab.parked).dirty).sort((a, b) => a.used - b.used)[0];
      if (!free) return undefined;
      closed = parkedInfo(free.parked!).asset;
      this.list = this.list.filter(tab => tab !== free);
    }
    const current = this.list.find(tab => tab.key === this.activeKey)!;
    current.parked = this.model.park();
    this.model.detach();
    const tab = this.make();
    const index = this.list.indexOf(current);
    this.list.splice(index + 1, 0, tab);
    this.activeKey = tab.key;
    load();
    return { key: tab.key, ...(closed ? { closed } : {}) };
  }

  /**
   * Closes `key` (unsaved work is dropped: ask first). Closing the edited tab edits its neighbour;
   * closing the last one leaves an empty asset (`empty` is called to make it).
   */
  close(key: string, empty: () => void) {
    const index = this.list.findIndex(tab => tab.key === key);
    if (index < 0) return;
    if (key !== this.activeKey) {
      this.list.splice(index, 1);
      return;
    }
    if (this.list.length === 1) {
      this.model.detach();
      empty();
      return;
    }
    const next = this.list[index + 1] ?? this.list[index - 1]!;
    this.list.splice(index, 1);
    const parked = next.parked!;
    delete next.parked;
    next.used = ++this.clock;
    this.activeKey = next.key;
    this.model.resume(parked);
  }

  /** Moves tab `key` to `index` (drag in the strip). */
  move(key: string, index: number) {
    const from = this.list.findIndex(tab => tab.key === key);
    if (from < 0) return;
    const [tab] = this.list.splice(from, 1);
    this.list.splice(Math.max(0, Math.min(index, this.list.length)), 0, tab!);
  }
}
