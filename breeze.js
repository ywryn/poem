// Leaves drift only around the bough and the water, outside the cover verse.
(() => {
  const cover = document.querySelector('.cover');
  const layer = cover.querySelector('.breeze');
  if (!layer.animate || !window.IntersectionObserver) return;

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const between = (a, b) => a + Math.random() * (b - a);
  let visible = false;
  let timer;
  const active = () => visible && !document.hidden && !still.matches;

  function paint(kind, x, y, frames, duration, delay = 0) {
    const el = document.createElement('i');
    el.className = kind;
    el.style.left = x+'px';
    el.style.top = y+'px';
    layer.append(el);
    const animation = el.animate(frames, {duration, delay, fill:'both'});
    animation.onfinish = () => el.remove();
  }

  function ripple(x, y) {
    if (!active() || layer.childElementCount > 10) return;
    for (const delay of [0, 380]) {
      paint('ripple', x, y, [
        {scale:'.05', opacity:0},
        {scale:'.38', opacity:.5, offset:.22},
        {scale:'1', opacity:0}
      ], 2300, delay);
    }
  }

  function drift(x, y) {
    if (!active() || layer.childElementCount > 8) return;
    const w = layer.clientWidth, h = layer.clientHeight;
    const mobile = w <= 740;
    const fall = h * between(.81, .95) - y;
    const range = Math.min(w * (mobile ? .095 : .062), 85);
    const drift = Math.min(w * (mobile ? .10 : .29) - x, between(.4,1.7) * range);
    const phase = between(-.6, .6);
    const cycles = between(1.15, 1.7);
    const scale = between(.62,1);
    const duration = between(6300,9400);
    // Pendulum-like flutter: the leaf turns edge-on when it changes direction.
    const frames = Array.from({length:61}, (_,i) => {
      const t = i/60;
      const angle = t * 2 * Math.PI * cycles + phase;
      const dx = t * drift + range * Math.sin(angle) * Math.sin(Math.PI*t);
      const dy = fall * (t + .02 * Math.sin(2 * angle) * Math.sin(Math.PI*t));
      const tilt = 85 * Math.cos(angle) + 180*t;
      const flip = 75 * Math.sin(angle);
      return {
        transform: `translate3d(${dx}px,${dy}px,0) rotate(${tilt}deg) rotateX(${flip}deg) scale(${scale})`,
        opacity: Math.min(.85, t*8, (1-t)*12)
      };
    });
    paint('leaf', x, y, frames, duration);
    if (!mobile) setTimeout(() => {
      if (w === layer.clientWidth && h === layer.clientHeight) ripple(x+drift, y+fall);
    }, duration - 480);
  }

  function gust() {
    if (!active()) return;
    const w = layer.clientWidth;
    drift(w * between(.06, w<=740 ? .19 : .23), layer.clientHeight * between(.12,.31));
    timer = setTimeout(gust, between(4200,6900));
  }

  function sync() {
    clearTimeout(timer);
    layer.replaceChildren();
    if (active()) timer = setTimeout(gust, 650);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(cover);
  document.addEventListener('visibilitychange',sync);
  still.addEventListener('change',sync);
  cover.addEventListener('click', e => {
    if (!active() || e.target.closest('a') || !getSelection().isCollapsed) return;
    const rect = cover.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    if (y > rect.height * .77) ripple(x, y);
    else if (x < rect.width * .32 && y < rect.height * .41) drift(x, y);
  });
})();
