export const profiles = [
  { name: '清晰', ratio: 1.25, shadow: 2048, particles: 400, weatherMs: 33 },
  { name: '均衡', ratio: 1, shadow: 1024, particles: 240, weatherMs: 49 },
  { name: '轻量', ratio: .8, shadow: 512, particles: 140, weatherMs: 66 },
  { name: '节能', ratio: .65, shadow: 512, particles: 70, weatherMs: 99 },
];

export function createMonitor() {
  let tier = 0, previous, elapsed = 0, frames = 0, slow = 0, fast = 0, fps;
  function reset() {
    previous = fps = undefined;
    elapsed = frames = slow = fast = 0;
  }
  return {
    get profile() { return profiles[tier]; },
    reading(now) {
      if (now - previous > 500) return undefined;
      return elapsed >= 400 ? frames * 1000 / elapsed : fps;
    },
    // Only adjacent WebGL draws count. HUD refreshes and idle gaps end a sample.
    record(now, drawn, adaptive = true) {
      if (!drawn || now - previous > 500 || now <= previous) reset();
      if (!drawn) return false;
      const gap = now - previous;
      previous = now;
      if (!Number.isFinite(gap)) return false;
      elapsed += gap;
      frames++;
      if (elapsed < 2000) return false;
      fps = frames * 1000 / elapsed;
      elapsed = frames = 0;
      if (!adaptive) return false;
      slow = fps < 25 ? slow + 1 : 0;
      fast = fps >= 40 ? fast + 1 : 0;
      const next = slow >= 3 ? Math.min(tier+1,profiles.length-1) : fast >= 15 ? Math.max(0,tier-1) : tier;
      if (next === tier) return false;
      tier = next;
      reset();
      return true;
    },
  };
}

export const monitor = createMonitor();

// Timing is local to the display. Never block the rendering thread for GPU results.
export function createTimings() {
  let gl, ext, pending, last = -Infinity, cpu, gpu, sampled;
  function poll() {
    if (!pending) return;
    if (gl.isContextLost() || gl.getParameter(ext.GPU_DISJOINT_EXT)) {
      if (!gl.isContextLost()) gl.deleteQuery(pending);
      pending = gpu = undefined;
      return;
    }
    if (!gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE)) return;
    const ns = gl.getQueryParameter(pending,gl.QUERY_RESULT);
    gl.deleteQuery(pending);
    pending = undefined;
    if (ns > 0) gpu = ns / 1e6;
  }
  return {
    start(context, now) {
      if (now-last < 300 || context.isContextLost()) return false;
      if (gl !== context) {
        gl = context;
        gl.canvas.addEventListener('webglcontextrestored', () => {
          gl = ext = pending = gpu = undefined;
        }, { once: true });
        ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      }
      last = now;
      poll();
      if (!ext || pending || gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)) return false;
      pending = gl.createQuery();
      if (!pending) return false;
      gl.beginQuery(ext.TIME_ELAPSED_EXT,pending);
      return true;
    },
    end() { gl.endQuery(ext.TIME_ELAPSED_EXT); },
    mainThread(ms) { cpu = ms; sampled = performance.now(); },
    read() {
      poll();
      return { cpu, gpu, supported: !!ext, sampled };
    },
  };
}

export const timings = createTimings();
