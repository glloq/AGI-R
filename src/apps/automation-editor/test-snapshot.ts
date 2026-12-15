import { capabilityLabels, capabilityRefusal } from '../../content/level-settings';
import { robotModeLabels } from '../../content/robot-modes';
import type { World } from '../../runtime/world';
import { button, el } from './reaction-dom';

const value = (item: boolean | number | undefined) => item === undefined ? 'inconnu'
  : typeof item === 'number' ? item.toLocaleString('fr', { maximumSignificantDigits: 10 }) : item ? 'oui' : 'non';

/** A reading, not an observer. The simulation owns progress, controls and permissions. */
export function testSnapshot(root: HTMLElement, world: World, chosen?: string) {
  const box = el('dialog', { 'aria-label': 'Instantané du test', class: 'auto-snapshot' });
  const body = el('div');
  const label = (id: string) => world.room.entities.find(item => item.id === id)?.label ??
    world.room.memories?.find(item => item.id === id)?.label ?? id;
  const read = (id: string) => value(world.signalValue(id)) + (world.forcedSignals.has(id) ? ' · forcé' : '');
  function sample() {
    const progress = world.objectiveProgress;
    const steps = world.room.objectives?.steps ?? [];
    const lock = { none: 'aucun', move: 'déplacement', all: 'total' }[world.controlLock];
    const sources = [world.capsules.starting && 'capsule', world.animation?.cinematic?.lock && world.animation.cinematic.lock !== 'none' && 'cinématique',
      world.reactions?.lock && 'réaction'].filter(Boolean);
    const battery = world.body.charge === null ? 'sans règle' : Math.round(world.body.level * 100) + ' %';
    const acquired = new Set(world.installed);
    body.replaceChildren(el('p', { text: 'R-01 · ' + robotModeLabels[world.body.mode] + ' · Batterie ' + battery }),
      el('p', { text: 'Verrou de contrôle · ' + lock + (sources.length ? ' · ' + sources.join(', ') : '') }));
    if (chosen) {
      body.append(el('h4', { text: label(chosen) + ' · signal ' + read(chosen) }));
      for (const link of world.room.links) if (link.to === chosen) {
        body.append(el('p', { text: 'Commande ' + link.input + ' ← ' + label(link.from) + ' · ' + read(link.from) }));
      }
    }
    const objectives = el('ol');
    steps.forEach((step, index) => {
      const proven = !progress ? 'inconnu' : progress.proven.includes(index) ? 'validé' : 'non validé';
      const expected = value(step.expected) + (step.tolerance !== undefined ? ' ± ' + value(step.tolerance) : '');
      objectives.append(el('li', { 'data-goal-read': step.id, text: (step.label ?? step.id) + ' · ' + proven + ' · ' + label(step.signal) +
        ' · attendu ' + expected + ' · lu ' + read(step.signal) }));
    });
    const caps = el('ul');
    for (const { id, status } of world.capabilities.views()) {
      const availability = status === 'ready' ? capabilityLabels[id] + ' · disponible' : capabilityRefusal(id, status);
      caps.append(el('li', { 'data-cap-read': id, text: availability + (acquired.has(id) ? ' · installé pendant la visite' : '') +
        (world.capabilities.isKnown(id) ? ' · connu' : ' · non révélé') + (world.capabilities.isActive(id) ? ' · actif' : '') }));
    }
    body.append(el('h4', { text: 'Objectifs · ' + steps.length }), objectives,
      el('h4', { text: 'Capacités' }), caps, el('h4', { text: 'Forçages · ' + world.forcedSignals.size }));
    for (const [id, forced] of world.forcedSignals) body.append(el('p', { text: label(id) + ' · ' + value(forced) }));
  }
  box.append(el('h3', { text: 'Instantané du test' }), el('p', { text: 'Lecture ponctuelle. Le test garde sa vitesse et son état de pause.' }),
    el('div', { class: 'sheet-bar' }, button('Actualiser', {}, sample), button('Fermer', {}, () => box.close())), body);
  sample();
  root.append(box);
  box.onclose = () => box.remove();
  box.showModal();
}
