// Small building blocks for the screens. Text always goes in as text, never as HTML.

/** h("div.card", { onclick }, child, ...) */
export function h(spec, props, ...children) {
  if (props === null || props === undefined || typeof props !== "object" || props instanceof Node || Array.isArray(props)) {
    children.unshift(props);
    props = {};
  }
  const [tag, ...classes] = spec.split(".");
  const el = document.createElement(tag || "div");
  if (classes.length) el.className = classes.join(" ");
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key === "vars") for (const [k, v] of Object.entries(value)) el.style.setProperty(`--${k}`, v);
    else if (key === "value") el.value = value;
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const ICONS = {
  gear: "M19.4 13a7.7 7.7 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.5 7.5 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.7 7.7 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.5 7.5 0 0 0 1.7-1l2.4 1 2-3.4zM13 15.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4z",
  leaf: "M20 4C10 4 4.5 8 4.5 14c0 1.6.5 2.9 1.2 3.9C8 13.5 11 11 15 9.5 11.5 12 8.5 15 6.5 20h2c.4-.9.8-1.7 1.3-2.400C16.5 18.5 20 13 20 4z",
  flower: "M12 2.500a3 3 0 0 1 3 3.6 3 3 0 0 1 4.4 3.8 3 3 0 0 1-1.5 4.6 3 3 0 0 1-4.9 2.800V22h-2v-4.700a3 3 0 0 1-4.9-2.8 3 3 0 0 1-1.5-4.600A3 3 0 0 1 9 6.100a3 3 0 0 1 3-3.600zm0 6a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  fitness: "M5 6h3v12H5zM1.5 9H4v6H1.5zM16 6h3v12h-3zM20 9h2.5v6H20zM9 10.8h6v2.4H9z",
  book: "M6.5 3H19v14H7a1.5 1.5 0 0 0 0 3h12v1.500H6.800A2.8 2.8 0 0 1 4 18.700V5.500A2.5 2.5 0 0 1 6.5 3zM8 6v2h8V6z",
};
const LINES = {
  next: "M9 5l7 7-7 7", back: "M15 5l-7 7 7 7", plus: "M12 5v14M5 12h14", close: "M6 6l12 12M18 6L6 18", up: "M6 14l6-6 6 6",
  more: "M5 12h.01M12 12h.01M19 12h.01", share: "M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2",
};
export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", ICONS[name] ? "icon" : "icon line");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", ICONS[name] ?? LINES[name]);
  path.setAttribute("fill-rule", "evenodd");
  svg.append(path);
  return svg;
}

/** A progress ring, with a small tick where pace says she should be. */
export function ring(fraction, pace, size, width, ...content) {
  const el = h("div.ring", { vars: { size: `${size}px` } });
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
  svg.setAttribute("aria-hidden", "true");
  const r = (size - width) / 2, around = 2 * Math.PI * r;
  const circle = (name, dash) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    for (const [k, v] of Object.entries({ cx: size / 2, cy: size / 2, r, class: name, "stroke-width": width })) node.setAttribute(k, v);
    if (dash !== undefined) node.setAttribute("stroke-dasharray", `${dash} ${around + 1}`);
    svg.append(node);
  };
  circle("track");
  if (fraction > 0) circle("fill", Math.min(fraction, 1) * around);
  if (pace > 0 && pace < 1) {
    const tick = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    for (const [k, v] of Object.entries({ x: size / 2 - 1.5, y: -2, width: 3, height: width + 4, rx: 1.5, class: "tick",
      transform: `rotate(${pace * 360} ${size / 2} ${size / 2})` })) tick.setAttribute(k, v);
    svg.append(tick);
  }
  el.append(svg, h("div.ring-text", ...content));
  return el;
}

/** A sheet that slides up. `build(close)` returns its content; `action` is the button at the top right. */
export function sheet({ title, action, onaction, build }) {
  const opener = document.activeElement;
  const dialog = h("dialog.sheet", { "aria-label": title });
  const close = () => dialog.close();
  const form = h("form", { onsubmit(event) {
    event.preventDefault();
    if (!action || onaction() !== false) close();
  } },
    h("header", h("button.text-button", { type: "button", onclick: close }, action ? "Cancel" : "Close"), h("h2", title),
      action ? h("button.text-button.strong", { type: "submit" }, action) : h("span.spacer")),
    h("div.sheet-body", build(close)));
  dialog.append(form);
  dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); });
  dialog.addEventListener("close", () => { dialog.remove(); if (opener?.isConnected) opener.focus({ preventScroll: true }); });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

/** Asks before anything that can't be taken back. Resolves to true or false. */
export function confirmBox({ title, message, yes, danger = true, no = "Cancel" }) {
  return new Promise((resolve) => {
    const dialog = h("dialog.box", { "aria-label": title },
      h("h2", title), message && h("p", message),
      h(`button.big${danger ? ".danger" : ""}`, { onclick: () => dialog.close("yes") }, yes),
      no && h("button.big.quiet", { autofocus: true, onclick: () => dialog.close() }, no));
    dialog.addEventListener("close", () => { dialog.remove(); resolve(dialog.returnValue === "yes"); });
    document.body.append(dialog);
    dialog.showModal();
  });
}

let toastTimer;
export function toast(message, undo) {
  const host = document.getElementById("toast");
  const hide = () => host.replaceChildren();
  clearTimeout(toastTimer);
  host.replaceChildren(h("div.toast", h("span", message), undo && h("button", { onclick() { hide(); undo(); } }, "Undo")));
  toastTimer = setTimeout(hide, 6000);
}

/** Confetti over the whole screen for a few seconds. */
export function confetti(canvas, colors) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const w = innerWidth, height = innerHeight;
  Object.assign(canvas, { width: w * ratio, height: height * ratio });
  const ctx = canvas.getContext("2d");
  const random = (lo, hi) => lo + Math.random() * (hi - lo);
  const pieces = Array.from({ length: 90 }, (_, i) => ({ x: random(0, w), delay: random(0, 0.8), speed: random(0.9, 1.6),
    drift: random(0, 6), spin: random(-6, 6), size: random(8, 14), color: colors[i % colors.length], round: i % 2 }));
  const start = performance.now();
  (function frame() {
    const t = (performance.now() - start) / 1000;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, height);
    if (t > 5 || !canvas.isConnected) return;
    for (const p of pieces) {
      const local = t - p.delay;
      if (local < 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, Math.max(0, 4.5 - local));
      ctx.translate(p.x + Math.sin(local * 2 + p.drift) * 30, -20 + local * p.speed * height / 3);
      ctx.rotate(local * p.spin);
      ctx.fillStyle = p.color;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.size / 3, 0, 7); ctx.fill(); } else ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    requestAnimationFrame(frame);
  })();
}
