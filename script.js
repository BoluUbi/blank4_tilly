const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const pages = $$("[data-page]"), music = $("[data-background-music]"), sound = $("[data-sound-status]");
const canvas = $("#sky"), ctx = canvas.getContext("2d");
const hold = $("[data-hold-button]"), wishPage = $("#page-4"), wishNext = $("[data-wish-next]"), dialog = $("[data-photo-dialog]");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const colors = ["#ffd58a", "#ff9db5", "#a8e09a", "#9fd4ff", "#d5b3ff", "#fff6e9"];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = () => colors[rand(0, colors.length) | 0];
let page = 1, busy = false, audio, noise, sparks = [], timers = [], W, H, last = performance.now();
const envelope = $(".envelope"), seal = $(".seal"), faceImage = new Image();
faceImage.src = FACE;
let face = null, typer, swipe = null;
let holding = false, progress = 0, wished = false, showing = false;

const sprites = {};
function sprite(color) {
  if (!sprites[color]) {
    const c = sprites[color] = document.createElement("canvas");
    c.width = c.height = 24;
    const g = c.getContext("2d"), r = g.createRadialGradient(12, 12, 0, 12, 12, 12);
    r.addColorStop(0, "#fff");
    r.addColorStop(.25, color);
    r.addColorStop(1, color + "00");
    g.fillStyle = r;
    g.fillRect(0, 0, 24, 24);
  }
  return sprites[color];
}

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth;
  H = innerHeight;
  canvas.width = W * d;
  canvas.height = H * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
}

function tone(from, to, length, volume) {
  if (!audio || music.muted) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(.001, t + length);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + length);
}

function boom() {
  if (!audio || music.muted) return;
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate * .9, audio.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rand(-1, 1) * (1 - i / d.length) ** 3;
  }
  const shot = (delay, volume, type, freq, length) => {
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    s.buffer = noise;
    f.type = type;
    f.frequency.value = freq;
    g.gain.value = volume;
    s.connect(f).connect(g).connect(audio.destination);
    s.start(audio.currentTime + delay, 0, length);
  };
  shot(0, 1.4, "lowpass", 2500, .9);
  for (let i = 0; i < 12; i++) shot(rand(.15, .8), rand(.2, .6), "highpass", 2000, .05);
}

function burst(x, y, count = 60, power = 260, color = pick()) {
  for (let i = 0; i < (still ? count / 3 : count); i++) {
    const a = rand(0, 6.29), v = power * Math.sqrt(Math.random());
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: rand(.8, 1.7), color, size: rand(5, 11) });
  }
}

function rocket(x, y, done) {
  tone(300, 1100, .8, .05);
  sparks.push({ x, y: H + 10, sx: x, sy: H + 10, tx: x, ty: y, age: 0, life: .9, color: "#ffd58a", size: 14, rocket: true, done });
}

function sample(draw) {
  const c = document.createElement("canvas");
  c.width = c.height = 300;
  const g = c.getContext("2d");
  draw(g);
  const data = g.getImageData(0, 0, 300, 300).data, points = [];
  for (let y = 0; y < 300; y += 7)
    for (let x = 0; x < 300; x += 7)
      if (data[(y * 300 + x) * 4 + 3] > 128) points.push([x - 150, y - 150]);
  return points;
}

const year = () => sample(g => {
  g.font = "600 130px 'Playfair Display', serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("2027", 150, 150, 290);
});

const tilly = () => sample(g => {
  g.font = "700 140px Caveat, cursive";
  g.textAlign = "center";
  g.fillText("Tilly", 150, 140, 290);
  g.translate(150, 222);
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate(Math.PI / 4 + i * Math.PI / 2);
    g.beginPath();
    g.moveTo(0, -7);
    g.bezierCurveTo(-58, -38, -30, -84, 0, -58);
    g.bezierCurveTo(30, -84, 58, -38, 0, -7);
    g.fill();
    g.restore();
  }
});

const heart = () => sample(g => {
  g.beginPath();
  for (let a = 0; a < 6.3; a += .05) g.lineTo(150 + 130 * Math.sin(a) ** 3, 145 - 8 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)));
  g.fill();
});

function form(points, cx, cy, scale, paint, hold = 1.9) {
  boom();
  points.forEach(([px, py]) => sparks.push({ x: cx, y: cy, sx: cx, sy: cy, tx: cx + px * scale, ty: cy + py * scale, age: 0, life: hold + 1.1, hold, color: paint(px, py), size: 9, vx: rand(-14, 14), vy: rand(-10, 30) }));
}

function frame(now) {
  const dt = Math.min(.033, (now - last) / 1000);
  last = now;
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 16)})`;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";
  const finished = [];
  sparks = sparks.filter(p => {
    p.age += dt;
    if (p.age >= p.life) {
      if (p.done) finished.push(p.done);
      return false;
    }
    let alpha = 1 - p.age / p.life;
    if (p.rocket) {
      const k = 1 - (1 - p.age / p.life) ** 2;
      p.x = p.sx + Math.sin(k * 14) * 3;
      p.y = p.sy + (p.ty - p.sy) * k;
      alpha = 1;
    } else if (p.hold && p.age < p.hold) {
      const k = 1 - (1 - Math.min(1, p.age / .8)) ** 4;
      p.x = p.sx + (p.tx - p.sx) * k;
      p.y = p.sy + (p.ty - p.sy) * k;
      alpha = rand(.75, 1);
    } else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 1.6 * dt;
      p.vy += (60 - p.vy * 1.6) * dt;
    }
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.drawImage(sprite(p.color), p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    return true;
  });
  ctx.globalAlpha = 1;
  if (face) drawFace(dt);
  finished.forEach(f => f());
  if (page === 4 && !wished) {
    progress = Math.max(0, Math.min(1, progress + (holding ? dt / 3.2 : -dt * 2)));
    hold.style.setProperty("--hold-progress", progress * 100 + "%");
    if (holding) {
      text("[data-hold-feedback]", progress < .35 ? "take your time..." : progress < .7 ? "almost there, Tilly." : "one little wish...");
      if (Math.random() < .3) burst(rand(0, W), rand(0, H), 2, 40, "#ffd58a");
    }
    if (progress === 1) celebrate();
  }
  requestAnimationFrame(frame);
}

const text = (s, value) => { const el = $(s); if (el.textContent !== value) el.textContent = value; };
const later = (fn, ms) => timers.push(setTimeout(fn, ms));

function press(on) {
  if (wished || on === holding) return;
  holding = on;
  hold.classList.toggle("is-holding", on);
  text("[data-hold-label]", on ? "keep holding" : "hold to wish");
  text("[data-hold-instruction]", on ? "keep holding · your wish is on its way" : "press and hold · don't let go just yet");
  if (on) tone(174, 520, 3.2, .06);
  else text("[data-hold-feedback]", "hehe, tahan sedikit lebih lama.");
}

function celebrate() {
  wished = showing = true;
  holding = false;
  hold.classList.remove("is-holding");
  hold.classList.add("is-complete");
  hold.disabled = true;
  text("[data-hold-label]", "wish sent");
  $("[data-hold-instruction]").hidden = true;
  text("[data-hold-feedback]", "aamiin. moga terkabul nyaak");
  wishPage.classList.add("hush");
  const x = W / 2, y = H * .4, s = Math.min(W / 310, H / 520, 2);
  later(() => rocket(x, y, () => form(year(), x, y, s, () => "#ffd58a")), 900);
  later(() => rocket(x, y, () => form(tilly(), x, y, s * .86, (a, b) => b > 20 ? "#1fbf4a" : "#fff6e9")), 4200);
  later(() => rocket(x, y, () => form(heart(), x, y, s, () => "#ff9db5", 2.4)), 7500);
  [1900, 5300, 8600].forEach(t => later(() => { burst(rand(W * .1, W * .9), rand(H * .08, H * .25)); boom(); }, t));
  later(gather, 10800);
  for (let i = 0; i < 45; i++) {
    later(() => {
      burst(rand(W * .1, W * .9), rand(H * .1, H * .75), 70);
      if (i % 3 === 0) boom();
    }, 19800 + i * 130);
  }
  later(() => {
    showing = false;
    wishPage.classList.remove("hush");
    wishPage.classList.add("wished");
    wishPage.style.touchAction = wishPage.scrollHeight > wishPage.clientHeight ? "" : "none";
    wishNext.hidden = false;
    reveal(wishNext);
  }, 26000);
}

const observer = new IntersectionObserver(list => list.forEach(e => e.isIntersecting && e.target.classList.add("in")), { threshold: .15 });
function reveal(el) {
  el.classList.add("r");
  observer.unobserve(el);
  observer.observe(el);
}

function enter(section) {
  const items = section.querySelectorAll(".page-content > :not(.message-card, .closing-letter, .entrance-copy), .entrance-copy > *, .message-card, .envelope");
  items.forEach((el, i) => {
    el.classList.remove("in");
    el.style.setProperty("--d", (page === 1 ? i * .45 : Math.min(i, 5) * .12) + "s");
    reveal(el);
  });
  if (page === 3) type();
  if (page === 3) later(() => {
    const r = $("#new-year-title").getBoundingClientRect();
    form(year(), r.left + r.width / 2, r.top + r.height / 2, Math.min(1.2, W / 360), () => "#ffd58a", 1.2);
  }, 500);
}

function reset() {
  wished = false;
  progress = 0;
  hold.disabled = false;
  $("[data-hold-instruction]").hidden = false;
  wishPage.classList.remove("wished");
  wishPage.style.touchAction = "";
  envelope.classList.remove("open", "opening");
  seal.style.transform = "";
  hold.classList.remove("is-complete");
  hold.style.setProperty("--hold-progress", "0%");
  wishNext.hidden = true;
  text("[data-hold-label]", "hold to wish");
  text("[data-hold-instruction]", "press and hold · don't let go just yet");
  text("[data-hold-feedback]", "make it a good one.");
}

async function go(number) {
  if (busy || number === page) return;
  busy = true;
  timers.forEach(clearTimeout);
  timers = [];
  face = null;
  clearTimeout(typer);
  press(false);
  showing = false;
  wishPage.classList.remove("hush");
  const old = pages[page - 1], next = pages[number - 1];
  burst(W / 2, H * .7, 45);
  tone(440, 880, .25, .05);
  await old.animate({ opacity: [1, 0], transform: ["none", "translateY(-28px)"] }, { duration: 320, easing: "ease-in", fill: "forwards" }).finished;
  old.hidden = true;
  old.getAnimations().forEach(a => a.cancel());
  page = number;
  if (number === 1) reset();
  next.hidden = false;
  next.removeAttribute("aria-hidden");
  next.scrollTop = 0;
  old.setAttribute("aria-hidden", "true");
  document.body.dataset.at = number;
  text("[data-current-page]", "0" + number);
  text("[data-announcer]", `Halaman ${number} dari 5`);
  $("[data-progress-fill]").style.transform = `scaleX(${number / 5})`;
  enter(next);
  await next.animate({ opacity: [0, 1], transform: ["translateY(36px)", "none"] }, { duration: 620, easing: "cubic-bezier(.2,.8,.2,1)" }).finished;
  busy = false;
}

function setSound(on) {
  sound.classList.toggle("is-playing", on);
  text("[data-sound-label]", on ? "sound on" : "sound off");
}

function play() {
  if (audio) audio.resume();
  music.volume = .5;
  music.muted = false;
  music.ontimeupdate = () => {
    if (music.duration - music.currentTime < 1.5) music.currentTime = 0;
  };
  music.play().then(() => setSound(true)).catch(() => setSound(false));
}

$$("[data-next-page]").forEach(b => b.addEventListener("click", () => {
  if (b.hasAttribute("data-start-music")) {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    play();
  }
  go(+b.dataset.nextPage);
}));
$("[data-replay]").addEventListener("click", () => go(1));
$("[data-home-link]").addEventListener("click", e => { e.preventDefault(); go(1); });
sound.addEventListener("click", () => {
  if (music.paused || music.muted) return play();
  music.muted = true;
  setSound(false);
});

hold.addEventListener("pointerdown", e => { hold.setPointerCapture(e.pointerId); press(true); });
["pointerup", "pointercancel", "lostpointercapture", "blur", "keyup"].forEach(n => hold.addEventListener(n, () => press(false)));
hold.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); press(true); } });
hold.addEventListener("contextmenu", e => e.preventDefault());

$$("[data-photo-open]").forEach(card => {
  let start, moved = false;
  card.addEventListener("pointerdown", e => { start = [e.clientX, e.clientY]; moved = false; card.setPointerCapture(e.pointerId); });
  card.addEventListener("pointermove", e => {
    if (!start) return;
    const x = e.clientX - start[0], y = e.clientY - start[1];
    if (Math.hypot(x, y) > 8) moved = true;
    card.style.transform = `translate(${x * .5}px, ${y * .3}px) rotate(${x * .12}deg)`;
  });
  const release = () => {
    if (!start) return;
    start = null;
    const from = card.style.transform || "none";
    card.style.transform = "";
    if (moved) card.animate({ transform: [from, "rotate(-7deg)", "rotate(4deg)", "rotate(-2deg)", "none"] }, { duration: 900, easing: "ease-out" });
  };
  card.addEventListener("pointerup", release);
  card.addEventListener("pointercancel", () => { moved = true; release(); });
  card.addEventListener("click", () => {
    if (moved) return void (moved = false);
    const img = card.querySelector("img"), big = $("[data-photo-dialog-image]");
    big.src = img.src;
    big.alt = img.alt;
    dialog.showModal();
    tone(600, 900, .15, .06);
  });
});
$("[data-photo-close]").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", e => e.target === dialog && dialog.close());

$$(".sticker").forEach(s => s.addEventListener("click", () => {
  s.animate({ transform: ["none", "scale(1.25) rotate(16deg)", "rotate(-12deg)", "none"] }, 600);
  tone(500, 900, .18, .07);
}));

$$(".amen-block, .year-number").forEach(el => el.addEventListener("click", e => { burst(e.clientX, e.clientY, 90); boom(); }));

document.addEventListener("pointerdown", e => {
  swipe = page === 4 && wished && !showing && !e.target.closest("button, a") ? [e.clientX, e.clientY] : null;
  if (e.target.closest("button, a, img, dialog, .sound-status, .amen-block, .year-number")) return;
  if (!swipe && !showing) burst(e.clientX, e.clientY, 16, 120);
});

document.addEventListener("pointerup", e => {
  if (!swipe || page !== 4 || showing) return;
  const [x, y] = swipe, up = y - e.clientY;
  swipe = null;
  if (up > 40) launch(e.clientX, Math.max(70, H * .6 - up));
  else if (Math.hypot(e.clientX - x, up) < 12) launch(x, Math.min(y, H * .7));
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) { press(false); music.pause(); }
  else if (sound.classList.contains("is-playing")) play();
});

addEventListener("resize", resize);
resize();
document.body.dataset.at = 1;
setSound(false);
document.fonts.ready.then(() => enter(pages[0]));
requestAnimationFrame(frame);

function launch(x, y) {
  rocket(x, y, () => { burst(x, y, 110, 300); boom(); });
}

function gather() {
  const cols = 64, rows = 80, c = document.createElement("canvas");
  c.width = cols;
  c.height = rows;
  const g = c.getContext("2d");
  g.drawImage(faceImage, 0, 0, cols, rows);
  const data = g.getImageData(0, 0, cols, rows).data;
  const w = Math.min(W * .84, H * .56, 420), h = w * 1.25, x = (W - w) / 2, y = (H - h) / 2, cell = w / cols;
  const dots = Array.from({ length: cols * rows }, (_, i) => ({ x: x + i % cols * cell, y: y + (i / cols | 0) * cell, sx: rand(0, W), sy: rand(0, H), wait: rand(0, 1.4), color: `rgb(${data[i * 4]},${data[i * 4 + 1]},${data[i * 4 + 2]})` }));
  face = { t: 0, dots, x, y, w, h, cell };
  tone(220, 660, 3, .05);
}

function drawFace(dt) {
  const f = face;
  f.t += dt;
  const solid = Math.max(0, Math.min(1, (f.t - 4) / 1.2)), out = Math.max(0, Math.min(1, 9 - f.t));
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = out * (1 - solid);
  f.dots.forEach(d => {
    const k = 1 - (1 - Math.max(0, Math.min(1, (f.t - d.wait) / 2.6))) ** 3;
    ctx.fillStyle = d.color;
    ctx.fillRect(d.sx + (d.x - d.sx) * k, d.sy + (d.y - d.sy) * k, f.cell * .9, f.cell * .9);
  });
  ctx.globalAlpha = out * solid;
  ctx.drawImage(faceImage, f.x, f.y, f.w, f.h);
  ctx.globalAlpha = 1;
  if (f.t >= 9) face = null;
}

function type() {
  const lines = $$(".message-opening, .message-body > p, .amen-line, .amen-shout, .message-signoff p");
  lines.forEach(el => {
    el.dataset.full = el.dataset.full || el.textContent;
    show(el, 0);
  });
  let line = 0, count = 0;
  const step = () => {
    const el = lines[line];
    if (!el) return;
    const length = Array.from(el.dataset.full).length;
    if (!count) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    show(el, ++count);
    el.firstChild.classList.toggle("typing", count < length);
    if (count >= length) {
      line++;
      count = 0;
    }
    typer = setTimeout(step, count ? 34 : 380);
  };
  typer = setTimeout(step, 1700);
}

function show(el, count) {
  const letters = Array.from(el.dataset.full), done = document.createElement("span"), rest = document.createElement("span");
  done.textContent = letters.slice(0, count).join("");
  rest.textContent = letters.slice(count).join("");
  rest.style.visibility = "hidden";
  el.replaceChildren(done, rest);
}

function openLetter() {
  if (envelope.classList.contains("opening")) return;
  envelope.classList.add("opening");
  tone(300, 900, .7, .08);
  later(() => {
    envelope.classList.add("open");
    burst(W / 2, H * .5, 80);
  }, 700);
}

let grab = null, slid = 0;
seal.addEventListener("pointerdown", e => { grab = e.clientX; slid = 0; seal.setPointerCapture(e.pointerId); });
seal.addEventListener("pointermove", e => {
  if (grab === null) return;
  const max = seal.parentElement.clientWidth - seal.offsetWidth - 4;
  slid = Math.max(0, Math.min(max, e.clientX - grab));
  seal.style.transform = `translateX(${slid}px) rotate(${slid}deg)`;
  if (slid > max * .85) { grab = null; openLetter(); }
});
["pointerup", "pointercancel"].forEach(n => seal.addEventListener(n, () => {
  if (grab === null) return;
  grab = null;
  seal.style.transform = "";
}));
seal.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLetter(); } });
