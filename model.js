import { parts } from "./furniture.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function mount(host, data, fallback) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  const canvas = renderer.domElement;
  host.append(canvas);
  canvas.setAttribute("aria-label", "Open roof model of five classrooms");
  canvas.addEventListener("webglcontextlost", fallback);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-60, 60, 60, -60, 0.1, 500);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(data.width / 2, 2, data.depth / 2);
  camera.position.set(114, 147, 56).add(controls.target);
  controls.maxPolarAngle = 1.35;
  controls.minZoom = 0.65;
  controls.maxZoom = 4;
  controls.update();
  controls.saveState();
  const sun = new T.DirectionalLight(0xfff3da, 2.35);
  sun.target.position.copy(controls.target);
  sun.position.set(66, 140, -32).add(controls.target);
  Object.assign(sun.shadow.camera, {
    left: -69,
    right: 69,
    top: 69,
    bottom: -69,
    near: 1,
    far: 300,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.035;
  sun.castShadow = true;
  scene.add(sun, sun.target, new T.HemisphereLight(0xfaffff, 0xbac7c2, 1.95));
  const floors = {};
  function mesh(geo, color) {
    const m = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color, roughness: 0.86 }),
    );
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  }
  function slab(points, color) {
    const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
    const geo = new T.ExtrudeGeometry(shape, {
      depth: 1.22,
      bevelEnabled: false,
    })
      .rotateX(-Math.PI / 2)
      .translate(0, -1.22, 0);
    return mesh(geo, color);
  }
  slab(data.hall, 0xd9c6a5);
  for (const [id, , [x, z], points] of data.rooms) {
    floors[id] = slab(points, 0xadd4ca);
    const badge = document.createElement("span");
    badge.className = "roomTag";
    badge.textContent = id;
    host.append(badge);
    floors[id].userData = { badge, pos: new T.Vector3(x, 0.3, z) };
  }
  // Batch the architectural trim by finish.
  const groups = new Map(),
    paint = [],
    furniture = [];
  for (const { x, z, u, v, l, type, room, key } of data.segments) {
    function box(
      color,
      bottom,
      h,
      width,
      length = l,
      offset = l / 2,
      normal = 0,
    ) {
      const g = new T.BoxGeometry(length, h, width)
        .rotateY(-Math.atan2(v, u))
        .translate(
          x + u * offset - v * normal,
          bottom + h / 2,
          z + v * offset + u * normal,
        );
      if (!groups.has(color)) groups.set(color, []);
      groups.get(color).push(g);
    }
    const oak = 0xbd8050,
      frame = 0x355c55;
    if (type === "wall") {
      box(0xf9f6e8, 0, 8.9, 0.65, l + 0.63);
      const finish = mesh(
        new T.BoxGeometry(l, 8.4, 0.035)
          .rotateY(-Math.atan2(v, u))
          .translate(
            x + (u * l) / 2 - v * 0.338,
            4.68,
            z + (v * l) / 2 + u * 0.338,
          ),
        0xf9f6e8,
      );
      paint.push({ finish, room, key });
      box(frame, 8.9, 0.15, 0.69, l + 0.65);
      box(0x51746b, 0, 0.48, 0.72, l + 0.66);
    } else {
      for (const d of [0.08, l - 0.08]) box(frame, 0, 9, 0.66, 0.16, d);
      if (type === "door") {
        box(0xf6f1e5, 7, 2, 0.65);
        box(oak, 0, 7, 3.1, 0.16, 0.15, -1.55);
        box(0xe8b45c, 3, 0.22, 0.22, 0.36, 0.16, -2.75);
      } else {
        const sill = type === "roll" ? 0 : 2.7;
        if (sill) box(0xf9f6e8, 0, sill, 0.65);
        box(0x96ccdc, sill, 8.6 - sill, 0.08);
        box(frame, sill, 0.16, 0.85);
        box(frame, 8.6, 0.4, 0.67);
        box(frame, 6, 0.1, 0.23);
        box(frame, sill, 8.6 - sill, 0.23, 0.09);
      }
    }
  }
  for (const [color, geos] of groups) {
    mesh(mergeGeometries(geos), color);
    geos.forEach((g) => g.dispose());
  }
  function draw() {
    renderer.render(scene, camera);
    for (const {
      userData: { badge, pos },
    } of Object.values(floors)) {
      const p = pos.clone().project(camera);
      badge.style.left = (1 + p.x) * 50 + "%";
      badge.style.top = (1 - p.y) * 50 + "%";
    }
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const r =
      Math.hypot(data.width, data.depth) * Math.max(0.49, (0.53 * h) / w);
    Object.assign(camera, {
      top: r,
      bottom: -r,
      left: (-r * w) / h,
      right: (r * w) / h,
    });
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  controls.addEventListener("change", draw);
  resize();
  return {
    furnish({ objects, colors }) {
      for (const { finish, room, key } of paint)
        finish.material.color.set(colors[key] || colors[room] || 0xf9f6e8);
      for (const m of furniture.splice(0)) {
        scene.remove(m);
        m.geometry.dispose();
        m.material.dispose();
      }
      const batches = new Map();
      for (const o of objects)
        for (const { x, y, z, c, a, b, h } of parts(o)) {
          const g = new T.BoxGeometry(a, h, b)
            .translate(x, y + h / 2, z)
            .rotateY((-o.angle * Math.PI) / 180)
            .translate(o.x, 0, o.z);
          if (!batches.has(c)) batches.set(c, []);
          batches.get(c).push(g);
        }
      for (const [color, parts] of batches) {
        furniture.push(mesh(mergeGeometries(parts), color));
        parts.forEach((p) => p.dispose());
      }
      for (const m of Object.values(floors))
        m.userData.badge.hidden = !!objects.length;
      draw();
    },
    highlight(id) {
      for (const [key, m] of Object.entries(floors)) {
        m.material.color.setHex(
          key === id ? 0x44b686 : id ? 0xd5e0dd : 0xadd4ca,
        );
        m.userData.badge.classList.toggle("selected", key === id);
      }
      draw();
    },
    zoom(f) {
      if (!f) controls.reset();
      else
        camera.zoom = T.MathUtils.clamp(
          camera.zoom * f,
          controls.minZoom,
          controls.maxZoom,
        );
      camera.updateProjectionMatrix();
      draw();
    },
    dispose() {
      observer.disconnect();
      controls.dispose();
      canvas.removeEventListener("webglcontextlost", fallback);
      scene.traverse((m) => {
        if (m.isMesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
      sun.shadow.dispose();
      renderer.dispose();
      host.replaceChildren();
    },
  };
}
