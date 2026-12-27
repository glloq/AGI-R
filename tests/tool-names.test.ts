// FINITION-1 (docs/190) : un objet posé depuis « Outils » porte le nom lu sur sa vignette.
import { describe, expect, it } from 'vitest';
import { toolName } from '../src/content/equipment';

describe('nom d’un objet posé depuis une vignette (FINITION-1)', () => {
  it('prend les mots de la vignette quand l’objet s’appelait autrement', () => {
    expect(toolName('push-block', 'Bloc poussable')).toBe('Caisse à pousser');
    expect(toolName('kit:wall-button', 'Bouton poussoir mural')).toBe('Bouton mural');
    expect(toolName('zone', 'Zone de déclenchement')).toBe('Zone de détection');
  });

  it('garde le nom de l’objet quand la vignette le raccourcit ou le précise', () => {
    expect(toolName('poster-alert', 'Affiche d’alerte')).toBe('Affiche d’alerte');
    expect(toolName('module', 'Module d’énergie')).toBe('Module d’énergie');
    expect(toolName('exit', 'Fin du niveau')).toBe('Fin du niveau');
  });

  it('ne change rien à ce qui n’est pas une vignette d’outil', () => {
    expect(toolName('block', 'Bloc')).toBe('Bloc');
  });
});
