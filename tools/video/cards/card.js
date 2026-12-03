// Title cards for the promo, drawn as a pure function of time so every frame is the same on every run.
// `window.renderAt(t)` is called by the recorder once per frame, t in seconds.
const SPARKLE = 'M12 2.5c.7 5.6 3.9 8.8 9.5 9.5-5.6.7-8.8 3.9-9.5 9.5-.7-5.6-3.9-8.8-9.5-9.5 5.6-.7 8.8-3.9 9.5-9.5z';
const scene = new URLSearchParams(location.search).get('scene');
const root = document.getElementById('card');

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
const ramp = (t, from, len) => ease((t - from) / len);
const el = (tag, cls, text, parent = root) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.append(e);
  return e;
};
const show = (e, k, rise = 24) => { e.style.opacity = String(k); e.style.transform = `translateY(${(1 - k) * rise}px)`; };
const sparkle = (size, parent) => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.innerHTML = '<defs><linearGradient id="g" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4285f4"/><stop offset=".55" stop-color="#9b72cb"/><stop offset="1" stop-color="#d96570"/></linearGradient></defs>';
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', SPARKLE);
  p.setAttribute('fill', 'url(#g)');
  svg.append(p);
  parent.append(svg);
  return svg;
};
// A slow push on the whole card so a still layout does not look frozen.
const drift = (t, total = 8) => { root.style.transform = `scale(${1 + 0.035 * clamp(t / total)})`; };

const builders = {
  // 11:42 pm, one homework question.
  night() {
    const wrap = el('div', 'layer center');
    const clock = el('div', 'eyebrow', '11:42 PM  ·  Homework, question 7', wrap);
    const q = el('div', 'big', '', wrap);
    q.style.fontSize = '84px';
    q.style.maxWidth = '1500px';
    const due = el('div', 'eyebrow', 'Due tomorrow, 8:00 am', wrap);
    const full = 'How does a rocket actually reach space?';
    const txt = document.createTextNode('');
    q.append(txt);
    const caret = el('span', 'caret', undefined, q);
    return (t) => {
      drift(t);
      show(clock, ramp(t, 0.2, 0.6));
      const n = Math.floor(clamp((t - 0.9) / 2.2) * full.length);
      txt.data = full.slice(0, n);
      caret.style.opacity = Math.floor(t * 2) % 2 === 0 ? '1' : '0.15';
      show(due, ramp(t, 3.4, 0.6));
    };
  },
  // A video cannot hear you: the playhead goes straight past the place you were lost.
  video() {
    const wrap = el('div', 'layer center');
    const h = el('div', 'big', 'A video can’t hear you.', wrap);
    h.style.fontSize = '84px';
    const bar = el('div', '', undefined, wrap);
    bar.style.cssText = 'width:1280px;margin-top:150px;position:relative';
    const track = el('div', 'track', undefined, bar);
    const fill = el('div', 'fill', undefined, track);
    const head = el('div', 'head', undefined, track);
    const lost = el('div', 'bubble', 'wait, what?', bar);
    lost.style.cssText += ';position:absolute;left:660px;top:-110px';
    const times = el('div', 'eyebrow', '', bar);
    times.style.cssText = 'display:flex;justify-content:space-between;margin-top:26px';
    const a = el('span', '', '', times);
    el('span', '', '12:30', times);
    const dots = el('div', 'eyebrow', 'No answer.', wrap);
    dots.style.marginTop = '20px';
    return (t) => {
      drift(t);
      show(h, ramp(t, 0.1, 0.6));
      const p = clamp((t - 0.6) / 5.2) * 0.9;
      fill.style.width = `${p * 100}%`;
      head.style.left = `${p * 100}%`;
      const s = Math.round(p * 750);
      a.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      show(lost, ramp(t, 2.1, 0.4), 10);
      show(dots, ramp(t, 3.4, 0.6));
    };
  },
  // A chatbot answers with a wall of text.
  chatbot() {
    const text = 'Rockets reach space by generating thrust that exceeds the force of gravity. Thrust is produced by expelling propellant at high velocity through a nozzle, in accordance with Newton’s third law of motion. Because the mass of propellant required scales exponentially with the change in velocity needed, as described by the Tsiolkovsky rocket equation, most orbital launch vehicles are staged, discarding structural mass as propellant is consumed. Reaching low Earth orbit additionally requires a horizontal velocity of approximately 7.8 kilometres per second, so the trajectory is gradually pitched over during ascent. ';
    const wall = el('div', 'layer');
    const body = el('div', 'wall', text.repeat(7), wall);
    body.style.cssText += ';position:absolute;left:0;right:0;top:80px';
    const veil = el('div', 'layer');
    veil.style.background = 'radial-gradient(900px 420px at 50% 50%, rgba(19,19,20,0.94) 30%, rgba(19,19,20,0.55) 100%)';
    const wrap = el('div', 'layer center');
    const h = el('div', 'big', 'A wall of text.', wrap);
    h.style.fontSize = '96px';
    const sub = el('div', 'eyebrow', 'No board.  No pictures.  Nothing to touch.', wrap);
    sub.style.fontSize = '32px';
    return (t) => {
      body.style.transform = `translateY(${-t * 46}px)`;
      body.style.opacity = String(ramp(t, 0, 0.8));
      show(h, ramp(t, 0.9, 0.5));
      show(sub, ramp(t, 2.4, 0.6));
    };
  },
  // The name appears.
  reveal() {
    const wrap = el('div', 'layer center');
    const mark = el('div', '', undefined, wrap);
    const svg = sparkle(150, mark);
    const name = el('div', 'big grad-text', 'explainGPT', wrap);
    name.style.fontSize = '150px';
    const sub = el('div', 'eyebrow', 'Meet Ms. Nova', wrap);
    sub.style.fontSize = '34px';
    return (t) => {
      const k = ramp(t, 0.2, 0.9);
      svg.style.transform = `scale(${0.4 + 0.6 * k}) rotate(${(1 - k) * -90}deg)`;
      svg.style.opacity = String(k);
      show(name, ramp(t, 0.6, 0.7));
      show(sub, ramp(t, 1.4, 0.6));
    };
  },
  // The close: name, tagline, call to action.
  end() {
    const wrap = el('div', 'layer center');
    const mark = el('div', '', undefined, wrap);
    const svg = sparkle(120, mark);
    const name = el('div', 'big grad-text', 'explainGPT', wrap);
    name.style.fontSize = '140px';
    const tag = el('div', 'big', 'Ask anything. Watch it explained.', wrap);
    tag.style.cssText += ';font-size:54px;font-weight:500;color:#e3e3e3';
    const cta = el('div', 'pill primary', 'Type a topic and say hi to Ms. Nova', wrap);
    cta.style.marginTop = '30px';
    return (t) => {
      const k = ramp(t, 0, 0.8);
      svg.style.transform = `scale(${0.6 + 0.4 * k})`;
      svg.style.opacity = String(k);
      show(name, ramp(t, 0.2, 0.6));
      show(tag, ramp(t, 0.9, 0.6));
      show(cta, ramp(t, 1.8, 0.6));
    };
  },
};

const build = builders[scene];
if (!build) throw new Error(`unknown card ${scene}`);
const draw = build();
window.renderAt = (t) => draw(t);
window.cardReady = document.fonts.ready.then(() => { draw(0); return true; });
