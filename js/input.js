export function attachInput({ onMove, onWait, onMenu, onUse, onThrow, onToggleLog, onExport, onZoom }) {
  const moves = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    z: [0, -1],
    w: [0, -1],
    s: [0, 1],
    q: [-1, 0],
    a: [-1, 0],
    d: [1, 0],
    k: [0, -1],
    j: [0, 1],
    h: [-1, 0],
    l: [1, 0],
  };
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (moves[k]) {
      e.preventDefault();
      onMove(moves[k][0], moves[k][1]);
    } else if (k === '.' || k === ' ') {
      e.preventDefault();
      onWait();
    } else if (k >= '1' && k <= '9') {
      e.preventDefault();
      onUse(Number(k) - 1);
    } else if (k === 't') {
      e.preventDefault();
      onThrow();
    } else if (k === 'l') {
      e.preventDefault();
      onToggleLog();
    } else if (k === 'e') {
      e.preventDefault();
      onExport();
    } else if (!e.ctrlKey && !e.metaKey && (k === '-' || k === '_')) {
      e.preventDefault();
      onZoom(-1);
    } else if (!e.ctrlKey && !e.metaKey && (k === '+' || k === '=')) {
      e.preventDefault();
      onZoom(1);
    } else if (k === 'Escape') {
      e.preventDefault();
      onMenu();
    }
  });

  document.querySelectorAll('[data-move]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const [dx, dy] = btn.dataset.move.split(',').map(Number);
      onMove(dx, dy);
    });
  });
  const waitBtn = document.querySelector('[data-wait]');
  if (waitBtn) {
    waitBtn.addEventListener('click', (e) => {
      e.preventDefault();
      onWait();
    });
  }
  const menuBtn = document.querySelector('[data-menu]');
  if (menuBtn) {
    menuBtn.addEventListener('click', (e) => {
      e.preventDefault();
      onMenu();
    });
  }
  const throwBtn = document.querySelector('[data-throw]');
  if (throwBtn) {
    throwBtn.addEventListener('click', (e) => {
      e.preventDefault();
      onThrow();
    });
  }
  document.querySelectorAll('[data-logtoggle]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      onToggleLog();
    });
  });
  document.querySelectorAll('[data-export]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      onExport();
    });
  });
  document.querySelectorAll('[data-zoom]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      onZoom(Number(btn.dataset.zoom));
    });
  });
}
