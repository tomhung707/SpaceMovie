export type Pixel = [number, number];
export type PixelBrush = {
  poly: (points: Pixel[], color: string) => void;
  rect: (x: number, y: number, width: number, height: number, color: string) => void;
};
export type Sleeve = { ink: string; shadow: string; cloth: string; rim: string; skin: string; light: string };

function strip(from: Pixel, to: Pixel, start: number, end: number): Pixel[] {
  const dx = to[0]-from[0], dy = to[1]-from[1];
  const length = Math.hypot(dx,dy) || 1;
  const x = -dy/length, y = dx/length;
  return [[from[0]+x*start,from[1]+y*start],[to[0]+x*end,to[1]+y*end],
    [to[0]-x*end,to[1]-y*end],[from[0]-x*start,from[1]-y*start]];
}

export function drawPixelArm(brush: PixelBrush, shoulder: Pixel, hand: Pixel, palette: Sleeve, facing: number, rolledSleeve = false) {
  const { poly, rect } = brush;
  const { ink, shadow, cloth, rim, skin, light } = palette;
  const elbow: Pixel = [shoulder[0]*.53+hand[0]*.47-facing, shoulder[1]*.53+hand[1]*.47+3];
  poly(strip(shoulder,elbow,5.4,4.5),ink);
  poly(strip(elbow,hand,4.5,3.2),ink);
  rect(elbow[0]-3.5,elbow[1]-3.5,7,7,ink);
  poly(strip(shoulder,elbow,4,3.2),shadow);
  poly(strip(elbow,hand,3.2,2),rolledSleeve ? skin : shadow);
  rect(elbow[0]-2.5,elbow[1]-2.5,5,5,shadow);
  const raised = ([x,y]: Pixel): Pixel => [x-.6,y-1.4];
  poly(strip(raised(shoulder),raised(elbow),2.5,2),cloth);
  poly(strip(raised(elbow),raised(hand),2,1.35),rolledSleeve ? light : cloth);
  rect(elbow[0]-1.5,elbow[1]-2.8,3.5,1.3,rim);
  const [x,y] = hand;
  poly([[x-2,y-3.4],[x+2.4,y-3.4],[x+3.6,y-.8],[x+3.6,y+2],[x+1.8,y+3.6],
    [x-2.5,y+3.6],[x-3.6,y+1.2],[x-3.6,y-1.6]],ink);
  rect(x-2,y-1.8,4.6,3.8,skin);
  rect(x-.7,y-1.8,2.6,1.25,light);
}
