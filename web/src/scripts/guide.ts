// Sidebar scroll-spy and Copy buttons, shared by the guide pages.
const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('#nav a'));
const ids = links.map((a) => a.getAttribute('href')!.slice(1));
const mark = (id: string) => links.forEach((a) => (a.className = a.getAttribute('href') === '#' + id ? 'on' : ''));
let lock: string | null = null; // a clicked entry stays lit until the reader scrolls
links.forEach((a) => a.addEventListener('click', () => { lock = a.getAttribute('href')!.slice(1); mark(lock); }));
['wheel', 'touchmove', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { lock = null; }, { passive: true }));
let tick = false;
const track = () => {
  tick = false;
  if (lock) return mark(lock);
  // no link to a section that is hidden (Advice, when there is none)
  const shown = (id: string) => { const el = document.getElementById(id); return !!el && !el.hidden; };
  links.forEach((a, i) => { a.style.display = shown(ids[i]) ? '' : 'none'; });
  let cur = ids[0];
  const line = window.innerHeight * 0.3;
  if (window.scrollY > 60) ids.slice(1).forEach((id) => { const el = document.getElementById(id); if (el && !el.hidden && el.getBoundingClientRect().top <= line) cur = id; });
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = ids.filter(shown).pop() ?? cur;
  mark(cur);
};
window.addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(track); } }, { passive: true });
track();

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('button[data-copy]');
  if (!b) return;
  const el = b.previousElementSibling as HTMLElement;
  const done = (t: string) => { b.textContent = t; setTimeout(() => (b.textContent = 'Copy'), 1400); };
  const sel = () => { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection()!; s.removeAllRanges(); s.addRange(r); done('Selected'); };
  navigator.clipboard?.writeText(el.textContent ?? '').then(() => done('Copied'), sel) ?? sel();
});
