import { useRef, useEffect } from "react";

interface Vertex {
  x: number;
  y: number;
  ox: number;
  oy: number;
  rx: number;
  ry: number;
  u: number;
  v: number;
  grip: number;
  pinned: boolean;
}

interface Spring {
  a: number;
  b: number;
  restLength: number;
}

interface GrabbedInfo {
  idx: number;
  inf: number;
  sx: number;
  sy: number;
}

interface ActiveTouch {
  x: number;
  y: number;
  sx: number;
  sy: number;
  grabbed: GrabbedInfo[];
}

interface FurStrand {
  x: number;
  y: number;
  angle: number;
  length: number;
  curl: number;
  life: number;
  maxLife: number;
  thickness: number;
  drift: number;
  rising: boolean;
  opacity: number;
  swayAmount: number;
  swaySpeed: number;
  swayPhase: number;
  tipLift: number;
}

interface FurDimple {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

const COLS = 14;
const ROWS = 18;
const DAMPING = 0.94;
const RESTORATION = 0.032;
const STIFFNESS = 0.3;
const ITERATIONS = 3;
const RADIUS = 150;
const BREATH_SPEED = 0.0025;
const BREATH_AMT = 0.003;
const EXPAND = 2.0;

function vDist(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function isInEllipse(u: number, v: number, cu: number, cv: number, ru: number, rv: number) {
  const du = (u - cu) / ru;
  const dv = (v - cv) / rv;
  return du * du + dv * dv <= 1;
}

function isPinnedVertex(u: number, v: number): boolean {
  if (isInEllipse(u, v, 0.37, 0.50, 0.05, 0.03)) return true;
  if (isInEllipse(u, v, 0.63, 0.50, 0.05, 0.03)) return true;
  if (isInEllipse(u, v, 0.50, 0.57, 0.04, 0.03)) return true;
  if (isInEllipse(u, v, 0.50, 0.62, 0.06, 0.03)) return true;
  return false;
}

function buildMesh(x: number, y: number, w: number, h: number) {
  const vertices: Vertex[] = [];
  const springs: Spring[] = [];
  const triangles: [number, number, number][] = [];
  const stride = COLS + 1;

  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      const u = c / COLS;
      const v = r / ROWS;
      const px = x + u * w;
      const py = y + v * h;
      const pinned = isPinnedVertex(u, v);
      vertices.push({ x: px, y: py, ox: px, oy: py, rx: px, ry: py, u, v, grip: 0, pinned });
    }
  }

  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      const i = r * stride + c;
      if (c < COLS) {
        const j = i + 1;
        springs.push({ a: i, b: j, restLength: vDist(vertices[i], vertices[j]) });
      }
      if (r < ROWS) {
        const j = i + stride;
        springs.push({ a: i, b: j, restLength: vDist(vertices[i], vertices[j]) });
      }
      if (c < COLS && r < ROWS) {
        const j = i + stride + 1;
        springs.push({ a: i, b: j, restLength: vDist(vertices[i], vertices[j]) });
      }
      if (c > 0 && r < ROWS) {
        const j = i + stride - 1;
        springs.push({ a: i, b: j, restLength: vDist(vertices[i], vertices[j]) });
      }
    }
  }

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * stride + c;
      triangles.push([i, i + 1, i + stride]);
      triangles.push([i + 1, i + stride + 1, i + stride]);
    }
  }

  return { vertices, springs, triangles };
}

function stepPhysics(vertices: Vertex[], springs: Spring[], phase: number) {
  const cx = (vertices[0].rx + vertices[vertices.length - 1].rx) / 2;
  const cy = (vertices[0].ry + vertices[vertices.length - 1].ry) / 2;
  const bs = 1 + Math.sin(phase) * BREATH_AMT;

  for (const v of vertices) {
    if (v.pinned) {
      v.x = v.rx;
      v.y = v.ry;
      v.ox = v.rx;
      v.oy = v.ry;
      v.grip = 0;
      continue;
    }
    const brx = cx + (v.rx - cx) * bs;
    const bry = cy + (v.ry - cy) * bs;
    const restMul = 1 - v.grip * 0.92;
    const dampMul = v.grip > 0.1 ? 0.97 : DAMPING;
    let vx = (v.x - v.ox) * dampMul;
    let vy = (v.y - v.oy) * dampMul;
    vx += (brx - v.x) * RESTORATION * restMul;
    vy += (bry - v.y) * RESTORATION * restMul;
    v.ox = v.x;
    v.oy = v.y;
    v.x += vx;
    v.y += vy;
    v.grip *= 0.85;
  }

  for (let it = 0; it < ITERATIONS; it++) {
    for (const s of springs) {
      const a = vertices[s.a];
      const b = vertices[s.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.001) continue;
      const diff = ((d - s.restLength) / d) * STIFFNESS;
      const mx = dx * diff;
      const my = dy * diff;
      if (!a.pinned) { a.x += mx; a.y += my; }
      if (!b.pinned) { b.x -= mx; b.y -= my; }
    }
  }
}

function grabVertices(
  vertices: Vertex[],
  tx: number,
  ty: number,
): GrabbedInfo[] {
  const grabbed: GrabbedInfo[] = [];
  for (let i = 0; i < vertices.length; i++) {
    const v = vertices[i];
    if (v.pinned) continue;
    const d = vDist(v, { x: tx, y: ty });
    if (d < RADIUS) {
      const inf = Math.pow(1 - d / RADIUS, 2);
      grabbed.push({ idx: i, inf, sx: v.x, sy: v.y });
    }
  }
  return grabbed;
}

function applyDrag(vertices: Vertex[], touches: Map<number, ActiveTouch>) {
  for (const t of touches.values()) {
    const dx = t.x - t.sx;
    const dy = t.y - t.sy;
    for (const g of t.grabbed) {
      const v = vertices[g.idx];
      if (v.pinned) continue;
      v.x = g.sx + dx * g.inf;
      v.y = g.sy + dy * g.inf;
      v.ox = v.x;
      v.oy = v.y;
      v.grip = g.inf;
    }
  }
}

function drawMesh(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  verts: Vertex[],
  tris: [number, number, number][],
  iw: number,
  ih: number,
  dpr: number,
) {
  for (const [ai, bi, ci] of tris) {
    const a = verts[ai],
      b = verts[bi],
      c = verts[ci];

    const sx0 = a.u * iw, sy0 = a.v * ih;
    const sx1 = b.u * iw, sy1 = b.v * ih;
    const sx2 = c.u * iw, sy2 = c.v * ih;

    const dx0 = a.x * dpr, dy0 = a.y * dpr;
    const dx1 = b.x * dpr, dy1 = b.y * dpr;
    const dx2 = c.x * dpr, dy2 = c.y * dpr;

    const det =
      sx0 * (sy1 - sy2) - sy0 * (sx1 - sx2) + (sx1 * sy2 - sx2 * sy1);
    if (Math.abs(det) < 0.001) continue;
    const inv = 1 / det;

    const ta = (dx0 * (sy1 - sy2) + dx1 * (sy2 - sy0) + dx2 * (sy0 - sy1)) * inv;
    const tb = (dy0 * (sy1 - sy2) + dy1 * (sy2 - sy0) + dy2 * (sy0 - sy1)) * inv;
    const tc = (dx0 * (sx2 - sx1) + dx1 * (sx0 - sx2) + dx2 * (sx1 - sx0)) * inv;
    const td = (dy0 * (sx2 - sx1) + dy1 * (sx0 - sx2) + dy2 * (sx1 - sx0)) * inv;
    const te = (dx0 * (sx1 * sy2 - sx2 * sy1) + dx1 * (sx2 * sy0 - sx0 * sy2) + dx2 * (sx0 * sy1 - sx1 * sy0)) * inv;
    const tf = (dy0 * (sx1 * sy2 - sx2 * sy1) + dy1 * (sx2 * sy0 - sx0 * sy2) + dy2 * (sx0 * sy1 - sx1 * sy0)) * inv;

    const ecx = (dx0 + dx1 + dx2) / 3;
    const ecy = (dy0 + dy1 + dy2) / 3;

    function pushOut(px: number, py: number) {
      const ox = px - ecx;
      const oy = py - ecy;
      const d = Math.sqrt(ox * ox + oy * oy);
      if (d < 0.01) return { x: px, y: py };
      return { x: px + (ox / d) * EXPAND, y: py + (oy / d) * EXPAND };
    }
    const e0 = pushOut(dx0, dy0);
    const e1 = pushOut(dx1, dy1);
    const e2 = pushOut(dx2, dy2);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(e0.x, e0.y);
    ctx.lineTo(e1.x, e1.y);
    ctx.lineTo(e2.x, e2.y);
    ctx.closePath();
    ctx.clip();
    ctx.setTransform(ta, tb, tc, td, te, tf);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }
}

function spawnFurStrands(
  strands: FurStrand[],
  tx: number,
  ty: number,
  dragDx: number,
  dragDy: number,
  vertices: Vertex[],
) {
  const dragDist = Math.sqrt(dragDx * dragDx + dragDy * dragDy);

  for (const v of vertices) {
    if (v.pinned) continue;
    const dx = v.x - v.rx;
    const dy = v.y - v.ry;
    const disp = Math.sqrt(dx * dx + dy * dy);
    if (disp < 3) continue;

    const d = vDist(v, { x: tx, y: ty });
    if (d > RADIUS) continue;

    if (Math.random() > 0.16) continue;

    const outAngle = Math.atan2(dy, dx);
    const spread = (Math.random() - 0.5) * 1.4;
    const finalAngle = outAngle + spread;

    const nearCenter = 1 - d / RADIUS;
    const isRising = nearCenter < 0.5;

    const dispScale = Math.min(disp / 30, 1);

    strands.push({
      x: v.x + (Math.random() - 0.5) * 10,
      y: v.y + (Math.random() - 0.5) * 10,
      angle: finalAngle,
      length: isRising
        ? (20 + Math.random() * 34) * dispScale
        : (12 + Math.random() * 18) * dispScale,
      curl: (Math.random() - 0.5) * 1.0,
      life: 0,
      maxLife: isRising ? (60 + Math.random() * 45) : (42 + Math.random() * 32),
      thickness: isRising
        ? (0.4 + Math.random() * 0.7)
        : (0.5 + Math.random() * 0.8),
      drift: (Math.random() - 0.5) * 0.4,
      rising: isRising,
      opacity: 0.25 + Math.random() * 0.75,
      swayAmount: 0.12 + Math.random() * 0.28,
      swaySpeed: 0.9 + Math.random() * 1.5,
      swayPhase: Math.random() * Math.PI * 2,
      tipLift: 0.08 + Math.random() * 0.18,
    });
  }

  if (dragDist > 8) {
    const dragAngle = Math.atan2(dragDy, dragDx);
    const count = Math.min(Math.floor(dragDist / 8), 6);
    for (let i = 0; i < count; i++) {
      const edgeAngle = dragAngle + Math.PI + (Math.random() - 0.5) * 1.8;
      const r = 15 + Math.random() * 50;
      strands.push({
        x: tx + Math.cos(edgeAngle) * r,
        y: ty + Math.sin(edgeAngle) * r,
        angle: edgeAngle + (Math.random() - 0.5) * 0.8,
        length: 20 + Math.random() * 30,
        curl: (Math.random() - 0.5) * 0.8,
        life: 0,
        maxLife: 65 + Math.random() * 40,
        thickness: 0.3 + Math.random() * 0.6,
        drift: (Math.random() - 0.5) * 0.4,
        rising: true,
        opacity: 0.2 + Math.random() * 0.8,
        swayAmount: 0.18 + Math.random() * 0.32,
        swaySpeed: 1.1 + Math.random() * 1.7,
        swayPhase: Math.random() * Math.PI * 2,
        tipLift: 0.1 + Math.random() * 0.2,
      });
    }
  }
}

function spawnDimple(dimples: FurDimple[], tx: number, ty: number) {
  dimples.push({
    x: tx,
    y: ty,
    radius: 55 + Math.random() * 30,
    life: 0,
    maxLife: 60,
  });
}

function tickFurStrands(strands: FurStrand[]) {
  for (let i = strands.length - 1; i >= 0; i--) {
    const f = strands[i];
    f.life++;
    if (f.rising) {
      f.y -= 0.3;
      f.x += f.drift;
    }
    f.angle += f.curl * 0.02;
    if (f.life > f.maxLife) {
      strands.splice(i, 1);
    }
  }
}

function tickDimples(dimples: FurDimple[]) {
  for (let i = dimples.length - 1; i >= 0; i--) {
    dimples[i].life++;
    if (dimples[i].life > dimples[i].maxLife) {
      dimples.splice(i, 1);
    }
  }
}

function drawFurStrands(
  ctx: CanvasRenderingContext2D,
  strands: FurStrand[],
  dpr: number,
  phase: number,
) {
  const globalWind = Math.sin(phase * 16) * 0.12 + Math.sin(phase * 7) * 0.05;

  for (const f of strands) {
    const t = f.life / f.maxLife;
    const fadeIn = Math.min(t * 4, 1);
    const fadeOut = t > 0.55 ? 1 - (t - 0.55) / 0.45 : 1;
    const alpha = fadeIn * fadeOut;
    if (alpha <= 0) continue;

    const px = f.x * dpr;
    const py = f.y * dpr;
    const len = f.length * dpr;
    const thick = f.thickness * dpr;
    const sway =
      Math.sin(phase * f.swaySpeed + f.swayPhase) * f.swayAmount + globalWind;
    const dynamicAngle = f.angle + sway;
    const lift = Math.cos(phase * (f.swaySpeed * 0.7) + f.swayPhase) * len * f.tipLift;

    const ex = px + Math.cos(dynamicAngle) * len;
    const ey = py + Math.sin(dynamicAngle) * len - lift;
    const cpx =
      (px + ex) / 2 +
      Math.sin(dynamicAngle) * f.curl * len * 0.8 +
      Math.cos(phase * f.swaySpeed + f.swayPhase) * len * 0.12;
    const cpy =
      (py + ey) / 2 -
      Math.cos(dynamicAngle) * f.curl * len * 0.8 -
      Math.abs(sway) * len * 0.18;

    const strandAlpha = alpha * f.opacity;

    ctx.save();
    ctx.globalAlpha = strandAlpha * 0.2;
    ctx.beginPath();
    ctx.moveTo(px + 0.5 * dpr, py + 0.5 * dpr);
    ctx.quadraticCurveTo(cpx + 0.5 * dpr, cpy + 0.5 * dpr, ex + 0.5 * dpr, ey + 0.5 * dpr);
    ctx.strokeStyle = "rgba(170,160,150,0.5)";
    ctx.lineWidth = thick * 1.5;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = strandAlpha * (f.rising ? 0.8 : 0.55);

    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(cpx, cpy, ex, ey);

    ctx.strokeStyle = f.rising
      ? "rgba(255,255,255,0.95)"
      : "rgba(248,244,240,0.85)";
    ctx.lineWidth = thick;
    ctx.lineCap = "round";
    ctx.stroke();

    if (f.rising && f.length > 10) {
      ctx.shadowColor = "rgba(255,255,255,0.4)";
      ctx.shadowBlur = 3 * dpr;
      ctx.globalAlpha = strandAlpha * 0.25;
      ctx.lineWidth = thick * 2;
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawDimples(
  ctx: CanvasRenderingContext2D,
  dimples: FurDimple[],
  touches: Map<number, ActiveTouch>,
  dpr: number,
  phase: number,
) {
  for (const d of dimples) {
    const t = d.life / d.maxLife;
    const fadeIn = Math.min(t * 3, 1);
    const fadeOut = t > 0.4 ? 1 - (t - 0.4) / 0.6 : 1;
    const alpha = fadeIn * fadeOut * 0.16;
    if (alpha <= 0) continue;

    const px = d.x * dpr;
    const py = d.y * dpr;
    const r = d.radius * dpr * (0.85 + t * 0.15);

    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(185,175,165,${alpha})`);
    g.addColorStop(0.3, `rgba(195,190,180,${alpha * 0.5})`);
    g.addColorStop(0.7, `rgba(200,195,190,${alpha * 0.15})`);
    g.addColorStop(1, "rgba(200,195,190,0)");

    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const t of touches.values()) {
    const px = t.x * dpr;
    const py = t.y * dpr;
    const r = 60 * dpr;

    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, "rgba(175,165,155,0.12)");
    g.addColorStop(0.35, "rgba(185,180,170,0.06)");
    g.addColorStop(0.7, "rgba(195,190,185,0.02)");
    g.addColorStop(1, "rgba(200,195,190,0)");

    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const furLineCount = 12;
    for (let i = 0; i < furLineCount; i++) {
      const a = (i / furLineCount) * Math.PI * 2 + phase * 0.5;
      const innerR = 8 + Math.sin(a * 3.7 + phase) * 4;
      const outerR = 30 + Math.sin(a * 2.3 + phase * 0.7) * 12;
      const fx = px + Math.cos(a) * innerR * dpr;
      const fy = py + Math.sin(a) * innerR * dpr;
      const ex = px + Math.cos(a) * outerR * dpr;
      const ey = py + Math.sin(a) * outerR * dpr;

      ctx.save();
      ctx.globalAlpha = 0.06 + Math.sin(a * 5) * 0.03;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = "rgba(180,170,160,0.5)";
      ctx.lineWidth = 0.5 * dpr;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawFurCompression(
  ctx: CanvasRenderingContext2D,
  vertices: Vertex[],
  dpr: number,
) {
  for (const v of vertices) {
    if (v.pinned) continue;
    const dx = v.x - v.rx;
    const dy = v.y - v.ry;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 3) continue;

    const intensity = Math.min(dist / 60, 1);
    const nx = dx / dist;
    const ny = dy / dist;
    const px = v.x * dpr;
    const py = v.y * dpr;
    const r = (vertices[1].rx - vertices[0].rx) * dpr * 1.0;

    ctx.save();

    const hlX = px - nx * r * 0.3;
    const hlY = py - ny * r * 0.3;
    const hlAlpha = intensity * 0.15;
    const hlG = ctx.createRadialGradient(hlX, hlY, 0, hlX, hlY, r);
    hlG.addColorStop(0, `rgba(255,255,255,${hlAlpha})`);
    hlG.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hlG;
    ctx.beginPath();
    ctx.arc(hlX, hlY, r, 0, Math.PI * 2);
    ctx.fill();

    const shX = px + nx * r * 0.4;
    const shY = py + ny * r * 0.4;
    const shAlpha = intensity * 0.08;
    const shG = ctx.createRadialGradient(shX, shY, 0, shX, shY, r * 0.8);
    shG.addColorStop(0, `rgba(160,150,140,${shAlpha})`);
    shG.addColorStop(1, "rgba(160,150,140,0)");
    ctx.fillStyle = shG;
    ctx.beginPath();
    ctx.arc(shX, shY, r * 0.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawGlow(
  ctx: CanvasRenderingContext2D,
  touches: Map<number, ActiveTouch>,
  dpr: number,
) {
  for (const t of touches.values()) {
    const g = ctx.createRadialGradient(
      t.x * dpr, t.y * dpr, 0,
      t.x * dpr, t.y * dpr, RADIUS * 1.2 * dpr,
    );
    g.addColorStop(0, "rgba(255,235,210,0.18)");
    g.addColorStop(0.5, "rgba(255,220,200,0.06)");
    g.addColorStop(1, "rgba(255,220,200,0)");
    ctx.save();
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(t.x * dpr, t.y * dpr, RADIUS * 1.2 * dpr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export default function PetCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<{
    img: HTMLImageElement | null;
    mesh: ReturnType<typeof buildMesh> | null;
    touches: Map<number, ActiveTouch>;
    furStrands: FurStrand[];
    dimples: FurDimple[];
    phase: number;
    imgRect: { x: number; y: number; w: number; h: number };
    vw: number;
    vh: number;
    raf: number;
    mounted: boolean;
    lastSpawnFrame: number;
  }>({
    img: null,
    mesh: null,
    touches: new Map(),
    furStrands: [],
    dimples: [],
    phase: 0,
    imgRect: { x: 0, y: 0, w: 0, h: 0 },
    vw: 0,
    vh: 0,
    raf: 0,
    mounted: true,
    lastSpawnFrame: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const s = stateRef.current;
    s.mounted = true;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let frameCount = 0;

    function resize() {
      s.vw = window.innerWidth;
      s.vh = window.innerHeight;
      canvas.width = s.vw * dpr;
      canvas.height = s.vh * dpr;
      canvas.style.width = s.vw + "px";
      canvas.style.height = s.vh + "px";
      if (s.img) setupMesh();
    }

    function setupMesh() {
      const img = s.img!;
      const aspect = img.width / img.height;
      let rw: number, rh: number;

      const overscan = 1.18;
      if (aspect > s.vw / s.vh) {
        rh = s.vh * overscan;
        rw = rh * aspect;
      } else {
        rw = s.vw * overscan;
        rh = rw / aspect;
      }

      const rx = (s.vw - rw) / 2;
      const ry = (s.vh - rh) / 2;
      s.imgRect = { x: rx, y: ry, w: rw, h: rh };
      s.mesh = buildMesh(rx, ry, rw, rh);
    }

    const img = new Image();
    img.onload = () => {
      s.img = img;
      setupMesh();
    };
    img.src = `${import.meta.env.BASE_URL}pet.png`;

    window.addEventListener("resize", resize);
    resize();

    function getPos(e: MouseEvent | Touch) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function onTouchStart(e: TouchEvent) {
      e.preventDefault();
      if (!s.mesh) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const p = getPos(t);
        const grabbed = grabVertices(s.mesh.vertices, p.x, p.y);
        s.touches.set(t.identifier, { x: p.x, y: p.y, sx: p.x, sy: p.y, grabbed });
        spawnDimple(s.dimples, p.x, p.y);
      }
    }
    function onTouchMove(e: TouchEvent) {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const at = s.touches.get(t.identifier);
        if (!at) continue;
        const p = getPos(t);
        at.x = p.x;
        at.y = p.y;
      }
    }
    function onTouchEnd(e: TouchEvent) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const tid = e.changedTouches[i].identifier;
        const at = s.touches.get(tid);
        if (at && s.mesh) {
          burstFurOnRelease(s, at);
        }
        s.touches.delete(tid);
      }
    }

    let mouseDown = false;
    function onMouseDown(e: MouseEvent) {
      if (!s.mesh) return;
      mouseDown = true;
      const p = getPos(e);
      const grabbed = grabVertices(s.mesh.vertices, p.x, p.y);
      s.touches.set(-1, { x: p.x, y: p.y, sx: p.x, sy: p.y, grabbed });
      spawnDimple(s.dimples, p.x, p.y);
    }
    function onMouseMove(e: MouseEvent) {
      if (!mouseDown) return;
      const at = s.touches.get(-1);
      if (!at) return;
      const p = getPos(e);
      at.x = p.x;
      at.y = p.y;
    }
    function onMouseUp() {
      mouseDown = false;
      const at = s.touches.get(-1);
      if (at && s.mesh) {
        burstFurOnRelease(s, at);
      }
      s.touches.delete(-1);
    }

    function burstFurOnRelease(st: typeof s, touch: ActiveTouch) {
      const verts = st.mesh!.vertices;
      for (const v of verts) {
        if (v.pinned) continue;
        const dd = vDist(v, { x: v.rx, y: v.ry });
        if (dd < 3) continue;
        const d = vDist(v, { x: touch.x, y: touch.y });
        if (d > RADIUS * 1.2) continue;

        const prob = 0.15 * (1 - d / (RADIUS * 1.2));
        if (Math.random() > prob) continue;

        const outAngle = Math.atan2(v.y - v.ry, v.x - v.rx);
        const burstCount = dd > 30 ? 2 : 1;
        for (let j = 0; j < burstCount; j++) {
          const a = outAngle + (Math.random() - 0.5) * 1.6;
          st.furStrands.push({
            x: v.x + (Math.random() - 0.5) * 8,
            y: v.y + (Math.random() - 0.5) * 8,
            angle: a,
            length: 22 + Math.random() * 34,
            curl: (Math.random() - 0.5) * 0.9,
            life: 0,
            maxLife: 65 + Math.random() * 50,
            thickness: 0.3 + Math.random() * 0.7,
            drift: (Math.random() - 0.5) * 0.6,
            rising: true,
            opacity: 0.2 + Math.random() * 0.8,
            swayAmount: 0.2 + Math.random() * 0.35,
            swaySpeed: 1.1 + Math.random() * 1.8,
            swayPhase: Math.random() * Math.PI * 2,
            tipLift: 0.1 + Math.random() * 0.22,
          });
        }
      }
    }

    canvas.addEventListener("touchstart", onTouchStart, { passive: false });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.addEventListener("touchend", onTouchEnd);
    canvas.addEventListener("touchcancel", onTouchEnd);
    canvas.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);

    function loop() {
      if (!s.mounted) return;

      s.phase += BREATH_SPEED;
      frameCount++;

      if (s.mesh) {
        stepPhysics(s.mesh.vertices, s.mesh.springs, s.phase);
        if (s.touches.size > 0) applyDrag(s.mesh.vertices, s.touches);

        if (s.touches.size > 0 && frameCount % 2 === 0) {
          for (const t of s.touches.values()) {
            const dragDx = t.x - t.sx;
            const dragDy = t.y - t.sy;
            spawnFurStrands(s.furStrands, t.x, t.y, dragDx, dragDy, s.mesh.vertices);
          }
        }
      }

      tickFurStrands(s.furStrands);
      tickDimples(s.dimples);

      if (s.furStrands.length > 900) {
        s.furStrands.splice(0, s.furStrands.length - 900);
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#9abee5";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (s.mesh && s.img) {
        drawMesh(
          ctx, s.img, s.mesh.vertices, s.mesh.triangles,
          s.img.width, s.img.height, dpr,
        );
        drawFurCompression(ctx, s.mesh.vertices, dpr);
      }

      drawDimples(ctx, s.dimples, s.touches, dpr, s.phase);
      drawGlow(ctx, s.touches, dpr);
      drawFurStrands(ctx, s.furStrands, dpr, s.phase);

      s.raf = requestAnimationFrame(loop);
    }

    s.raf = requestAnimationFrame(loop);

    return () => {
      s.mounted = false;
      cancelAnimationFrame(s.raf);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", onTouchEnd);
      canvas.removeEventListener("touchcancel", onTouchEnd);
      canvas.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        touchAction: "none",
        cursor: "grab",
      }}
    />
  );
}
