import { useEffect } from 'react';

/**
 * Spatial D-Pad / arrow-key navigation for TV remote controls + idle ambient timer.
 */
export function useTVNavigation({ idleSeconds = 180, onIdle, onBack, disabled = false }) {
  useEffect(() => {
    let idleTimer = null;

    const resetIdle = () => {
      clearTimeout(idleTimer);
      if (idleSeconds > 0 && onIdle) {
        idleTimer = setTimeout(onIdle, idleSeconds * 1000);
      }
    };

    const moveFocus = (direction) => {
      const candidates = Array.from(document.querySelectorAll('.tv-focusable'))
        .filter((el) => !el.disabled && el.offsetParent !== null);
      if (candidates.length === 0) return;

      const active = document.activeElement;
      if (!active || !candidates.includes(active)) {
        candidates[0].focus();
        return;
      }

      const cur = active.getBoundingClientRect();
      const cx = cur.left + cur.width / 2;
      const cy = cur.top + cur.height / 2;

      let best = null;
      let bestScore = Infinity;

      for (const el of candidates) {
        if (el === active) continue;
        const r = el.getBoundingClientRect();
        const ex = r.left + r.width / 2;
        const ey = r.top + r.height / 2;
        const dx = ex - cx;
        const dy = ey - cy;

        const valid =
          (direction === 'ArrowRight' && dx > 10) ||
          (direction === 'ArrowLeft' && dx < -10) ||
          (direction === 'ArrowDown' && dy > 10) ||
          (direction === 'ArrowUp' && dy < -10);

        if (!valid) continue;

        const primary = direction === 'ArrowLeft' || direction === 'ArrowRight' ? Math.abs(dx) : Math.abs(dy);
        const secondary = direction === 'ArrowLeft' || direction === 'ArrowRight' ? Math.abs(dy) : Math.abs(dx);
        const score = primary + secondary * 2.2;
        if (score < bestScore) {
          bestScore = score;
          best = el;
        }
      }

      if (best) {
        best.focus();
        best.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      }
    };

    const onKeyDown = (e) => {
      resetIdle();
      if (disabled) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        moveFocus(e.key);
      } else if (e.key === 'Escape' || e.key === 'Backspace') {
        if (onBack) {
          e.preventDefault();
          onBack();
        }
      }
    };

    const onActivity = () => resetIdle();

    resetIdle();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousemove', onActivity);
    window.addEventListener('touchstart', onActivity);

    return () => {
      clearTimeout(idleTimer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousemove', onActivity);
      window.removeEventListener('touchstart', onActivity);
    };
  }, [idleSeconds, onIdle, onBack, disabled]);
}
