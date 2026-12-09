export const expressions = {
  neutral: { brows: '', mouth: 'M-22 -121Q0 -108 22 -121', open: false },
  worried: { brows: 'M-53 -174l30 -14 M23 -188l30 14', mouth: 'M-31 -111Q0 -137 31 -111', open: false },
  happy: { brows: 'M-54 -177q17 -12 33 -4 M21 -181q16 -8 33 4', mouth: 'M-37 -125Q0 -79 37 -125Z', open: true },
  surprised: { brows: 'M-51 -185q16 -12 30 -2 M21 -187q14 -10 30 2', mouth: 'M-16 -117a16 20 0 1 0 32 0a16 20 0 1 0 -32 0', open: true },
  focused: { brows: 'M-54 -176l33 9 M21 -167l33 -9', mouth: 'M-20 -116h40', open: false },
};

export function getExpression(id: string) {
  return Object.hasOwn(expressions, id) ? expressions[id as keyof typeof expressions] : expressions.neutral;
}
