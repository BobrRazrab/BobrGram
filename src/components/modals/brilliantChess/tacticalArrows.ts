export type TacticalArrow = {
  id: number;
  from: number;
  to: number;
  danger: boolean;
};

export type BoardRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type ArrowGeometry = {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  length: number;
  angle: number;
};

/** Squares use a8=0 … h1=63; 63-square rotates the board by 180 degrees. */
export const toDisplaySquare = (square: number, flipBoard: boolean): number => (
  flipBoard ? 63 - square : square
);

export const getSquareCenter = (square: number, flipBoard: boolean) => {
  const display = toDisplaySquare(square, flipBoard);
  return {
    x: (display % 8 + 0.5) * 12.5,
    y: (Math.floor(display / 8) + 0.5) * 12.5,
  };
};

export function getArrowGeometry(
  from: number,
  to: number,
  flipBoard: boolean,
): ArrowGeometry | undefined {
  if (from === to) {
    return undefined;
  }
  const start = getSquareCenter(from, flipBoard);
  const end = getSquareCenter(to, flipBoard);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  return {
    fromX: start.x,
    fromY: start.y,
    toX: end.x,
    toY: end.y,
    length: Math.hypot(dx, dy),
    angle: Math.atan2(dy, dx) * 180 / Math.PI,
  };
}

/** Converts a pointer position to a board square, including flipped boards. */
export function getSquareFromPoint(
  clientX: number,
  clientY: number,
  rect: BoardRect,
  flipBoard: boolean,
): number | undefined {
  if (rect.width <= 0 || rect.height <= 0
    || clientX < rect.left || clientY < rect.top
    || clientX >= rect.left + rect.width || clientY >= rect.top + rect.height) {
    return undefined;
  }
  const col = Math.floor((clientX - rect.left) / rect.width * 8);
  const row = Math.floor((clientY - rect.top) / rect.height * 8);
  const displaySquare = row * 8 + col;
  return toDisplaySquare(displaySquare, flipBoard);
}
