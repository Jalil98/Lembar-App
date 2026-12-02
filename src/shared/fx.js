// Efek gerak. Lenis untuk scroll halus, GSAP untuk animasi saat scroll, Motion untuk transisi.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { animate } from 'motion';

gsap.registerPlugin(ScrollTrigger);

const springSoft = { type: 'spring', stiffness: 380, damping: 32 };
const springPress = { type: 'spring', stiffness: 700, damping: 32 };
const springRelease = { type: 'spring', stiffness: 480, damping: 14 };

export const fx = {
  lenis: null,
  reduce: false,
  ctx: null,
  mm: null,

  init({ smooth, reduce }) {
    this.reduce = !!reduce || matchMedia('(prefers-reduced-motion: reduce)').matches;
    gsap.ticker.add((t) => this.lenis && this.lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    this.setSmooth(smooth);
    this.background();
    this.glassPointer();
    this.pressFeedback();
  },

  setReduce(v) {
    this.reduce = !!v || matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.documentElement.classList.toggle('reduce-motion', this.reduce);
    if (this.reduce) gsap.globalTimeline.timeScale(20); else gsap.globalTimeline.timeScale(1);
  },

  // Lenis: smooth scroll halaman
  setSmooth(on) {
    const want = on && !this.reduce;
    if (want && !this.lenis) {
      this.lenis = new Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 1, autoRaf: false });
      this.lenis.on('scroll', ScrollTrigger.update);
    } else if (!want && this.lenis) {
      this.lenis.destroy();
      this.lenis = null;
    }
  },
  stopScroll() { this.lenis && this.lenis.stop(); document.documentElement.classList.add('scroll-locked'); },
  startScroll() { this.lenis && this.lenis.start(); document.documentElement.classList.remove('scroll-locked'); },
  toTop() { if (this.lenis) this.lenis.scrollTo(0, { immediate: true }); window.scrollTo(0, 0); },

  // Latar gelembung cair yang bergerak pelan + parallax saat scroll
  background() {
    const blobs = gsap.utils.toArray('.blob');
    blobs.forEach((b, i) => {
      gsap.to(b, {
        x: () => gsap.utils.random(-120, 120), y: () => gsap.utils.random(-90, 90),
        scale: () => gsap.utils.random(0.85, 1.2), duration: gsap.utils.random(12, 20),
        ease: 'sine.inOut', repeat: -1, repeatRefresh: true, yoyo: true, delay: i * 0.6,
      });
    });
    gsap.to('.bg-inner', {
      yPercent: -10, ease: 'none',
      scrollTrigger: { trigger: document.documentElement, start: 0, end: 'max', scrub: 1.2 },
    });
  },

  // Sorotan cahaya pada kaca mengikuti pointer
  glassPointer() {
    let raf = 0; let last = null;
    document.addEventListener('pointermove', (e) => {
      last = e;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = last.target.closest && last.target.closest('.glass');
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${last.clientX - r.left}px`);
        el.style.setProperty('--my', `${last.clientY - r.top}px`);
      });
    }, { passive: true });
  },

  // Motion: efek tekan "kenyal" pada tombol
  pressFeedback() {
    document.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('.pressable');
      if (!el || this.reduce) return;
      animate(el, { scale: 0.94 }, springPress);
      const up = () => {
        animate(el, { scale: 1 }, springRelease);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
      };
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
  },

  // Motion: transisi antar halaman
  async pageOut(el) {
    if (this.reduce) return;
    await animate(el, { opacity: 0, y: -10, filter: 'blur(6px)' }, { duration: 0.18, ease: 'easeIn' }).finished;
  },
  pageIn(el) {
    if (this.reduce) { el.style.opacity = 1; return; }
    animate(el, { opacity: [0, 1], y: [16, 0], filter: ['blur(8px)', 'blur(0px)'] }, { duration: 0.5, ease: [0.22, 1, 0.36, 1] });
  },

  // Motion: sheet / modal
  sheetIn(backdrop, sheet) {
    if (this.reduce) return;
    animate(backdrop, { opacity: [0, 1] }, { duration: 0.25 });
    const mobile = matchMedia('(max-width: 900px)').matches;
    animate(sheet, mobile ? { y: ['100%', '0%'] } : { opacity: [0, 1], scale: [0.94, 1], y: [24, 0] }, springSoft);
  },
  async sheetOut(backdrop, sheet) {
    if (this.reduce) return;
    const mobile = matchMedia('(max-width: 900px)').matches;
    animate(backdrop, { opacity: 0 }, { duration: 0.2 });
    await animate(sheet, mobile ? { y: '100%' } : { opacity: 0, scale: 0.96, y: 16 }, { duration: 0.22, ease: 'easeIn' }).finished;
  },
  pop(el) {
    if (this.reduce || !el) return;
    animate(el, { scale: [0.85, 1], opacity: [0, 1] }, { type: 'spring', stiffness: 500, damping: 20 });
  },
  toastIn(el) { if (!this.reduce) animate(el, { y: [30, 0], opacity: [0, 1], scale: [0.9, 1] }, springSoft); },
  async toastOut(el) { if (!this.reduce) await animate(el, { y: 20, opacity: 0 }, { duration: 0.2 }).finished; },

  killScroll() {
    if (this.ctx) { this.ctx.revert(); this.ctx = null; }
    if (this.mm) { this.mm.revert(); this.mm = null; }
  },

  // GSAP + ScrollTrigger untuk isi halaman
  setupScroll(root, { reveal = true } = {}) {
    this.killScroll();
    if (this.reduce) { ScrollTrigger.refresh(); return; }

    this.ctx = gsap.context(() => {
      if (reveal) {
        // Judul hero: kata demi kata
        const words = root.querySelectorAll('.hero-word > span');
        if (words.length) gsap.from(words, { yPercent: 115, rotate: 4, duration: 1, ease: 'expo.out', stagger: 0.06, delay: 0.05 });

        gsap.utils.toArray(root.querySelectorAll('.reveal')).forEach((el) => {
          gsap.from(el, {
            y: 46, opacity: 0, filter: 'blur(10px)', duration: 1, ease: 'power3.out', clearProps: 'transform,filter,opacity',
            scrollTrigger: { trigger: el, start: 'top 90%', once: true },
          });
        });

        gsap.utils.toArray(root.querySelectorAll('[data-stagger]')).forEach((wrap) => {
          const kids = wrap.children;
          if (!kids.length) return;
          gsap.from(kids, {
            y: 28, opacity: 0, scale: 0.97, duration: 0.8, ease: 'power3.out', stagger: 0.07, clearProps: 'transform,opacity',
            scrollTrigger: { trigger: wrap, start: 'top 88%', once: true },
          });
        });

        gsap.utils.toArray(root.querySelectorAll('[data-progress]')).forEach((bar) => {
          gsap.from(bar, { scaleX: 0, transformOrigin: 'left center', duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: bar, start: 'top 95%', once: true } });
        });

        gsap.utils.toArray(root.querySelectorAll('[data-count]')).forEach((el) => {
          const end = Number(el.dataset.count) || 0;
          const o = { v: 0 };
          gsap.to(o, {
            v: end, duration: 1.6, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString('id-ID'); },
            scrollTrigger: { trigger: el, start: 'top 95%', once: true },
          });
        });
      }

      // Parallax ringan
      gsap.utils.toArray(root.querySelectorAll('[data-parallax]')).forEach((el) => {
        gsap.to(el, { yPercent: Number(el.dataset.parallax) || -20, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
    }, root);

    // Latar foto: jam muncul dari balik objek, parallax scroll & pointer
    const hero = root.querySelector('.wall-hero:not(.mini)');
    if (hero) {
      const layers = hero.querySelectorAll('.wall-layer');
      const clock = hero.querySelector('.wall-clock');
      this.ctx.add(() => {
        if (reveal) {
          gsap.from(layers, { scale: 1.12, duration: 1.8, ease: 'expo.out' });
          gsap.from(clock.children, { yPercent: 35, opacity: 0, filter: 'blur(14px)', duration: 1.5, ease: 'expo.out', stagger: 0.12, delay: 0.15, clearProps: 'filter' });
          gsap.from(hero.querySelectorAll('.wall-bottom > *, .wall-edit'), { y: 30, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1, delay: 0.5, clearProps: 'transform,opacity' });
        }
        gsap.to(clock, { yPercent: 28, opacity: 0.15, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
        gsap.to(layers, { scale: 1.08, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      });
      if (matchMedia('(pointer: fine)').matches) {
        const lx = gsap.quickTo(layers, 'x', { duration: 0.9, ease: 'power3.out' });
        const ly = gsap.quickTo(layers, 'y', { duration: 0.9, ease: 'power3.out' });
        const cx = gsap.quickTo(clock, 'x', { duration: 0.9, ease: 'power3.out' });
        const onMove = (e) => {
          const r = hero.getBoundingClientRect();
          const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
          lx(dx * -14); ly(dy * -10); cx(dx * 22);
        };
        const onLeave = () => { lx(0); ly(0); cx(0); };
        hero.addEventListener('pointermove', onMove);
        hero.addEventListener('pointerleave', onLeave);
        this.ctx.add(() => () => { hero.removeEventListener('pointermove', onMove); hero.removeEventListener('pointerleave', onLeave); });
      }
    }

    requestAnimationFrame(() => ScrollTrigger.refresh());
  },
};
