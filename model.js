import {
  doorLeaves,
  ground,
  floors as tones,
  walls as paints,
} from "./campus.js";
import { parts, screens, tv } from "./furniture.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Finishes are selected per furniture batch. Keep accent colors and display images intact.
function finishFor(o, color) {
  if (
    color === "#deb881" ||
    (o.kind === "adjustable" && color === o.color) ||
    (["warehouse", "warehousePeg"].includes(o.kind) && color === o.color)
  )
    return "wood";
  if (color === "#36444a") return "metal";
  if (color !== o.color) return;
  if (
    [
      "desk",
      "bench",
      "counter",
      "meeting",
      "round",
      "shelf",
      "bins",
      "printer",
    ].includes(o.kind)
  )
    return "wood";
  if (
    [
      "blue",
      "sofa",
      "seat",
      "armchair",
      "mesh",
      "meshArms",
      "grayMesh",
      "visitor",
      "cube",
      "advisor",
      "pair",
      "island",
    ].includes(o.kind)
  )
    return "fabric";
  return "metal";
}
// Project by face normal in local feet so neighboring pieces share a grain scale.
function mapFinish(geometry, kind) {
  const { position: p, normal: n, uv } = geometry.attributes;
  const span = {
    fabric: 1,
    wood: 2.6,
    metal: 1.5,
    block: 16 / 3,
    plaster: 4,
    planks: 8,
    terrazzo: 4,
    carpet: 8,
  }[kind];
  for (let i = 0; i < p.count; i++) {
    const side = Math.abs(n.getX(i)) > 0.7,
      top = Math.abs(n.getY(i)) > 0.7;
    uv.setXY(
      i,
      (side ? p.getZ(i) : p.getX(i)) / span,
      (top ? p.getZ(i) : p.getY(i)) / span,
    );
  }
}
export function mount(
  host,
  data,
  fallback,
  editor,
  internal = false,
  capture = false,
  thumbnail = false,
) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: capture ? "high-performance" : "default",
  });
  // Store only the red channel of the grayscale maps on the GPU.
  const surfaces = [],
    maps = new Map();
  function surface(mesh, kind, custom) {
    if (!capture || thumbnail) return;
    mesh.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        #ifdef USE_MAP
          diffuseColor.rgb *= texture2D(map,vMapUv).r / 0.9;
        #endif
      `,
      );
    };
    surfaces.push({ mesh, kind, custom, color: mesh.material.color.clone() });
  }
  let generation = 0;
  async function applyFinishes(size, options) {
    const request = ++generation;
    const entries = surfaces.map((s) => ({
      ...s,
      name:
        options[s.kind] === "custom" ? s.custom : (options[s.kind] ?? s.kind),
    }));
    const names = [...new Set(entries.map((s) => s.name).filter(Boolean))];
    const loaded = new Map(
      await Promise.all(
        names.map(async (name) => {
          const key = name + size;
          if (!maps.has(key))
            maps.set(
              key,
              new T.TextureLoader()
                .loadAsync("/finishes/" + key + ".webp")
                .then((map) => {
                  if (closed) {
                    map.dispose();
                    return null;
                  }
                  map.format = T.RedFormat;
                  map.wrapS = map.wrapT = T.RepeatWrapping;
                  map.anisotropy = Math.min(
                    4,
                    renderer.capabilities.getMaxAnisotropy(),
                  );
                  return map;
                })
                .catch(() => {
                  maps.delete(key);
                  return null;
                }),
            );
          return [name, await maps.get(key)];
        }),
      ),
    );
    if (closed || request !== generation) return false;
    for (const { mesh, name, kind, color } of entries) {
      const mat = mesh.material;
      if (kind === "floor")
        mat.color.set(
          { terrazzo: 0xd6d1c6, planks: 0xd2ac7c, carpet: 0x808e90 }[name] ??
            color,
        );
      const map = loaded.get(name) || null;
      if (!!mat.map !== !!map) mat.needsUpdate = true;
      if (map && mat.userData.finish !== name) {
        mapFinish(mesh.geometry, name);
        mesh.geometry.attributes.uv.needsUpdate = true;
        mat.userData.finish = name;
      }
      mat.map = map;
    }
    if (size === 512)
      for (const [key, promise] of maps)
        if (key.endsWith("4096")) {
          promise.then((map) => map?.dispose());
          maps.delete(key);
        }
    return names.every((name) => loaded.get(name));
  }
  const canvas = renderer.domElement;
  host.append(canvas);
  canvas.setAttribute(
    "aria-label",
    data.experimental ? "Building model" : "Open roof model of five classrooms",
  );
  canvas.addEventListener("webglcontextlost", fallback);
  renderer.setPixelRatio(capture ? 1 : Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  let closed = false;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-60, 60, 60, -60, 0.1, 500);
  const controls = new OrbitControls(camera, canvas);
  controls.enabled = !capture;
  const centerY = data.stories ? data.stories * 5 : 2;
  controls.target.set(data.width / 2, centerY, data.depth / 2);
  camera.position.set(114, data.stories ? 78 : 147, 56).add(controls.target);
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
  const overlays = [];
  function shapeOf(points, cuts = []) {
    const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
    for (const { x, y, w, h } of cuts)
      shape.holes.push(
        new T.Path([
          new T.Vector2(x, -y),
          new T.Vector2(x, -y - h),
          new T.Vector2(x + w, -y - h),
          new T.Vector2(x + w, -y),
        ]),
      );
    return shape;
  }
  function slab(points, color, custom, cuts, lower = false) {
    const shape = shapeOf(points, cuts);
    const geo = new T.ExtrudeGeometry(shape, {
      depth: 1.22,
      bevelEnabled: false,
    })
      .rotateX(-Math.PI / 2)
      .translate(0, -1.22, 0);
    if (editor && !lower) {
      const overlay = new T.Mesh(
        new T.ShapeGeometry(shape).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
      );
      overlay.position.y = 0.012;
      overlay.visible = false;
      overlays.push(overlay);
      scene.add(overlay);
    }
    const floor = mesh(geo, color);
    surface(floor, "floor", custom);
    return floor;
  }
  function railings(cuts, y) {
    if (!cuts?.length) return;
    const rails = [];
    for (const { x, y: z, w, h } of cuts) {
      for (const [a, b, u, v, len] of [
        [x, z, 1, 0, w],
        [x + w, z, 0, 1, h],
        [x + w, z + h, -1, 0, w],
        [x, z + h, 0, -1, h],
      ]) {
        for (const height of [0.25, 1.75, 3.5])
          rails.push(
            new T.BoxGeometry(u ? len : 0.12, 0.12, v ? len : 0.12).translate(
              a + (u * len) / 2,
              y + height,
              b + (v * len) / 2,
            ),
          );
        const n = Math.ceil(len / 4);
        for (let i = 0; i < n; i++)
          rails.push(
            new T.BoxGeometry(0.14, 3.5, 0.14).translate(
              a + (u * len * i) / n,
              y + 1.75,
              b + (v * len * i) / n,
            ),
          );
      }
    }
    mesh(mergeGeometries(rails), 0x304941);
    rails.forEach((g) => g.dispose());
  }
  // Retain the slabs and partitions below the opening at their actual elevations.
  let below = data.below,
    drop = 0;
  while (below) {
    drop += 10.3;
    for (const [id, , , points] of below.rooms) {
      const style = below.styles[id];
      slab(
        points,
        tones[style.floor],
        style.floor,
        style.cutouts,
        true,
      ).position.y = -drop;
      railings(style.cutouts, -drop);
    }
    const lowerWalls = below.segments
      .filter((s) => s.type === "wall")
      .map((s) =>
        new T.BoxGeometry(s.l, 9, 0.65)
          .rotateY(-Math.atan2(s.v, s.u))
          .translate(s.x + (s.u * s.l) / 2, 4.5 - drop, s.z + (s.v * s.l) / 2),
      );
    if (lowerWalls.length) {
      mesh(mergeGeometries(lowerWalls), 0xdedbd3);
      lowerWalls.forEach((g) => g.dispose());
    }
    below = below.below;
  }
  if (data.experimental) {
    const site = mesh(
      new T.BoxGeometry(data.width + 8, 0.35, data.depth + 6),
      ground[data.site],
    );
    site.position.set(data.width / 2, -0.21 - drop, data.depth / 2);
  }
  if (data.hall?.length) slab(data.hall, 0xd9c6a5);
  for (const [id, , [x, z], points] of data.rooms) {
    floors[id] = slab(
      points,
      tones[data.styles?.[id]?.floor] || 0xadd4ca,
      data.styles?.[id]?.floor,
      data.styles?.[id]?.cutouts,
    );
    railings(data.styles?.[id]?.cutouts, data.styles?.[id]?.elevation || 0);
    if (data.stories) {
      const elevation = data.styles[id].elevation;
      floors[id].position.y = elevation;
      const roof = mesh(
        new T.ExtrudeGeometry(shapeOf(points), {
          depth: 0.32,
          bevelEnabled: false,
        }).rotateX(-Math.PI / 2),
        0x465b60,
      );
      roof.position.y = elevation + 9.06;
    }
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
  const walls = [],
    pending = [];
  for (const [
    index,
    { x, z, u, v, l, type, room, key, door },
  ] of data.segments.entries()) {
    if (door?.mirror || type === "passage") continue;
    const elevation = data.styles?.[room]?.elevation || 0;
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
          bottom + h / 2 + elevation,
          z + v * offset + u * normal,
        );
      // Keep the architectural finish separate from glass, handles and door leaves.
      const painted = color !== oak && color !== 0xe8b45c && color !== 0x96ccdc;
      const batch = capture
        ? index + ":" + color
        : painted
          ? key + ":" + color
          : color;
      if (!groups.has(batch))
        groups.set(batch, { geos: [], color, painted, room, key, u, v });
      groups.get(batch).geos.push(g);
    }
    const oak = 0xbd8050,
      frame = 0x355c55;
    if (type === "wall") {
      const start = data.segments[index].startCorner === false ? 0 : 0.325,
        end = data.segments[index].endCorner === false ? 0 : 0.325;
      const span = l + start + end,
        mid = (l + end - start) / 2;
      box(0xf9f6e8, 0, 8.9, 0.65, span, mid);
      const finish = mesh(
        new T.BoxGeometry(l, 8.4, 0.035)
          .rotateY(-Math.atan2(v, u))
          .translate(
            x + (u * l) / 2 - v * 0.338,
            4.68 + elevation,
            z + (v * l) / 2 + u * 0.338,
          ),
        0xf9f6e8,
      );
      surface(finish, "wall", data.styles?.[room]?.wall);
      if (capture) walls.push({ finish, u, v });
      paint.push({ finish, room, key, color: 0xf9f6e8 });
      box(frame, 8.9, 0.15, 0.69, span, mid);
      // Keep each room's top edge visible where two wall cores coincide.
      box(frame, 9.05, 0.008, 0.345, l, l / 2, 0.1725);
      box(0x51746b, 0, 0.48, 0.72, span, mid);
    } else {
      for (const d of [0.08, l - 0.08]) box(frame, 0, 9, 0.66, 0.16, d);
      if (type === "door") {
        box(0xf6f1e5, 7, 2, 0.65);
        if (data.experimental) {
          for (const { at, span, side, depth, sliding, glazed } of doorLeaves(
            l,
            door,
          )) {
            const along = at + side * 0.16;
            function panel(color, y, h, start, end, thick = 0.14) {
              const center = (start + end) / 2;
              if (sliding)
                box(
                  color,
                  y,
                  h,
                  thick,
                  end - start,
                  along - side * center,
                  0.44,
                );
              else box(color, y, h, end - start, thick, along, depth * center);
            }
            const end = span - 0.2;
            panel(oak, 0, glazed ? 1 : 6.92, 0, end);
            if (glazed) {
              panel(oak, 6.6, 0.32, 0, end);
              panel(oak, 1, 5.6, 0, 0.15);
              panel(oak, 1, 5.6, end - 0.15, end);
              panel(0x96ccdc, 1, 5.6, 0.15, end - 0.15, 0.055);
            }
            panel(0xe8b45c, 3, 0.24, end - 0.36, end - 0.24, 0.32);
          }
        } else {
          box(oak, 0, 7, 3.1, 0.16, 0.15, -1.55);
          box(0xe8b45c, 3, 0.22, 0.22, 0.36, 0.16, -2.75);
        }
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
  for (const { color, geos, painted, room, key, u, v } of groups.values()) {
    const finish = mesh(mergeGeometries(geos), color);
    if (capture) walls.push({ finish, u, v });
    if (color === 0xf9f6e8) surface(finish, "wall", data.styles?.[room]?.wall);
    if (painted) paint.push({ finish, room, key, color });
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
      (Math.hypot(data.width, data.depth) + (data.stories || 0) * 10.3) *
      Math.max(0.49, (0.53 * h) / w);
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
  if (!capture) observer.observe(host);
  controls.addEventListener("change", draw);
  if (!capture) resize();
  const ray = new T.Raycaster();
  let dragging, texture;
  function aim(e) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: (2 * (e.clientX - rect.left)) / rect.width - 1,
        y: 1 - (2 * (e.clientY - rect.top)) / rect.height,
      },
      camera,
    );
  }
  function down(e) {
    if (e.button !== 0 || dragging || !e.isPrimary) return;
    aim(e);
    const hit = ray
      .intersectObjects(scene.children, true)
      .find((h) => !overlays.includes(h.object));
    const i = hit?.object.userData.index;
    if (i == null) return;
    const item = editor.current.plan.objects[i];
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!editor.current.begin(i, e)) return;
    canvas.setPointerCapture(e.pointerId);
    controls.enabled = false;

    editor.current.startDrag();
    dragging = {
      i,
      pointer: e.pointerId,
      dx: item.x - hit.point.x,
      dz: item.z - hit.point.z,
      plane: new T.Plane(new T.Vector3(0, 1, 0), -hit.point.y),
    };
    canvas.style.cursor = "grabbing";
  }
  function move(e) {
    if (!dragging || dragging.pointer !== e.pointerId) return;
    aim(e);
    const hit = ray.ray.intersectPlane(dragging.plane, new T.Vector3());
    if (hit)
      editor.current.move(
        dragging.i,
        { x: hit.x + dragging.dx, z: hit.z + dragging.dz },
        data,
        e.altKey,
      );
  }
  function release(e) {
    if (dragging?.pointer !== e.pointerId) return;
    dragging = null;
    editor.current.endDrag();
    controls.enabled = true;
    canvas.style.cursor = "";
  }
  const listeners = {
    pointerdown: down,
    pointermove: move,
    pointercancel: release,
    pointerup: release,
    lostpointercapture: release,
  };
  if (editor)
    for (const [event, handler] of Object.entries(listeners))
      canvas.addEventListener(event, handler, true);
  function discard(group) {
    scene.remove(group);
    for (const m of group.children) {
      m.geometry.dispose();
      if (!capture || m.material.isMeshBasicMaterial) m.material.map?.dispose();
      m.material.dispose();
    }
  }
  let focusFrame,
    selected = [];
  const outlines = [];
  function clearOutline(outline) {
    scene.remove(outline);
    outline.geometry.dispose();
    outline.material.dispose();
  }
  function mark() {
    const targets = selected.map((i) => furniture[i]).filter(Boolean);
    while (outlines.length > targets.length) clearOutline(outlines.pop());
    targets.forEach((group, i) => {
      if (!outlines[i]) {
        const outline = new T.BoxHelper(group, 0x0062cb);
        outline.material.depthTest = false;
        outline.renderOrder = 10;
        outline.raycast = () => {};
        scene.add(outline);
        outlines.push(outline);
      } else outlines[i].setFromObject(group);
    });
  }
  function stop() {
    cancelAnimationFrame(focusFrame);
  }
  controls.addEventListener("start", stop);
  return {
    images: () => Promise.all(pending),
    applyFinishes,
    frame({ yaw, tilt, cutaway, background, shadows }) {
      const a = T.MathUtils.degToRad(yaw),
        b = T.MathUtils.degToRad(tilt);
      const direction = new T.Vector3(
        Math.sin(a) * Math.cos(b),
        Math.sin(b),
        Math.cos(a) * Math.cos(b),
      );
      const bounds = new T.Box3().setFromObject(scene);
      const center = bounds.getCenter(new T.Vector3());
      camera.position.copy(center).addScaledVector(direction, 200);
      camera.up.set(
        -Math.sin(a) * Math.sin(b),
        Math.cos(b),
        -Math.cos(a) * Math.sin(b),
      );
      camera.lookAt(center);
      camera.updateMatrixWorld();
      // Fit all eight corners in camera space with a consistent safety margin.
      const extent = bounds
        .applyMatrix4(camera.matrixWorldInverse)
        .getSize(new T.Vector3());
      const h = Math.max(extent.y, (extent.x * 9) / 16) * 0.54;
      Object.assign(camera, {
        left: (-h * 16) / 9,
        right: (h * 16) / 9,
        top: h,
        bottom: -h,
        zoom: 1,
      });
      camera.updateProjectionMatrix();
      for (const { finish, u, v } of walls)
        finish.visible =
          !cutaway || tilt === 90 || u * direction.z - v * direction.x >= -1e-6;
      scene.background = background ? new T.Color(background) : null;
      sun.castShadow = shadows;
      sun.target.position.copy(center);
      sun.position.copy(center).add(new T.Vector3(66, 140, -32));
      const range = Math.max(12, bounds.getSize(new T.Vector3()).length() / 2);
      Object.assign(sun.shadow.camera, {
        left: -range,
        right: range,
        top: range,
        bottom: -range,
      });
      sun.shadow.camera.updateProjectionMatrix();
      renderer.setSize(thumbnail ? 640 : 800, thumbnail ? 360 : 450, false);
      draw();
    },
    png(width) {
      const gl = renderer.getContext(),
        height = (width * 9) / 16;
      return new Promise((resolve, reject) => {
        try {
          renderer.setSize(width, height, false);
          if (
            gl.isContextLost() ||
            gl.drawingBufferWidth !== width ||
            gl.drawingBufferHeight !== height
          )
            throw Error();
          renderer.render(scene, camera);
          canvas.toBlob(
            (blob) =>
              blob && !gl.isContextLost() ? resolve(blob) : reject(Error()),
            "image/png",
          );
        } finally {
          renderer.setSize(800, 450, false);
          draw();
        }
      });
    },
    selection(i) {
      selected = i;
      mark();
      draw();
    },
    grid(step) {
      if (!editor) return;
      if (step && !texture) {
        const tile = document.createElement("canvas");
        tile.width = tile.height = 64;
        const ctx = tile.getContext("2d");
        ctx.fillStyle = "#215341";
        ctx.fillRect(0, 0, 64, 3);
        ctx.fillRect(0, 0, 3, 64);
        texture = new T.CanvasTexture(tile);
        texture.wrapS = texture.wrapT = T.RepeatWrapping;
        texture.anisotropy = Math.min(
          4,
          renderer.capabilities.getMaxAnisotropy(),
        );
      }
      if (step) texture.repeat.set(1 / step, 1 / step);
      for (const surface of overlays) {
        surface.visible = !!step;
        surface.material.map = texture;
        surface.material.opacity = 0.48;
        surface.material.needsUpdate = true;
      }
      draw();
    },
    furnish({ objects, colors }) {
      for (const { finish, room, key, color } of paint)
        finish.material.color.set(
          colors[key] ||
            colors[room] ||
            (color === 0xf9f6e8 && paints[data.styles?.[room]?.wall]) ||
            color,
        );
      for (const group of furniture.splice(objects.length)) discard(group);
      objects.forEach((o, i) => {
        let group = furniture[i];
        const key = JSON.stringify([
          o.kind,
          o.color,
          o.width,
          o.height,
          o.shelfShift,
          o.gear,
          o.offset,
          o.diagonal,
          o.screen,
          o.displays,
          o.seats,
          o.partitions,
          o.desks,
          o.count,
        ]);
        if (!group || group.name !== key) {
          if (group) discard(group);
          group = new T.Group();
          group.name = key;
          scene.add(group);
          furniture[i] = group;
          const pieces = parts(o);
          const faces = tv(o.kind)
            ? [{ ...screens(o), x: 0, z: 0.182, key: "tv", yaw: 0 }]
            : [];
          for (const p of pieces)
            if (p.face) {
              const yaw = (p.facing * Math.PI) / 180;
              faces.push({
                x: p.x - Math.sin(yaw) * 0.014,
                z: p.z + Math.cos(yaw) * 0.014,
                y: p.y + p.h / 2,
                w: p.facing % 180 ? p.b : p.a,
                h: p.h,
                key: p.face,
                yaw,
              });
            }
          for (const { w, h, x, y, z, key, yaw } of faces) {
            const { image, mode } = o.displays?.[key] || {
              image: o.screen,
              mode: "fit",
            };
            if (!image) continue;
            const mat = new T.MeshBasicMaterial({ color: 0xffffff });
            const screen = new T.Mesh(new T.PlaneGeometry(w, h), mat);
            screen.rotation.y = -yaw;
            screen.position.set(x, y, z);
            screen.userData.index = i;
            screen.visible = false;
            group.add(screen);
            let loaded;
            if (capture)
              pending.push(new Promise((resolve) => (loaded = resolve)));
            const texture = new T.TextureLoader().load(
              (editor || internal ? "/api/admin/media/" : "/api/media/") +
                image,
              () => {
                loaded?.(true);
                if (!group.parent || closed) return;
                texture.colorSpace = T.SRGBColorSpace;
                const ratio = texture.image.width / texture.image.height;
                if (mode === "fill") {
                  texture.repeat.set(
                    Math.min(1, w / h / ratio),
                    Math.min(1, (h * ratio) / w),
                  );
                  texture.offset.set(
                    (1 - texture.repeat.x) / 2,
                    (1 - texture.repeat.y) / 2,
                  );
                }
                if (mode === "fit")
                  screen.scale.set(
                    Math.min(1, (ratio * h) / w),
                    Math.min(1, w / h / ratio),
                    1,
                  );
                screen.visible = true;
                if (!capture) draw();
              },
              undefined,
              () => loaded?.(false),
            );
            mat.map = texture;
          }
          const batches = new Map();
          for (const { x, y, z, c, a, b, h, round, brace, yaw = 0 } of pieces) {
            const g = (
              round
                ? new T.CylinderGeometry(a / 2, a / 2, h, 48)
                : brace
                  ? new T.BoxGeometry(a, Math.hypot(h, b), a).rotateX(
                      -Math.atan2(b, h),
                    )
                  : new T.BoxGeometry(a, h, b)
            )
              .rotateY((-yaw * Math.PI) / 180)
              .translate(x, y + h / 2, z);
            if (!batches.has(c)) batches.set(c, []);
            batches.get(c).push(g);
          }
          for (const [color, geos] of batches) {
            const m = mesh(mergeGeometries(geos), color);
            const name = capture && finishFor(o, color);
            if (name) {
              surface(m, name);
              m.material.roughness =
                name === "fabric" ? 0.95 : name === "wood" ? 0.62 : 0.47;
              if (name === "metal") m.material.metalness = 0.32;
            }
            m.userData.index = i;
            group.add(m);
            geos.forEach((g) => g.dispose());
          }
        }
        group.rotation.y = (-o.angle * Math.PI) / 180;
        group.position.set(o.x, 0, o.z);
      });
      mark();
      for (const m of Object.values(floors))
        m.userData.badge.hidden = !!objects.length || !!data.stories;
      if (!capture) draw();
    },
    highlight(id) {
      for (const [key, m] of Object.entries(floors)) {
        m.material.color.set(
          key === id
            ? 0x44b686
            : id
              ? 0xd5e0dd
              : tones[data.styles?.[key]?.floor] || 0xadd4ca,
        );
        m.userData.badge.classList.toggle("selected", key === id);
      }
      stop();
      const start = performance.now(),
        from = controls.target.clone(),
        zoom = camera.zoom;
      const target =
        floors[id]?.userData.pos.clone().setY(2) ??
        new T.Vector3(data.width / 2, centerY, data.depth / 2);
      const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
      function focus() {
        const t = instant
          ? 1
          : 1 - (1 - Math.min(1, (performance.now() - start) / 320)) ** 3;
        const next = from.clone().lerp(target, t);
        camera.position.add(next.clone().sub(controls.target));
        controls.target.copy(next);
        camera.zoom = T.MathUtils.lerp(zoom, id ? 2.15 : 1, t);
        camera.updateProjectionMatrix();
        controls.update();
        draw();
        if (t < 1) focusFrame = requestAnimationFrame(focus);
      }
      focus();
    },
    zoom(f) {
      stop();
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
      closed = true;
      for (const promise of maps.values())
        promise.then((map) => map?.dispose());
      for (const group of furniture) discard(group);
      stop();
      outlines.forEach(clearOutline);
      if (editor)
        for (const [event, handler] of Object.entries(listeners))
          canvas.removeEventListener(event, handler, true);
      texture?.dispose();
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
      if (capture) renderer.forceContextLoss();
      host.replaceChildren();
    },
  };
}
