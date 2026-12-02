// Carousel horizontal yang bisa digeser dengan: tombol panah, seret mouse, trackpad,
// shift + scroll, tombol keyboard kiri/kanan, dan swipe di layar sentuh.
// Struktur HTML:
//   <div data-carousel>
//     ... [data-car-prev] [data-car-next] (opsional)
//     <div data-car-track> item item item </div>
//     <div class="car-progress"><span></span></div> (opsional)
//   </div>

export function initCarousels(root = document) {
  root.querySelectorAll('[data-carousel]').forEach((c) => {
    if (c._car) c._car.destroy();
    const track = c.querySelector('[data-car-track]');
    if (!track) return;
    const prev = c.querySelector('[data-car-prev]');
    const next = c.querySelector('[data-car-next]');
    const thumb = c.querySelector('.car-progress span');

    const gap = () => parseFloat(getComputedStyle(track).columnGap) || 16;
    // Geser sebanyak kartu yang terlihat penuh (minimal satu kartu)
    const step = () => {
      const item = track.firstElementChild;
      if (!item) return track.clientWidth * 0.8;
      const w = item.getBoundingClientRect().width + gap();
      return Math.max(1, Math.floor((track.clientWidth + gap()) / w)) * w;
    };

    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      const x = track.scrollLeft;
      const over = max > 4;
      c.classList.toggle('car-scrollable', over);
      c.classList.toggle('at-start', x <= 4);
      c.classList.toggle('at-end', x >= max - 4);
      if (prev) prev.disabled = !over || x <= 4;
      if (next) next.disabled = !over || x >= max - 4;
      if (thumb) {
        const w = over ? Math.max(12, (track.clientWidth / track.scrollWidth) * 100) : 100;
        thumb.style.width = `${w}%`;
        thumb.style.left = over ? `${(x / max) * (100 - w)}%` : '0%';
      }
    };

    const go = (dir) => track.scrollBy({ left: dir * step(), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const onPrev = (e) => { e.preventDefault(); go(-1); };
    const onNext = (e) => { e.preventDefault(); go(1); };
    const onKey = (e) => {
      if (e.target !== track) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    };

    // Seret dengan mouse
    let drag = null;
    const onDown = (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, left: track.scrollLeft, moved: false };
    };
    const onMove = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 6) {
        drag.moved = true;
        track.classList.add('dragging');
        track.setPointerCapture(e.pointerId);
      }
      if (drag.moved) track.scrollLeft = drag.left - dx;
    };
    const onUp = (e) => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      track.classList.remove('dragging');
      if (track.hasPointerCapture && track.hasPointerCapture(e.pointerId)) track.releasePointerCapture(e.pointerId);
      if (moved) {
        // Cegah klik kartu setelah menyeret
        const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
        track.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => track.removeEventListener('click', stop, { capture: true }), 50);
      }
    };

    prev && prev.addEventListener('click', onPrev);
    next && next.addEventListener('click', onNext);
    track.addEventListener('keydown', onKey);
    track.addEventListener('scroll', update, { passive: true });
    track.addEventListener('pointerdown', onDown);
    track.addEventListener('pointermove', onMove);
    track.addEventListener('pointerup', onUp);
    track.addEventListener('pointercancel', onUp);
    const ro = new ResizeObserver(update);
    ro.observe(track);
    update();

    c._car = {
      destroy() {
        prev && prev.removeEventListener('click', onPrev);
        next && next.removeEventListener('click', onNext);
        track.removeEventListener('keydown', onKey);
        track.removeEventListener('scroll', update);
        track.removeEventListener('pointerdown', onDown);
        track.removeEventListener('pointermove', onMove);
        track.removeEventListener('pointerup', onUp);
        track.removeEventListener('pointercancel', onUp);
        ro.disconnect();
      },
    };
  });
}
