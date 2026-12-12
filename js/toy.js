// Throw a toy into the farm: it flies in an arc, bounces and rolls; the nearest monster runs to it and
// kicks it a few times, then hugs it. Plain physics on one absolutely-positioned element.
export const TOYS = [["ball", "⚽", "บอล"], ["yarn", "🧶", "ไหมพรม"], ["plush", "🧸", "ตุ๊กตา"], ["bone", "🦴", "กระดูก"]];

const G = 1500;                       // gravity, px/s²
export function throwToy(farm, glyph, pets, onEnd) {
  if (!farm || !pets.length) return () => {};
  farm.querySelector(".toy")?._stop?.();
  const el = document.createElement("span");
  el.className = "toy"; el.textContent = glyph; el.setAttribute("aria-hidden", "true");
  farm.appendChild(el);
  const W = farm.clientWidth, fr = farm.getBoundingClientRect();
  // the ground is where the monsters stand
  const feet = pets.map((p) => p.el.getBoundingClientRect().bottom - fr.top);
  const ground = Math.min(farm.clientHeight - 14, Math.max(...feet) - 8);
  let x = W * (0.3 + Math.random() * 0.4), y = farm.clientHeight + 30, vx = (Math.random() * 2 - 1) * 120, vy = -1050 - Math.random() * 150;
  let rot = 0, last = performance.now(), raf = 0, alive = true, kicks = 0, waiting = false, maxKicks = 2 + Math.floor(Math.random() * 2);
  const size = 34;
  const place = () => { el.style.transform = `translate(${x - size / 2}px, ${y - size}px) rotate(${rot}deg)`; };
  const stop = () => { alive = false; cancelAnimationFrame(raf); el.remove(); };
  el._stop = stop;
  const nearest = () => {
    const sx = fr.left + x;
    return pets.filter((p) => p.api && !p.api.busy).sort((a, b) => Math.abs(a.api.centerX() - sx) - Math.abs(b.api.centerX() - sx))[0];
  };
  const settled = () => {
    if (waiting || !alive) return;
    const who = nearest();
    if (!who) { setTimeout(() => { waiting = false; settled(); }, 400); waiting = true; return; }
    waiting = true;
    who.api.chase(farm.getBoundingClientRect().left + x, () => {
      if (!alive) return;
      if (kicks < maxKicks) {
        kicks++; who.api.kick();
        const toCenter = x < W / 2 ? 1 : -1;
        vx = toCenter * (160 + Math.random() * 140) * (Math.random() < 0.25 ? -1 : 1); vy = -520 - Math.random() * 260;
        waiting = false; last = performance.now(); raf = requestAnimationFrame(step);
      } else {
        who.api.hugToy();
        el.classList.add("toy-bye");
        setTimeout(() => { stop(); onEnd?.(who); }, 900);
      }
    });
  };
  const step = (now) => {
    if (!alive) return;
    if (!el.isConnected) { stop(); return; }
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    vy += G * dt; x += vx * dt; y += vy * dt; rot += vx * dt * 2.2;
    if (x < size / 2) { x = size / 2; vx = Math.abs(vx) * 0.6; }
    if (x > W - size / 2) { x = W - size / 2; vx = -Math.abs(vx) * 0.6; }
    if (y >= ground) {
      y = ground;
      if (vy > 120) { vy = -vy * 0.42; vx *= 0.8; }
      else { vy = 0; vx *= Math.pow(0.12, dt); }
    }
    place();
    if (y >= ground && vy === 0 && Math.abs(vx) < 12) { vx = 0; settled(); return; }
    raf = requestAnimationFrame(step);
  };
  place(); raf = requestAnimationFrame(step);
  return stop;
}
