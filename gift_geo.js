import { ROOM, SLOTS as SL } from "./gift_slots.js";
const MPU = 5.884;
const READ_FOV = 32, READ_FRAC = 0.33;
const CARD_W = 0.3, CARD_H = 0.21;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const nrm = (a) => sc(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
const V = { add, sub, dot, cross, sc, nrm };
const UPV = ROOM.up, PL = ROOM.planes;
const floorAt = (x, z) => (-ROOM.floorD - UPV[0] * x - UPV[2] * z) / UPV[1];
const FLOOR_Y = floorAt(0, 0);
{
}
const h2 = (n) => nrm([n[0], 0, n[2]]);
const e1 = h2(PL.L[0]), e2 = [-e1[2], 0, e1[0]];
const solve = () => {
  const a = PL.L, b = PL.B, y = FLOOR_Y;
  const r1 = -PL.L[1] - a[0][1] * y, r2 = -PL.B[1] - b[0][1] * y;
  const A = a[0][0], B = a[0][2], C = b[0][0], D = b[0][2], det = A * D - B * C;
  return [(r1 * D - B * r2) / det, y, (A * r2 - C * r1) / det];
};
const RM = { o: solve(), e1, e2, L1: PL.L[1] + PL.R[1], L2: PL.B[1] + PL.S[1], H: ROOM.ceilH + ROOM.floorD };
const EXC = [];
const kinds = ["wall", "ceil", "mini"];
function buildSlots(scr, opt = {}) {
  const slots = SL.map((s, i) => ({ kind: kinds[s[0]], wall: s[1], c: s[2], n: s[3], r: s[4], u: s[5], sz: s[6], double: false, ds: i }));
  return { slots, nWall: slots.filter((s) => s.kind === "wall").length, nGar: 0, nPile: 0, ropes: [], pins: [], nPrism: 0 };
}
const readDist = (fovDeg, aspect, frac, sz = 1) => {
  const hw = Math.tan(fovDeg * Math.PI / 360) * aspect;
  return CARD_W * sz * MPU / (2 * hw * frac);
};
const inRoomXY = (p, mg = 0.4) => {
  const d = sub(p, RM.o), a = dot(d, RM.e1) / MPU, b = dot(d, RM.e2) / MPU;
  return a >= mg && a <= RM.L1 / MPU - mg && b >= mg && b <= RM.L2 / MPU - mg;
};
const clampRoom = (p, mg = 0.4) => {
  const d = sub(p, RM.o);
  let a = dot(d, RM.e1) / MPU, b = dot(d, RM.e2) / MPU;
  a = Math.max(mg, Math.min(RM.L1 / MPU - mg, a));
  b = Math.max(mg, Math.min(RM.L2 / MPU - mg, b));
  return [RM.o[0] + (RM.e1[0] * a + RM.e2[0] * b) * MPU, p[1], RM.o[2] + (RM.e1[2] * a + RM.e2[2] * b) * MPU];
};
const yawPitch = (f, t) => ({ yaw: Math.atan2(-(t[0] - f[0]), -(t[2] - f[2])), pitch: Math.atan2(t[1] - f[1], Math.hypot(t[0] - f[0], t[2] - f[2])) });
function readPose(slot, side, aspect = 16 / 9) {
  const sz = slot.sz || 1, portrait = aspect < 1, DM = portrait ? 2 : 1.7, HV = portrait ? 1.25 : 0.75, d = DM * MPU;
  const fovAt = (p2) => 2 * Math.atan(HV * MPU / 2 / Math.max(1e-6, Math.hypot(p2[0] - slot.c[0], p2[1] - slot.c[1], p2[2] - slot.c[2]))) * 180 / Math.PI;
  if (slot.kind === "ceil" || slot.kind === "mini" && slot.wall === "C") {
    const uh = h2(slot.u), p0 = add(add(slot.c, slot.n, d * 0.82), uh, -d * 0.57);
    let p2 = p0;
    if (!inRoomXY(p2, 0.5)) p2 = clampRoom(p2, 0.5);
    const yp2 = yawPitch(p2, slot.c);
    return { pos: p2, yaw: yp2.yaw, pitch: Math.min(1.2, yp2.pitch), fov: fovAt(p2), dist: d, dir: sc(uh, -1) };
  }
  const hn = h2(slot.n), fy = floorAt(slot.c[0], slot.c[2]), eye = Math.max(1, Math.min(2.2, (slot.c[1] - fy) / MPU)) * MPU + fy;
  let p = [slot.c[0] + hn[0] * d * side, eye, slot.c[2] + hn[2] * d * side];
  if (!inRoomXY(p, 0.5)) p = clampRoom(p, 0.5);
  const yp = yawPitch(p, slot.c);
  yp.pitch = Math.max(-0.2, Math.min(0.2, yp.pitch));
  return { pos: p, yaw: yp.yaw, pitch: yp.pitch, fov: fovAt(p), dist: d, dir: hn };
}
export {
  CARD_H,
  CARD_W,
  EXC,
  FLOOR_Y,
  MPU,
  READ_FOV,
  READ_FRAC,
  RM,
  V,
  buildSlots,
  clampRoom,
  floorAt,
  inRoomXY,
  readDist,
  readPose,
  yawPitch
};
