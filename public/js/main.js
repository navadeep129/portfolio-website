const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Typing animation ----------
(function typing() {
  const el = document.getElementById('typed');
  const roles = window.ROLES || [];
  if (!el || roles.length < 2 || reduceMotion) return;
  let r = 0, c = roles[0].length, deleting = true;
  function tick() {
    const word = roles[r];
    c += deleting ? -1 : 1;
    el.textContent = word.slice(0, c);
    let delay = deleting ? 40 : 85;
    if (!deleting && c === word.length) { deleting = true; delay = 1900; }
    else if (deleting && c === 0) { deleting = false; r = (r + 1) % roles.length; delay = 350; }
    setTimeout(tick, delay);
  }
  setTimeout(tick, 1900);
})();

// ---------- Reveal on scroll ----------
(function reveal() {
  const items = document.querySelectorAll('.reveal');
  const show = (el) => el.classList.add('visible', 'done');
  if (reduceMotion || !('IntersectionObserver' in window)) { items.forEach(show); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const siblings = [...el.parentElement.children].filter((n) => n.classList.contains('reveal'));
      el.style.transitionDelay = `${Math.min(siblings.indexOf(el), 5) * 80}ms`;
      el.classList.add('visible');
      // once revealed, switch to the quicker hover transitions
      setTimeout(() => { el.style.transitionDelay = ''; el.classList.add('done'); }, 1300);
      io.unobserve(el);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  items.forEach((i) => io.observe(i));
})();

// ---------- Scroll-linked effects: progress bar, nav shadow, active link, timeline fill ----------
(function scrollEffects() {
  const root = document.documentElement;
  const nav = document.querySelector('.nav-wrap');
  const progress = document.querySelector('.progress');
  const timeline = document.querySelector('.timeline');
  const navLinks = [...document.querySelectorAll('.nav-links a[href^="/#"]')];
  const sections = navLinks.map((a) => document.querySelector(a.getAttribute('href').slice(1))).filter(Boolean);
  let ticking = false;

  function update() {
    ticking = false;
    const max = root.scrollHeight - innerHeight;
    if (progress) progress.style.setProperty('--p', max > 0 ? Math.min(scrollY / max, 1) : 0);
    if (nav) nav.classList.toggle('scrolled', scrollY > 8);

    if (sections.length) {
      const y = scrollY + 120;
      let current = null;
      sections.forEach((s) => { if (s.offsetTop <= y) current = s.id; });
      if (innerHeight + scrollY >= root.scrollHeight - 4) current = sections[sections.length - 1].id;
      navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `/#${current}`));
    }

    if (timeline && !reduceMotion) {
      const r = timeline.getBoundingClientRect();
      const start = innerHeight * 0.75;
      const fill = Math.max(0, Math.min(1, (start - r.top) / r.height));
      timeline.style.setProperty('--fill', fill);
    }
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  update();
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
})();

// ---------- Card spotlight that follows the cursor ----------
(function spotlight() {
  if (reduceMotion || !matchMedia('(hover: hover)').matches) return;
  document.querySelectorAll('.card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--x', `${e.clientX - r.left}px`);
      card.style.setProperty('--y', `${e.clientY - r.top}px`);
    });
  });
})();

// ---------- Contact form: spinner while sending, check after success ----------
(function contactForm() {
  const form = document.querySelector('.contact-form');
  if (!form) return;
  const btn = form.querySelector('.send-btn');
  const label = btn.querySelector('.send-label');
  form.addEventListener('submit', () => { btn.classList.add('is-loading'); label.textContent = 'Sending…'; });
  if (btn.classList.contains('is-done')) {
    label.textContent = 'Sent';
    setTimeout(() => { btn.classList.remove('is-done'); label.textContent = 'Send message'; }, 3500);
  }
  // returning via the back button should not leave the spinner on
  addEventListener('pageshow', () => { btn.classList.remove('is-loading'); if (!btn.classList.contains('is-done')) label.textContent = 'Send message'; });
})();

// ---------- Mobile menu ----------
(function menu() {
  const btn = document.querySelector('.menu-btn');
  const links = document.querySelector('.nav-links');
  if (!btn) return;
  const close = () => { links.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', () => btn.setAttribute('aria-expanded', links.classList.toggle('open')));
  links.querySelectorAll('a').forEach((a) => a.addEventListener('click', close));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
})();
