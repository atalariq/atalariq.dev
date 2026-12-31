// The name in three dimensions. Each letter stands up from its partition, and
// the pointer is the lamp. The page underneath stays as it is: this file only
// draws the letters and their shadows over the partitions, and home.css hides
// the flat letters once it runs. Without WebGL nothing changes.
import {
  AmbientLight, BufferAttribute, BufferGeometry, Camera, Color, DirectionalLight, DoubleSide, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PCFShadowMap, PlaneGeometry, Scene, ShadowMaterial, WebGLRenderer,
} from "three";

const FAR = 2600; // from the eye to the disk, in pixels

/** "M0 100V30L50 6Z" as lists of points. */
function strokes(path) {
  const lines = [];
  let line;
  let x = 0;
  let y = 0;
  for (const [, command, values] of path.matchAll(/([MLHVZ])([^MLHVZ]*)/g)) {
    const n = values.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (command === "Z") {
      line.closed = true;
      continue;
    }
    if (command === "H") n.splice(1, 0, y);
    if (command === "V") n.unshift(x);
    for (let i = 0; i < n.length; i += 2) {
      [x, y] = [n[i], n[i + 1]];
      if (command === "M" && i === 0) lines.push((line = { points: [], closed: false }));
      line.points.push([x, y]);
    }
  }
  return lines;
}

/** The two edges of a stroke at each point, with mitred corners as in SVG. */
function edges({ points, closed }, half) {
  const count = points.length;
  const normal = (i, j) => {
    const dx = points[j][0] - points[i][0];
    const dy = points[j][1] - points[i][1];
    const size = Math.hypot(dx, dy) || 1;
    return [-dy / size, dx / size];
  };
  return points.map(([x, y], i) => {
    const before = i > 0 ? normal(i - 1, i) : closed ? normal(count - 1, 0) : null;
    const after = i < count - 1 ? normal(i, i + 1) : closed ? normal(count - 1, 0) : null;
    const a = before ?? after;
    const b = after ?? before;
    const grow = half / Math.max(0.25, 1 + a[0] * b[0] + a[1] * b[1]);
    const mx = (a[0] + b[0]) * grow;
    const my = (a[1] + b[1]) * grow;
    return [x + mx, y + my, x - mx, y - my];
  });
}

const context = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
/** Any CSS colour, oklch included, for three.js. */
function colour(css) {
  context.fillStyle = css;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return new Color(`rgb(${r},${g},${b})`);
}

export function stand(disk, parts) {
  const canvas = document.createElement("canvas");
  // Asked for here, because three.js logs an error when there is no WebGL. A
  // browser that would draw this on the processor keeps the flat letters: the
  // rest of the page, the terminal too, would have to wait for every frame.
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  canvas.className = "letters";
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new Camera();
  const lamp = new DirectionalLight(0xffffff, 2.6);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(1024);
  lamp.shadow.radius = 2;
  lamp.shadow.bias = -0.002;
  const floor = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ opacity: 0.34 }));
  floor.receiveShadow = true;
  scene.add(new AmbientLight(0xffffff, 1.1), lamp, lamp.target, floor);

  const letters = parts.map((part) => {
    const svg = part.querySelector("svg");
    const lines = strokes(svg.querySelector("path").getAttribute("d"));
    const spans = lines.reduce((sum, line) => sum + line.points.length - (line.closed ? 0 : 1), 0);
    // For each span: a face (2 triangles), two sides (4) and two ends (4).
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(spans * 30 * 3), 3));
    geometry.addGroup(0, spans * 6, 0);
    geometry.addGroup(spans * 6, spans * 24, 1);
    const ink = colour(getComputedStyle(svg).color);
    const tone = colour(getComputedStyle(part).getPropertyValue("--tone"));
    const face = new MeshBasicMaterial({ color: ink, side: DoubleSide, transparent: true });
    const side = new MeshLambertMaterial({ color: tone.clone().lerp(ink, 0.3), side: DoubleSide, flatShading: true, transparent: true });
    const mesh = new Mesh(geometry, [face, side]);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { part, svg, lines, spans, mesh, geometry, materials: [face, side], height: 0 };
  });

  let width = 0;
  let height = 0;
  const size = () => {
    width = disk.clientWidth;
    height = disk.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height);
    floor.scale.set(width * 1.2, height * 1.2, 1);
    const shadow = lamp.shadow.camera;
    Object.assign(shadow, { left: -width / 2 - 200, right: width / 2 + 200, top: height / 2 + 200, bottom: -height / 2 - 200, near: 10, far: 4000 });
    shadow.updateProjectionMatrix();
    letters.forEach(shape);
  };

  /** Builds a letter one unit high. Its height is a scale, so a frame costs little. */
  function shape(letter) {
    const { part, svg, lines, spans, geometry } = letter;
    const stroke = (letter.stroke = parseFloat(getComputedStyle(svg).strokeWidth));
    const up = 1;
    // Where the flat letter is, measured from the middle of the disk.
    const left = part.offsetLeft + part.offsetParent.offsetLeft + stroke * 1.05 - width / 2;
    const top = height / 2 - part.offsetTop - stroke * 1.05;
    const w = Math.max(0, part.offsetWidth - stroke * 2.1) / 100;
    const h = Math.max(0, part.offsetHeight - stroke * 2.1 - 36) / 100;
    const at = geometry.attributes.position.array;
    let front = 0;
    let rest = spans * 18;
    const quad = (o, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) => {
      at.set([ax, ay, az, bx, by, bz, cx, cy, cz, ax, ay, az, cx, cy, cz, dx, dy, dz], o);
      return o + 18;
    };
    for (const line of lines) {
      const placed = { closed: line.closed, points: line.points.map(([x, y]) => [left + x * w, top - y * h]) };
      const edge = edges(placed, stroke / 2);
      const last = line.closed ? edge.length : edge.length - 1;
      for (let i = 0; i < last; i++) {
        const [ax, ay, bx, by] = edge[i];
        const [dx, dy, cx, cy] = edge[(i + 1) % edge.length];
        front = quad(front, ax, ay, up, bx, by, up, cx, cy, up, dx, dy, up);
        // The walls stop just under the face, or they would show through it
        // where two strokes meet. Only the open ends of a line have an end wall.
        const wall = 0.97;
        const first = !line.closed && i === 0 ? wall : 0;
        const final = !line.closed && i === last - 1 ? wall : 0;
        rest = quad(rest, ax, ay, 0, dx, dy, 0, dx, dy, wall, ax, ay, wall);
        rest = quad(rest, bx, by, 0, cx, cy, 0, cx, cy, wall, bx, by, wall);
        rest = quad(rest, ax, ay, 0, bx, by, 0, bx, by, first, ax, ay, first);
        rest = quad(rest, dx, dy, 0, cx, cy, 0, cx, cy, final, dx, dy, final);
      }
    }
    geometry.attributes.position.needsUpdate = true;
  }

  // The eye drifts after the pointer.
  let eyeX = 0;
  let eyeY = 0;
  let ready = false;
  size();
  new ResizeObserver(size).observe(disk);
  canvas.addEventListener("webglcontextlost", () => {
    disk.classList.remove("standing");
    ready = false;
  });
  canvas.addEventListener("webglcontextrestored", () => (ready = true));
  disk.querySelector(".new").append(canvas);
  ready = true;

  /** Draws one frame. `look` is the pointer, from -1 to 1 on both axes. */
  return function draw(look, lift, seen) {
    if (!ready || !width) return;
    eyeX += (look.x * 900 - eyeX) * 0.06;
    eyeY += (-look.y * 420 - eyeY) * 0.06;
    // The disk stays exactly on the page while the eye moves around it.
    const near = 100;
    const k = near / FAR;
    camera.position.set(eyeX, eyeY, FAR);
    camera.projectionMatrix.makePerspective(
      (-width / 2 - eyeX) * k, (width / 2 - eyeX) * k, (height / 2 - eyeY) * k, (-height / 2 - eyeY) * k, near, FAR * 2,
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    lamp.position.set(look.x * width * 0.45 - 260, -look.y * height * 0.5 + 520, 1100);

    letters.forEach((letter, i) => {
      const goal = (1 + 1.15 * (lift[i] - 1)) * seen[i];
      letter.height += (goal - letter.height) * 0.09;
      letter.mesh.visible = seen[i] > 0.01;
      if (!letter.mesh.visible) return;
      letter.mesh.scale.z = Math.max(0.5, letter.height * letter.stroke);
      for (const material of letter.materials) Object.assign(material, { opacity: seen[i], transparent: seen[i] < 1 });
    });
    renderer.render(scene, camera);
    disk.classList.add("standing");
  };
}
