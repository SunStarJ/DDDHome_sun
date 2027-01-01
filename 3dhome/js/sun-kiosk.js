import { Raycaster } from 'three';
import { home, camera, canvas } from './scene.js';
import { toast } from './utils.js';

export function setupKiosk(wallDisplay = false) {
  const button = document.getElementById('sun-kiosk');
  const page = document.documentElement;
  let localOnly = wallDisplay;

  const dock = document.getElementById('mode-tabs');
  let timer;
  function reveal() {
    clearTimeout(timer);
    document.body.classList.remove('sun-idle');
    if (!document.body.classList.contains('sun-kiosk')) return;
    timer = setTimeout(() => {
      if (dock.matches(':has(:active)')) return;
      document.body.classList.add('sun-idle');
    }, 4000);
  }
  const picker = new Raycaster();
  function hitsModel(x, y) {
    const rect = canvas.getBoundingClientRect();
    picker.setFromCamera({
      x: 2 * (x - rect.left) / rect.width - 1,
      y: 1 - 2 * (y - rect.top) / rect.height,
    }, camera);
    const hits = [];
    home.traverseVisible(object => {
      if (!hits.length && object.isMesh && object.material.visible !== false && object.material.opacity !== 0) {
        picker.intersectObject(object, false, hits);
      }
    });
    return hits.length > 0;
  }

  let tap;
  const cancel = () => { tap = null; };
  const moved = e => Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8;
  window.addEventListener('pointerdown', e => {
    cancel();
    if (!document.body.classList.contains('sun-kiosk') || e.target !== canvas ||
        !e.isPrimary || e.button !== 0) return;
    tap = { id: e.pointerId, x: e.clientX, y: e.clientY, start: e.timeStamp };
  }, true);
  window.addEventListener('pointermove', e => {
    if (tap?.id === e.pointerId && moved(e)) cancel();
  }, true);
  window.addEventListener('pointercancel', cancel, true);
  window.addEventListener('blur', cancel);
  window.addEventListener('pointerup', e => {
    if (tap?.id !== e.pointerId) return;
    const shortTap = !moved(e) && e.timeStamp - tap.start < 500;
    cancel();
    if (shortTap && e.target === canvas && !hitsModel(e.clientX, e.clientY)) reveal();
  }, true);
  window.addEventListener('keydown', reveal, true);
  dock.addEventListener('focusin', reveal);
  dock.addEventListener('click', reveal);

  function sync() {
    const active = localOnly || document.fullscreenElement === page;
    document.body.classList.toggle('sun-kiosk', active);
    if (wallDisplay && window.parent !== window) {
      window.parent.dispatchEvent(new CustomEvent('hass-kiosk-mode', { detail: { enable: active } }));
    }
    reveal();
    window.dispatchEvent(new Event('sun-kiosk-change'));
    button.setAttribute('aria-pressed', String(active));
    button.title = active ? '退出大屏模式' : '开启大屏模式';
  }

  button.onclick = async () => {
    if (localOnly) {
      localOnly = false;
      sync();
      return;
    }
    if (document.fullscreenElement === page) {
      try {
        await document.exitFullscreen();
      } catch {
        toast('请按 Esc 退出全屏', 'warn');
      }
      return;
    }
    try {
      if (!document.fullscreenEnabled) throw new Error('Fullscreen unavailable');
      await page.requestFullscreen();
    } catch {
      localOnly = true;
      toast('当前窗口不允许全屏，已开启页内大屏模式', 'warn');
    }
    sync();
  };
  if (wallDisplay && window.parent !== window) {
    window.addEventListener('pagehide', () => {
      window.parent.dispatchEvent(new CustomEvent('hass-kiosk-mode', { detail: { enable: false } }));
    });
  }
  document.addEventListener('fullscreenchange', sync);
  window.addEventListener('keydown', (event) => {
    if (localOnly && event.key === 'Escape') {
      localOnly = false;
      sync();
    }
  });
  sync();
}
