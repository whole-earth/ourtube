// Align the newest message immediately, then ease the visible rows into place.
// The scrolling viewport and the composer never move.
export function revealLatest(log, animate) {
  log.scrollTop = log.scrollHeight;
  const latest = log.lastElementChild;
  if (!latest || !animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const gap = parseFloat(getComputedStyle(log).rowGap) || 0;
  const distance = Math.min(log.clientHeight, latest.offsetHeight + gap);
  const timing = { duration: 290, easing: 'cubic-bezier(.2,.8,.22,1)' };
  let covered = 0;
  for (
    let row = latest;
    row && covered < log.clientHeight + distance;
    row = row.previousElementSibling
  ) {
    row.animate(
      [{ transform: `translateY(${distance}px)` }, { transform: 'translateY(0)' }],
      timing,
    );
    covered += row.offsetHeight + gap;
  }
}
