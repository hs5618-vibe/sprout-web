// Sprout, drawn on a canvas. A line-by-line match of the iPhone app's SproutView:
// fitness grows the leaves, books grow the blossoms, and falling behind wilts them.

export const LEAVES = 8;
export const BLOSSOMS = 5;
const WIDTH = 200, HEIGHT = 220;
const BASE = { x: 100, y: 140 };

const COLORS = {
  light: {
    ink: "#3A2418", dryLeaf: "#B08A45", dryStem: "#94803F", dryPetal: "#96695A", drySoil: "#B4977A",
    leaf: "#3E9E6B", leafDeep: "#2C7A50", petal: "#D9577F", petalDeep: "#B23B63", pot: "#C9693F", potShade: "#A9522E",
    soil: "#6B4A33", stem: "#4E9A5A", gold: "#D99A1E", blue: "#2F8FA8", seed: "#A9784F", center: "#F6C343", cheek: "#F29BA8",
  },
  dark: {
    ink: "#2A1A10", dryLeaf: "#A88445", dryStem: "#94803F", dryPetal: "#9A6E60", drySoil: "#8E7258",
    leaf: "#62C892", leafDeep: "#3FA670", petal: "#F283A8", petalDeep: "#D65E86", pot: "#D27A50", potShade: "#B0603A",
    soil: "#5A3E2B", stem: "#5FB36C", gold: "#F2BD4B", blue: "#5DBBD3", seed: "#B98A60", center: "#F7CF5C", cheek: "#E88896",
  },
};

const clamp = (x) => Math.min(Math.max(Number.isFinite(x) ? x : 0, 0), 1);
const easeOut = (x) => 1 - (1 - clamp(x)) ** 2;
/** How grown part `i` of `count` is, 0 to 1. */
const part = (value, i, count) => clamp(value * count - i);
const dryness = (wilt) => Math.min(wilt * 1.05, 0.95);

/** Draws one frame into a 200 × 220 space. `time` is in seconds; null means no movement. */
function draw(ctx, { fitness, book, leafWilt, blossomWilt, mood }, c, time) {
  const moving = time !== null;
  const wave = (speed, phase = 0) => (moving ? Math.sin(time * speed + phase) : 0);
  // The whole plant slumps with its worst goal, a bit less if the other one is fine.
  const limp = 0.7 * Math.max(leafWilt, blossomWilt) + 0.3 * Math.min(leafWilt, blossomWilt);
  const growth = (fitness + book) / 2;

  // MARK: Helpers
  const saved = (body) => { ctx.save(); body(); ctx.restore(); };
  const path = (build) => { const p = new Path2D(); build(p); return p; };
  const oval = (x, y, w, h) => path((p) => p.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2));
  const curve = (a, control, b) => path((p) => { p.moveTo(a.x, a.y); p.quadraticCurveTo(control.x, control.y, b.x, b.y); });
  const rounded = (x, y, w, h, r) => path((p) => p.roundRect(x, y, w, h, r));
  const faded = (alpha, body) => { const old = ctx.globalAlpha; ctx.globalAlpha = old * alpha; body(); ctx.globalAlpha = old; };
  const fill = (p, color, alpha = 1) => faded(alpha, () => { ctx.fillStyle = color; ctx.fill(p); });
  const stroke = (p, color, width, alpha = 1) => faded(alpha, () => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(p); });
  const fillDry = (p, color, dry, wilt) => { fill(p, color); if (wilt > 0) fill(p, dry, dryness(wilt)); };
  const strokeDry = (p, color, dry, wilt, width) => { stroke(p, color, width); if (wilt > 0) stroke(p, dry, width, dryness(wilt)); };
  const turn = (degrees) => ctx.rotate(degrees * Math.PI / 180);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // MARK: Pot
  fill(oval(50, 203, 100, 11), "#000", 0.1);
  fill(path((p) => {
    p.moveTo(47, 152); p.lineTo(153, 152); p.lineTo(141, 202); p.quadraticCurveTo(139, 209, 133, 209);
    p.lineTo(67, 209); p.quadraticCurveTo(61, 209, 59, 202); p.closePath();
  }), c.pot);
  fill(path((p) => {
    p.moveTo(130, 152); p.lineTo(153, 152); p.lineTo(141, 202); p.quadraticCurveTo(139, 209, 133, 209);
    p.lineTo(122, 209); p.closePath();
  }), c.potShade, 0.45);
  fill(rounded(38, 136, 124, 21, 8), c.pot);
  fill(rounded(38, 150, 124, 7, 3.5), c.potShade, 0.5);
  fill(rounded(46, 139, 60, 4, 2), "#fff", 0.22);
  const soil = oval(46, 133, 108, 12);
  fill(soil, c.soil);
  if (limp > 0) {
    fill(soil, c.drySoil, limp);
    const cracks = path((p) => {
      for (const [x, y, dx] of [[62, 138, 1], [84, 141, -1], [118, 141, 1], [138, 138, -1]]) {
        p.moveTo(x - 6, y - 1.5 * dx); p.lineTo(x, y + dx); p.lineTo(x + 6, y - dx);
      }
    });
    stroke(cracks, c.soil, 1.2, clamp(Math.max(limp - 0.3, 0) * 1.4));
  }

  if (growth <= 0) drawSeed(); else drawPlant();
  if (growth > 0) drawFallen();
  drawFace();
  if (mood === "celebrating") drawSparkles();
  if (mood === "sleeping") drawSnooze();

  // MARK: Seed
  function drawSeed() {
    saved(() => {
      ctx.translate(100, 136);
      turn(-12 + wave(2) * 1.5);
      fill(oval(-9, -6, 18, 12), c.seed);
      fill(oval(-5, -4, 6, 3), "#fff", 0.35);
    });
    const tip = { x: 108 + 5 * limp, y: 121 + 8 * limp };
    strokeDry(curve({ x: 101, y: 131 }, { x: 100 + 5 * limp, y: 122 - 3 * limp }, tip), c.stem, c.dryStem, limp, 3);
    saved(() => {
      ctx.translate(tip.x, tip.y);
      turn(70 * limp);
      fillDry(path((p) => { p.moveTo(0, 0); p.quadraticCurveTo(5, -7, 9, -3); p.quadraticCurveTo(5, 2, 0, 0); }), c.leaf, c.dryLeaf, limp);
    });
  }

  // MARK: Plant
  function drawPlant() {
    const height = 20 + 92 * growth;
    const sway = wave(1.3) * 5 * growth * (1 - 0.7 * limp);
    // Wilting turns the upright stem into an arch that hangs over to the right.
    const top = { x: 100 + sway + height * 0.62 * limp, y: BASE.y - height * (1 - 0.48 * limp) };
    const control = { x: 90 + sway * 0.3 + 12 * limp, y: BASE.y - height * (0.5 + 0.55 * limp) };
    const along = (t) => {
      const u = 1 - t;
      return { x: u * u * BASE.x + 2 * u * t * control.x + t * t * top.x, y: u * u * BASE.y + 2 * u * t * control.y + t * t * top.y };
    };

    // Blossom branches go behind the stem.
    const centers = [[1, 0], [0.52, 1], [0.64, -1], [0.76, 1], [0.88, -1]].map(([t, side], i) => {
      const anchor = along(t);
      if (side === 0) return anchor;
      const tip = { x: anchor.x + (24 - 8 * blossomWilt) * side, y: anchor.y - 12 + 28 * blossomWilt };
      if (part(book, i, BLOSSOMS) > 0) {
        const bend = { x: anchor.x + (12 + 6 * blossomWilt) * side, y: anchor.y + 1 - 8 * blossomWilt };
        strokeDry(curve(anchor, bend, tip), c.stem, c.dryStem, Math.max(limp, blossomWilt), 2.5);
      }
      return tip;
    });
    strokeDry(curve(BASE, control, top), c.stem, c.dryStem, limp, 5 - 1.2 * limp);

    // Leaves (fitness)
    for (let i = 0; i < LEAVES; i++) {
      const p = part(fitness, i, LEAVES);
      if (p <= 0) continue;
      const length = (33 - i * 1.6) * easeOut(p) * (1 - 0.12 * leafWilt);
      const flutter = wave(1.7, i) * 4 * (1 - 0.7 * leafWilt);
      const hang = (58 + 7 * i) * leafWilt; // limp leaves hang down; the lowest flop onto the soil
      const belly = length * 0.42 * (1 - 0.4 * leafWilt);
      const at = along(0.14 + 0.09 * i);
      saved(() => {
        ctx.translate(at.x, at.y);
        turn((i % 2 === 0 ? -150 - hang : -30 + hang) + flutter);
        fillDry(path((q) => {
          q.moveTo(0, 0); q.quadraticCurveTo(length * 0.5, -belly, length, 0); q.quadraticCurveTo(length * 0.5, belly, 0, 0);
        }), i % 3 === 0 ? c.leafDeep : c.leaf, c.dryLeaf, leafWilt);
        ctx.lineCap = "butt";
        stroke(path((q) => { q.moveTo(2, 0); q.lineTo(length * 0.75, 0); }), "#fff", 1, 0.3);
      });
    }

    // A bud on top until the first book, so the stem never ends bare.
    if (book <= 0) {
      saved(() => {
        ctx.translate(top.x, top.y);
        turn(140 * limp);
        fillDry(path((p) => { p.moveTo(0, 2); p.quadraticCurveTo(-8, -4, 0, -10); p.quadraticCurveTo(8, -4, 0, 2); }), c.leaf, c.dryLeaf, limp);
      });
    }
    centers.forEach((center, i) => {
      const p = part(book, i, BLOSSOMS);
      if (p > 0) drawBlossom(center, p, i);
    });
  }

  function drawBlossom(center, p, i) {
    saved(() => {
      ctx.translate(center.x, center.y);
      if (p < 0.4) {
        const r = 3 + p * 8;
        fillDry(oval(-r * 0.8, -r * 1.2, r * 1.6, r * 2), c.petal, c.dryPetal, blossomWilt);
        fillDry(curve({ x: -r * 0.8, y: 0 }, { x: 0, y: r * 1.4 }, { x: r * 0.8, y: 0 }), c.leafDeep, c.dryLeaf, blossomWilt);
        return;
      }
      // Wilted flowers close up, narrow and hang their heads.
      const open = easeOut((p - 0.4) / 0.6) * (1 - 0.7 * blossomWilt);
      const size = i === 0 ? 1.2 : 0.9;
      const spin = wave(0.8, i) * 6 * (1 - blossomWilt);
      ctx.scale(1 - 0.25 * blossomWilt, 1 + 0.08 * blossomWilt);
      for (let k = 0; k < 5; k++) {
        saved(() => {
          turn(k * 72 + spin + i * 17);
          const w = (7 + 6 * open) * size, h = (9 + 7 * open) * size, distance = (3 + 6 * open) * size;
          fillDry(oval(-w / 2, -distance - h / 2, w, h), k % 2 === 0 ? c.petal : c.petalDeep, c.dryPetal, blossomWilt);
        });
      }
      const r = (3.5 + 2 * open) * size;
      fillDry(oval(-r, -r, r * 2, r * 2), c.center, c.dryStem, blossomWilt);
    });
  }

  /** Dropped leaves and petals beside the pot once a goal is far behind. */
  function drawFallen() {
    const drop = (spots, wilt, length, color, dry) => spots.forEach(([x, y, angle], i) => {
      const shown = clamp((wilt - 0.55 - i * 0.12) / 0.1);
      if (shown <= 0) return;
      saved(() => {
        ctx.globalAlpha *= shown;
        ctx.translate(x, y);
        turn(angle);
        fillDry(path((p) => {
          p.moveTo(-length / 2, 0); p.quadraticCurveTo(0, -length * 0.55, length / 2, 0); p.quadraticCurveTo(0, length * 0.3, -length / 2, 0);
        }), color, dry, wilt);
      });
    });
    if (fitness > 0) drop([[34, 207, -8], [170, 209, 14], [18, 211, 20]], leafWilt, 19, c.leaf, c.dryLeaf);
    if (book > 0) drop([[156, 206, -20], [46, 211, 12], [184, 211, 8]], blossomWilt, 11, c.petal, c.dryPetal);
  }

  // MARK: Face
  function drawFace() {
    const eyeY = 174, mouthY = 187;
    const weak = mood === "determined" && Math.max(leafWilt, blossomWilt) >= 0.5;
    const line = (ax, ay, cx, cy, bx, by, width) => stroke(curve({ x: ax, y: ay }, { x: cx, y: cy }, { x: bx, y: by }), c.ink, width);

    for (const x of [86, 114]) {
      if (mood === "sleeping") line(x - 5, eyeY, x, eyeY + 5, x + 5, eyeY, 2.4);
      else if (mood === "celebrating") line(x - 5, eyeY + 2, x, eyeY - 6, x + 5, eyeY + 2, 2.6);
      else {
        const blink = moving && time % 4.2 < 0.12;
        const h = blink ? 1.5 : weak ? 7 : 9;
        fill(oval(x - 3.6, eyeY - h / 2, 7.2, h), c.ink);
        if (!blink) fill(oval(x - 1.6, eyeY - 3.4, 2.6, 2.6), "#fff", 0.9);
      }
    }
    if (weak) { // worried brows
      for (const [x, inward] of [[86, 1], [114, -1]]) line(x - 5 * inward, eyeY - 7.5, x, eyeY - 9.75, x + 5 * inward, eyeY - 12, 2);
    } else if (mood === "determined") { // hopeful brows and a drop of effort
      for (const x of [86, 114]) line(x - 5, eyeY - 9, x, eyeY - 14, x + 5, eyeY - 9, 2);
      fill(path((p) => { p.moveTo(131, 160); p.quadraticCurveTo(125, 168, 131, 171); p.quadraticCurveTo(137, 168, 131, 160); }), c.blue, 0.8);
    }
    for (const x of [76, 124]) fill(oval(x - 6, 181, 12, 7), c.cheek, weak ? 0.25 : 0.6);

    if (mood === "happy" || mood === "celebrating") {
      fill(curve({ x: 91, y: mouthY }, { x: 100, y: mouthY + 14 }, { x: 109, y: mouthY }), c.ink);
      fill(oval(96, mouthY + 3.5, 8, 3.5), "#F08A9A");
    } else if (mood === "determined") line(95, mouthY + 1, 100, mouthY + (weak ? -4 : 5), 105, mouthY + 1, 2.4);
    else if (mood === "sleeping") fill(oval(97.5, mouthY, 5, 4.5), c.ink);
    else line(93, mouthY, 100, mouthY + 7, 107, mouthY, 2.4);
  }

  // MARK: Extras
  function drawSparkles() {
    [[40, 40], [160, 30], [28, 100], [172, 92], [62, 14], [140, 70]].forEach(([x, y], i) => {
      const r = 6 * (moving ? 0.6 + 0.4 * wave(3, i * 1.7) : 0.9);
      fill(path((p) => {
        p.moveTo(x, y - r);
        for (const [tx, ty] of [[x + r, y], [x, y + r], [x - r, y], [x, y - r]]) p.quadraticCurveTo(x, y, tx, ty);
      }), c.gold, 0.9);
    });
  }
  function drawSnooze() {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = c.blue;
    for (let i = 0; i < 3; i++) {
      const phase = moving ? (time * 0.5 + i / 3) % 1 : i / 3;
      ctx.font = `800 ${10 + phase * 8}px ui-rounded, system-ui, sans-serif`;
      faded(moving ? 1 - phase * 0.8 : 0.85 - i * 0.2, () => ctx.fillText("z", 128 + phase * 26, 128 - phase * 50));
    }
  }
}

const darkMode = matchMedia("(prefers-color-scheme: dark)");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const VALUES = ["fitness", "book", "leafWilt", "blossomWilt"];

/** A living plant on one canvas. Call `show` with new values and it grows or perks up to them. */
export class Plant {
  constructor(height) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "plant";
    this.canvas.setAttribute("role", "img");
    this.width = height * WIDTH / HEIGHT;
    this.height = height;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${height}px`;
    this.now = null;
    this.last = 0;
    const frame = (ms) => {
      if (this.stopped) return;
      requestAnimationFrame(frame);
      if (ms - this.last < 32 || !this.canvas.isConnected) return; // about 30 frames a second
      const step = Math.min((ms - this.last) / 1000, 0.1);
      this.last = ms;
      if (this.now) this.paint(ms / 1000, step);
    };
    requestAnimationFrame(frame);
  }

  stop() { this.stopped = true; }

  show(fitness, book, mood, label) {
    this.target = { fitness: clamp(fitness.fraction), book: clamp(book.fraction), leafWilt: fitness.wilt, blossomWilt: book.wilt };
    this.mood = mood;
    this.now ??= { ...this.target };
    this.canvas.setAttribute("aria-label", label);
    this.paint(this.last / 1000, 0);
  }

  paint(time, step) {
    const ease = calm.matches ? 1 : 1 - Math.exp(-5 * step);
    for (const key of VALUES) {
      const gap = this.target[key] - this.now[key];
      this.now[key] = Math.abs(gap) < 0.0005 ? this.target[key] : this.now[key] + gap * ease;
    }
    const ratio = Math.min(devicePixelRatio || 1, 3);
    const w = Math.round(this.width * ratio), h = Math.round(this.height * ratio);
    if (this.canvas.width !== w || this.canvas.height !== h) Object.assign(this.canvas, { width: w, height: h });
    const ctx = this.canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(w / WIDTH, 0, 0, h / HEIGHT, 0, 0);
    draw(ctx, { ...this.now, mood: this.mood }, darkMode.matches ? COLORS.dark : COLORS.light, calm.matches ? null : time);
  }
}
