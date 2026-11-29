import { openTerminal } from './terminal';
import { EngineClock, type RenderRate } from '../core/clock';
import { World } from '../runtime/world';
import { Metrics } from '../rendering/metrics';
import type { RoomModel } from '../rendering/glb';
import { View } from '../rendering/view';

const clock = new EngineClock();
const movement = new Set(['w', 'z', 'a', 'q', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright']);

export function startSession(host: HTMLElement, input: unknown, model?: RoomModel, onExit?: (id: string) => void) {
  const loadingStarted = performance.now();
  const world = input instanceof World ? input : new World(input);
  const controller = new AbortController();
  const { signal } = controller;
  const view = new View(host, world, model);
  const metrics = new Metrics();
  const pressed = new Set<string>();
  let frame = 0;
  let rate: RenderRate = 20;
  let scale = 1;
  let yaw = 0;
  let zoom = 28;
  let binoculars = false;
  let lamp = false;
  let drag: number | undefined;
  let unavailable = false;
  let nextUpdate = 0;
  let started = performance.now();
  let baselineLost = clock.lostTicks;
  const loadMs = started - loadingStarted;
  let latest: ReturnType<typeof readMetrics> | undefined;
  const trace: string[] = [];

  const unsubscribe = world.events.subscribe(({ entity, value }) => {
    trace.unshift(`${entity} · ${typeof value === 'number' ? value.toFixed(2) + ' rad' : value ? 'actif' : 'inactif'}`);
    trace.length = Math.min(trace.length, 12);
  });

  function readMetrics() {
    const { render, memory } = view.renderer.info;
    return {
      ...metrics.report(),
      targetFps: rate,
      resolution: [view.renderer.domElement.width, view.renderer.domElement.height],
      calls: render.calls,
      triangles: render.triangles,
      geometries: memory.geometries,
      textures: memory.textures,
      lostTicks: clock.lostTicks - baselineLost,
      software: view.software ?? null,
      maxTextureSize: view.textureLimit,
      room: world.room.id,
      elapsedMs: performance.now() - started,
      loadMs,
    };
  }

  const status = host.querySelector<HTMLElement>('[data-status]')!;
  const hud = host.querySelector<HTMLElement>('[data-hud]')!;
  const canvas = view.renderer.domElement;
  canvas.tabIndex = 0;
  let terminal: HTMLDialogElement | undefined;
  function suspend() {
    pressed.clear();
    cancelAnimationFrame(frame);
    clock.pause();
    metrics.reset();
  }
  function run() {
    if (!document.hidden && !unavailable) frame = requestAnimationFrame(loop);
  }
  function loop(time: number) {
    const render = clock.advance(time, rate, seconds => {
      const held = (...keys: string[]) => Number(keys.some(key => pressed.has(key)));
      const x = held('d', 'arrowright') - held('a', 'q', 'arrowleft');
      const z = held('s', 'arrowdown') - held('w', 'z', 'arrowup');
      world.step(x * Math.cos(yaw) + z * Math.sin(yaw), z * Math.cos(yaw) - x * Math.sin(yaw), seconds);
    });
    if (render) {
      const begin = performance.now();
      view.draw(world, yaw, binoculars ? zoom : 52, scale, clock.ticks, lamp);
      metrics.record(time, performance.now() - begin);
      const target = world.nearestInteractable();
      const cargo = world.carriedCount > 1 ? ` · ${world.carriedCount} modules transportés`
        : world.carriedCount === 1 ? ' · Module transporté' : '';
      const locked = target?.mechanism?.type === 'exit' && !world.canExit(target);
      const prompt = (target ? (locked ? `${target.label} · verrouillé` : `E · ${target.label}`) : '') + cargo;
      if (status.textContent !== prompt) status.textContent = prompt;
      if (time >= nextUpdate) {
        latest = readMetrics();
        const count = latest.fps?.toFixed(1) ?? '…';
        hud.textContent = `${count} FPS · ${latest.calls} appels${latest.software ? ' · rendu logiciel' : ''}`;
        host.dispatchEvent(new CustomEvent('diagnostic'));
        nextUpdate = time + 500;
      }
    }
    run();
  }

  document.addEventListener('visibilitychange', () => { suspend(); run(); }, { signal });
  window.addEventListener('blur', () => pressed.clear(), { signal });
  window.addEventListener('keyup', event => pressed.delete(event.key.toLowerCase()), { signal });
  window.addEventListener('keydown', event => {
    if (event.target !== document.body && event.target !== canvas) return;
    const key = event.key.toLowerCase();
    if (movement.has(key)) {
      event.preventDefault();
      pressed.add(key);
    }
    if (key === 'escape') binoculars = false;
    if (key === 'e' && !event.repeat) {
      const entity = world.nearestInteractable();
      if (entity?.mechanism?.type === 'exit') {
        if (world.canExit(entity)) onExit?.(entity.id);
      } else if (entity?.mechanism?.type === 'terminal') {
        pressed.clear();
        terminal = openTerminal(host, canvas, world, entity);
      } else if (entity) world.interact(entity.id);
    }
    if (key === 'f' && !event.repeat) lamp = !lamp;
    if (key === 'b' && !event.repeat) binoculars = !binoculars;
  }, { signal });
  canvas.addEventListener('pointerdown', event => {
    canvas.focus();
    if (event.button !== 0) return;
    drag = event.clientX;
    canvas.setPointerCapture(event.pointerId);
  }, { signal });
  canvas.addEventListener('pointermove', event => {
    if (drag === undefined) return;
    yaw -= (event.clientX - drag) * 0.007;
    drag = event.clientX;
  }, { signal });
  canvas.addEventListener('lostpointercapture', () => { drag = undefined; }, { signal });
  canvas.addEventListener('contextmenu', event => {
    event.preventDefault();
    binoculars = !binoculars;
  }, { signal });
  canvas.addEventListener('wheel', event => {
    if (!binoculars) return;
    event.preventDefault();
    zoom = Math.max(12, Math.min(38, zoom + Math.sign(event.deltaY) * 2));
  }, { signal, passive: false });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    unavailable = true;
    suspend();
    status.textContent = 'Contexte WebGL perdu. En attente de restauration.';
  }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    unavailable = false;
    view.invalidateShadows();
    run();
  }, { signal });

  clock.pause();
  run();

  return {
    world, trace,
    get diagnostics() { return latest; },
    setProfile(profile: string) {
      rate = profile === 'fluid' ? 30 : 20;
      scale = profile === 'eco' ? 0.65 : 1;
      metrics.reset();
      started = performance.now();
      baselineLost = clock.lostTicks;
      latest = undefined;
    },
    dispose() {
      terminal?.remove();
      unsubscribe();
      controller.abort();
      suspend();
      view.dispose();
    },
  };
}
