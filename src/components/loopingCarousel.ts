/** Keep one visual copy of the sequence on each side of the original slides. */
export function setupLoopingCarousel(
  track: HTMLElement,
  dots: HTMLButtonElement[],
  controls?: { previous: HTMLButtonElement; next: HTMLButtonElement },
  options: { centered?: boolean; autoplayMs?: number } = {},
) {
  if (track.dataset.loopReady) return;
  const originals = Array.from(track.children) as HTMLElement[];
  if (originals.length < 2) {
    if (controls) controls.previous.disabled = controls.next.disabled = true;
    dots[0]?.setAttribute('aria-current', 'true');
    return;
  }
  track.dataset.loopReady = 'true';

  const copies = () => originals.map((original) => {
    const copy = original.cloneNode(true) as HTMLElement;
    copy.inert = true;
    copy.setAttribute('aria-hidden', 'true');
    return copy;
  });

  track.prepend(...copies());
  track.append(...copies());

  const slides = Array.from(track.children) as HTMLElement[];
  const count = originals.length;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const position = (index: number) => {
    const slide = slides[index];
    return slide.offsetLeft - (options.centered ? (track.clientWidth - slide.offsetWidth) / 2 : 0);
  };
  const realIndex = (index: number) => index % count;
  let active = 0;
  let target: number | undefined;
  let settleTimer: number | undefined;

  function nearest() {
    return slides.reduce((closest, _, index) =>
      Math.abs(position(index) - track.scrollLeft) < Math.abs(position(closest) - track.scrollLeft)
        ? index : closest, count);
  }

  function sync(index: number) {
    active = index;
    dots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === active);
      dot.setAttribute('aria-current', String(i === active));
    });
  }

  function settle() {
    window.clearTimeout(settleTimer);
    if (!track.clientWidth) return;
    const index = nearest();
    target = undefined;
    sync(realIndex(index));
    // The copies and originals align exactly, so this jump is invisible.
    if (index < count || index >= count * 2) {
      track.scrollTo({ left: position(count + active), behavior: 'instant' });
    }
  }

  function goTo(index: number) {
    if (!track.clientWidth || index < 0 || index >= slides.length) return;
    if (Math.abs(position(index) - track.scrollLeft) < 1) return;
    target = index;
    track.scrollTo({ left: position(index), behavior: motion.matches ? 'instant' : 'smooth' });
  }

  function step(direction: number) {
    goTo((target ?? nearest()) + direction);
  }

  track.addEventListener('scroll', () => {
    sync(realIndex(nearest()));
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(settle, 160);
  }, { passive: true });
  track.addEventListener('scrollend', settle);
  track.addEventListener('pointerdown', () => { target = undefined; }, { passive: true });
  track.addEventListener('keydown', (event) => {
    if (event.target !== track || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  });

  controls?.previous.addEventListener('click', () => step(-1));
  controls?.next.addEventListener('click', () => step(1));
  dots.forEach((dot, index) => dot.addEventListener('click', () => {
    const current = target ?? nearest();
    const matches = [index, index + count, index + count * 2];
    goTo(matches.reduce((closest, candidate) =>
      Math.abs(candidate - current) < Math.abs(closest - current) ? candidate : closest));
  }));

  function alignOriginal() {
    if (!track.clientWidth) return;
    target = undefined;
    track.scrollTo({ left: position(count + active), behavior: 'instant' });
  }

  sync(0);
  alignOriginal();
  let previousWidth = track.clientWidth;
  new ResizeObserver(() => {
    if (track.clientWidth === previousWidth) return;
    previousWidth = track.clientWidth;
    alignOriginal();
  }).observe(track);

  if (options.autoplayMs) {
    const root = track.parentElement!;
    let hovering = false;
    let interacting = false;
    let autoplayTimer = 0;

    function restartAutoplay() {
      window.clearInterval(autoplayTimer);
      autoplayTimer = window.setInterval(() => {
        if (motion.matches || hovering || interacting || document.hidden || !track.isConnected ||
          !track.clientWidth || target !== undefined || root.matches(':focus-within') &&
          !!root.querySelector(':focus-visible')) return;
        step(1);
      }, options.autoplayMs);
    }

    motion.addEventListener('change', restartAutoplay);

    root.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') hovering = true;
    });
    root.addEventListener('pointerleave', () => {
      hovering = false;
      restartAutoplay();
    });
    track.addEventListener('pointerdown', () => { interacting = true; });
    function endInteraction() {
      if (!interacting) return;
      interacting = false;
      restartAutoplay();
    }

    window.addEventListener('pointerup', endInteraction, { capture: true });
    window.addEventListener('pointercancel', endInteraction, { capture: true });
    window.addEventListener('blur', () => {
      hovering = false;
      endInteraction();
    });
    dots.forEach(dot => dot.addEventListener('click', restartAutoplay));
    restartAutoplay();
  }
}
