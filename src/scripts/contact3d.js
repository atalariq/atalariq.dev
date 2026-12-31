// Second Three.js signature moment for #contact: a crisp architectural 3D
// wireframe + faceted partition emblem with an orbital blueprint grid that
// reacts to pointer movement. Lazy-loaded and paused when offscreen.
import {
  AmbientLight,
  Color,
  DirectionalLight,
  EdgesGeometry,
  GridHelper,
  Group,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  Scene,
  TorusGeometry,
  WebGLRenderer,
} from "three";

const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", {
  willReadFrequently: true,
});
function cssColor(val, fallback) {
  try {
    ctx.fillStyle = val || fallback;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return new Color(`rgb(${r},${g},${b})`);
  } catch {
    return new Color(fallback);
  }
}

export function mountContact3D(host) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;

  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  canvas.className = "contact-gl";
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);

  const style = getComputedStyle(host);
  const accent = cssColor(style.getPropertyValue("--accent").trim(), "#e58e49");
  const warning = cssColor(style.getPropertyValue("--warning").trim(), "#e2b95b");
  const info = cssColor(style.getPropertyValue("--info").trim(), "#6da7d6");
  const border = cssColor(style.getPropertyValue("--border").trim(), "#3c434f");
  const ink = cssColor(style.getPropertyValue("--bg-dim").trim(), "#191c22");

  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0.8, 6.2);

  scene.add(new AmbientLight(0xffffff, 0.9));
  const key = new DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 5, 6);
  const rim = new DirectionalLight(info, 1.2);
  rim.position.set(-5, -3, 3);
  scene.add(key, rim);

  const rig = new Group();
  rig.position.set(1.35, 0.05, 0);
  scene.add(rig);

  // Outer partitioned ring (nod to the Q / disk motif)
  const ringGeo = new TorusGeometry(1.55, 0.14, 12, 36);
  const ring = new Mesh(
    ringGeo,
    new MeshLambertMaterial({ color: accent, flatShading: true, transparent: true, opacity: 0.78 }),
  );
  const ringWire = new LineSegments(
    new EdgesGeometry(ringGeo, 20),
    new LineBasicMaterial({ color: warning, transparent: true, opacity: 0.55 }),
  );
  rig.add(ring, ringWire);

  // Inner faceted core
  const coreGeo = new IcosahedronGeometry(0.82, 0);
  const core = new Mesh(
    coreGeo,
    new MeshLambertMaterial({ color: ink, flatShading: true }),
  );
  const coreWire = new LineSegments(
    new EdgesGeometry(coreGeo),
    new LineBasicMaterial({ color: info, transparent: true, opacity: 0.85 }),
  );
  const coreGroup = new Group();
  coreGroup.add(core, coreWire);
  rig.add(coreGroup);

  // Subtle architectural floor grid
  const grid = new GridHelper(16, 20, border, border);
  grid.position.set(0, -2.15, -1.5);
  grid.rotation.x = 0.08;
  grid.material.transparent = true;
  grid.material.opacity = 0.28;
  scene.add(grid);

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Beside the words, never under them: the right 40% of a wide screen,
    // floating cleanly above the social divider line.
    const half = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z * camera.aspect;
    rig.position.set(w < 800 ? 0 : half * 0.58, w < 800 ? 0 : 0.16, 0);
    rig.scale.setScalar(w < 800 ? 0.72 : Math.min(0.72, half * 0.175));
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  let targetX = 0;
  let targetY = 0;
  let active = false;
  let raf = 0;

  const onMove = (e) => {
    if (e.pointerType !== "mouse") return;
    const r = host.getBoundingClientRect();
    targetX = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
    targetY = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
  };
  host.addEventListener("pointermove", onMove, { passive: true });

  const tick = (t) => {
    if (!active) return;
    const sec = t * 0.00055;
    rig.rotation.y += (sec + targetX * 0.65 - rig.rotation.y) * 0.045;
    rig.rotation.x += (0.35 + targetY * 0.35 - rig.rotation.x) * 0.045;
    coreGroup.rotation.y = -sec * 1.4;
    coreGroup.rotation.z = sec * 0.7;
    grid.position.z = -1.5 + ((t * 0.00025) % 0.8);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  };

  const io = new IntersectionObserver(
    (entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      if (visible && !active) {
        active = true;
        raf = requestAnimationFrame(tick);
      } else if (!visible && active) {
        active = false;
        cancelAnimationFrame(raf);
      }
    },
    { rootMargin: "120px" },
  );
  io.observe(host);

  return () => {
    active = false;
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    host.removeEventListener("pointermove", onMove);
    renderer.dispose();
    canvas.remove();
  };
}
