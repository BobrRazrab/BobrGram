import { describe, expect, it } from 'vitest';

import {
  getArrowGeometry,
  getSquareCenter,
  getSquareFromPoint,
  toDisplaySquare,
} from './tacticalArrows';

describe('tactical arrow geometry', () => {
  it('rotates square coordinates when the board is flipped', () => {
    expect(toDisplaySquare(0, true)).toBe(63);
    expect(toDisplaySquare(63, true)).toBe(0);
    expect(getSquareCenter(0, false)).toEqual({ x: 6.25, y: 6.25 });
    expect(getSquareCenter(0, true)).toEqual({ x: 93.75, y: 93.75 });
    expect(getSquareCenter(63, true)).toEqual({ x: 6.25, y: 6.25 });
  });

  it('builds arrow endpoints from cell centers', () => {
    const geometry = getArrowGeometry(0, 63, false);
    expect(geometry).toMatchObject({
      fromX: 6.25,
      fromY: 6.25,
      toX: 93.75,
      toY: 93.75,
    });
    expect(getArrowGeometry(4, 4, false)).toBeUndefined();
  });

  it('maps pointer coordinates to squares in both orientations', () => {
    const rect = {
      left: 100,
      top: 50,
      width: 800,
      height: 800,
    };
    expect(getSquareFromPoint(100, 50, rect, false)).toBe(0);
    expect(getSquareFromPoint(100, 50, rect, true)).toBe(63);
    expect(getSquareFromPoint(899, 849, rect, true)).toBe(0);
    expect(getSquareFromPoint(99, 50, rect, false)).toBeUndefined();
    expect(getSquareFromPoint(100, 850, rect, false)).toBeUndefined();
  });
});
