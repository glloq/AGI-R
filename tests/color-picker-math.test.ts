// Conversions du sélecteur de couleur du Lab (src/apps/color-picker) : un #rrggbb fait l'aller-retour
// par la roue (HSV) sans changer ; ce qui est collé dans « Valeurs » est lu sous toutes ses formes.
import { describe, expect, it } from 'vitest';
import { hexToRgb, hslToHsv, hsvToHsl, hsvToRgb, parseColor, rgbToHex, rgbToHsv } from '../src/apps/color-picker/color-math';

describe('sélecteur de couleur : conversions', () => {
  it('un #rrggbb fait l’aller-retour par la roue sans changer (toutes les couleurs d’un pas de 7)', () => {
    for (let r = 0; r < 256; r += 7) for (let g = 0; g < 256; g += 7) for (let b = 0; b < 256; b += 7) {
      const hex = rgbToHex({ r, g, b });
      expect(rgbToHex(hsvToRgb(rgbToHsv(hexToRgb(hex)!)))).toBe(hex);
    }
  });

  it('HSL et HSV se répondent', () => {
    for (const hsv of [{ h: 30, s: 1, v: 1 }, { h: 200, s: 0.4, v: 0.6 }, { h: 0, s: 0, v: 0.5 }]) {
      const back = hslToHsv(hsvToHsl(hsv));
      expect(back.h).toBeCloseTo(hsv.h);
      expect(back.s).toBeCloseTo(hsv.s);
      expect(back.v).toBeCloseTo(hsv.v);
    }
    expect(hsvToHsl({ h: 120, s: 1, v: 1 })).toEqual({ h: 120, s: 1, l: 0.5 });
  });

  it('lit les formes collées dans « Valeurs »', () => {
    expect(parseColor('#F80')).toBe('#ff8800');
    expect(parseColor('ff8800')).toBe('#ff8800');
    expect(parseColor('rgb(255, 136, 0)')).toBe('#ff8800');
    expect(parseColor('255 136 0')).toBe('#ff8800');
    expect(parseColor('255,136,0')).toBe('#ff8800');
    expect(parseColor('hsl(32, 100%, 50%)')).toBe('#ff8800');
    expect(parseColor('hsv(32, 100%, 100%)')).toBe('#ff8800');
    expect(parseColor('1 0.5 0')).toBe('#ff8000');
    expect(parseColor('1 1 1')).toBe('#010101');
    expect(parseColor('rouge')).toBeUndefined();
    expect(parseColor('300 0 0')).toBeUndefined();
    expect(parseColor('12 34')).toBeUndefined();
    expect(parseColor('')).toBeUndefined();
  });
});
