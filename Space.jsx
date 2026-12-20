import { doorLeaves, floorPlan, ground, floors } from "./campus.js";
import { catalog } from "./furniture.js";
import { usePlan, Symbols } from "./Planner.jsx";
import React, { useEffect, useState, useRef } from "react";
import { Fa } from "./Icons.jsx";
import "./space.css";

// Split edges once so the drawing and solid model share every opening.
export function layout(data) {
  const segments = [];
  for (const [id, , , points, holes] of data.rooms) {
    let n = 0;
    points.forEach(([x, z], edge) => {
      const [a, b] = points[(edge + 1) % points.length],
        length = Math.hypot(a - x, b - z),
        u = (a - x) / length,
        v = (b - z) / length;
      let from = 0;
      function add(to, type = "wall", door) {
        if (to > from)
          segments.push({
            x: x + u * from,
            z: z + v * from,
            u,
            v,
            edge,
            startCorner: from === 0,
            endCorner: to === length,
            l: to - from,
            room: id,
            key: type === "wall" ? id + "-" + ++n : id,
            type,
            door,
          });
        from = to;
      }
      for (const [i, start, width, type = "glass", door] of holes)
        if (i === edge) {
          add(start);
          add(start + width, type, door);
        }
      add(length);
    });
  }
  const vertices = data.rooms.flatMap((r) => r[3]);
  return {
    ...data,
    below: data.below ? layout(data.below) : undefined,
    segments,
    width: Math.max(...vertices.map((p) => p[0])) + (data.experimental ? 6 : 0),
    depth: Math.max(...vertices.map((p) => p[1])) + (data.experimental ? 6 : 0),
  };
}
export function DoorSymbol({ width, door }) {
  return doorLeaves(width, door).map(
    ({ at, span, side, depth, sliding, glazed }) => (
      <g
        key={at}
        transform={`translate(${at} 0) scale(${side} ${depth})`}
        fill="none"
        strokeWidth=".17"
      >
        {sliding ? (
          <>
            <path stroke="#18788d" strokeWidth=".32" d={`M0 .4h${span}`} />
            <path d={`M${span * 0.8} 1H.3l.45 -.35M.3 1l.45 .35`} />
          </>
        ) : (
          <>
            <path
              d={`M0 ${span}A${span} ${span} 0 0 0 ${span} 0`}
              strokeWidth=".105"
            />
            <path d={`M0 0V${span}`} strokeWidth=".26" />
            {glazed && (
              <path
                stroke="#39c5da"
                strokeWidth=".15"
                d={`M0 .3V${span - 0.3}`}
              />
            )}
          </>
        )}
      </g>
    ),
  );
}
function Plan({ data, active, select, state, readOnly }) {
  const room = data.rooms.find((r) => r[0] === active);
  let view = [-4, -3, data.width + 8, data.depth + 6];
  if (room) {
    const xs = room[3].map((p) => p[0]),
      zs = room[3].map((p) => p[1]);
    const left = Math.min(...xs),
      top = Math.min(...zs);
    view = [
      left - 3,
      top - 3,
      Math.max(...xs) - left + 6,
      Math.max(...zs) - top + 6,
    ];
  }

  return (
    <svg
      className="floor"
      viewBox={view.join(" ")}
      aria-label={
        data.experimental
          ? "Custom floor plan"
          : "Floor plan of five classrooms and the central hall"
      }
    >
      {data.experimental && (
        <rect
          x="-4"
          y="-3"
          width={data.width + 8}
          height={data.depth + 6}
          fill={ground[data.site]}
        />
      )}
      <polygon points={data.hall.join(" ")} fill="#eee4cf" />
      <text
        transform={`translate(${data.width / 2} ${data.depth / 2}) rotate(-90)`}
        fontSize="1.5"
        letterSpacing=".22"
      >
        {data.hallLabel}
      </text>
      {data.rooms.map(([id, size, [x, z], points]) => (
        <g
          key={id}
          onClick={() => select(id === active ? "" : id)}
          className="floorRoom"
        >
          <polygon
            points={points.join(" ")}
            fill={
              id === active
                ? "#abdac6"
                : floors[data.styles?.[id]?.floor] || "#e0efe9"
            }
          />
          {!state.plan.objects.length && (
            <>
              <text x={x} y={z - 0.25} fontWeight="700" fontSize="2.45">
                {data.styles?.[id]?.name || "Room " + id}
              </text>
              <text x={x} y={z + 2.6} fontSize="1.68">
                {size}
              </text>
            </>
          )}
        </g>
      ))}
      {state.grid > 0 && (
        <g pointerEvents="none">
          <defs>
            <pattern
              id="placement-grid"
              width={state.grid}
              height={state.grid}
              patternUnits="userSpaceOnUse"
            >
              <path
                d={`M0 ${state.grid}V0H${state.grid}`}
                fill="none"
                stroke="#23634e"
                strokeOpacity=".45"
                strokeWidth={Math.min(0.07, state.grid * 0.1)}
              />
            </pattern>
          </defs>
          {[data.hall, ...data.rooms.map((r) => r[3])].map((points, i) => (
            <polygon
              key={i}
              points={points.join(" ")}
              fill="url(#placement-grid)"
            />
          ))}
        </g>
      )}
      {data.segments.map(
        (
          { x, z, u, v, l, type, door, key, room, startCorner, endCorner },
          i,
        ) => (
          <g
            key={i}
            transform={`translate(${x} ${z}) rotate(${(Math.atan2(v, u) * 180) / Math.PI})`}
            stroke={
              state.plan.colors[key] || state.plan.colors[room] || "#213d37"
            }
            fill="none"
          >
            {type === "wall" ? (
              <path
                strokeWidth=".66"
                d={`M${startCorner ? -0.33 : 0} 0H${l + (endCorner ? 0.33 : 0)}`}
              />
            ) : type === "passage" || door?.mirror ? null : type === "door" &&
              data.experimental ? (
              <DoorSymbol width={l} door={door} />
            ) : type === "door" ? (
              <>
                <path strokeWidth=".24" d={"M0 0V-" + l} />
                <path strokeWidth=".1" d={`M0 ${-l}A${l} ${l} 0 0 1 ${l} 0`} />
              </>
            ) : (
              <path
                stroke={state.plan.colors[room] || "#298799"}
                strokeWidth=".18"
                d={`M0 -.28H${l}V.28H0Z`}
              />
            )}
          </g>
        ),
      )}
      {/* Draw the inward half last so a shared wall shows both room finishes. */}
      {data.segments.map(
        ({ x, z, u, v, l, type, key, room }, i) =>
          type !== "door" &&
          type !== "passage" && (
            <path
              key={i}
              pointerEvents="none"
              transform={`translate(${x} ${z}) rotate(${(Math.atan2(v, u) * 180) / Math.PI})`}
              d={type === "wall" ? "M0 .165H" + l : "M0 .28H" + l}
              stroke={
                state.plan.colors[key] ||
                state.plan.colors[room] ||
                (type === "wall" ? "#213d37" : "#298799")
              }
              strokeWidth={type === "wall" ? 0.33 : 0.18}
            />
          ),
      )}
      {data.cutouts?.map(({ x, y, w, h }, i) => (
        <g key={i} pointerEvents="none">
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill="#e5f1f4"
            stroke="#183e39"
            strokeWidth=".32"
          />
          <path
            d={`M${x} ${y}l${w} ${h}m0 -${h}l-${w} ${h}`}
            stroke="#5d8186"
            strokeWidth=".13"
          />
        </g>
      ))}
      <Symbols state={state} data={data} readOnly={readOnly} />
      <g transform="translate(1 17)" fontSize="1.45">
        <path
          d="M0 0h10M0 -1v2M5 -.6v1.2M10 -1v2"
          stroke="#25453e"
          strokeWidth=".2"
        />
        <text x="5" y="-2">
          10 feet
        </text>
      </g>
    </svg>
  );
}
import { Editor } from "./Editor.jsx";
export function Space({ shared, onClose, user, internal = false, building }) {
  const [entering, enter] = useState(!shared);
  useEffect(() => {
    if (shared) return;
    const timer = setTimeout(() => enter(false), 650);
    return () => clearTimeout(timer);
  }, [shared]);
  const latest = useRef();

  const [data, set] = useState(),
    [mode, show] = useState("3D"),
    [active, select] = useState(""),
    [notice, warn] = useState(""),
    [ready, loaded] = useState(false);
  const [floor, go] = useState(0);
  const state = usePlan(shared, data, active, building, floor);
  if (building) {
    state.floor = floor;
    state.building = building;
    state.go = (next) => {
      if (state.busy) return;
      state.switchFloor(next);
      select("");
      go(next);
      set(layout(floorPlan(building.levels, next)));
    };
  }

  state.canPublish = !user || !!user.publisher;
  latest.current = state;
  latest.current.active = active;
  const frame = useRef(),
    viewer = useRef();
  useEffect(() => {
    if (shared) {
      set(layout(shared.layout));
      return;
    }
    if (building) {
      set(layout(floorPlan(building.levels, 0)));
      return;
    }
    fetch("/api/admin/space")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => set(d ? layout(d) : null))
      .catch(() =>
        warn("Couldn’t load the layout. Refresh the page to retry."),
      );
  }, []);
  useEffect(() => {
    if (entering || !data || mode !== "3D") return;
    let disposed = false;
    function fallback() {
      if (!disposed) {
        show("2D");
        warn("3D unavailable on this device. Showing the floor plan.");
      }
    }
    import("./model.js")
      .then(({ mount }) => {
        if (!disposed) {
          viewer.current = mount(
            frame.current,
            data,
            fallback,
            shared ? null : latest,
            internal,
          );
          viewer.current.highlight(latest.current.active);
          viewer.current.selection(latest.current.selection);
          viewer.current.furnish(latest.current.plan);
          viewer.current.grid(latest.current.grid);
          loaded(true);
        }
      })
      .catch(fallback);
    return () => {
      disposed = true;
      viewer.current?.dispose();
      viewer.current = null;
      loaded(false);
    };
  }, [entering, mode, data]);
  useEffect(() => {
    viewer.current?.grid(state.grid);
  }, [state.grid]);
  useEffect(() => viewer.current?.highlight(active), [active]);
  useEffect(() => {
    viewer.current?.furnish(state.plan);
  }, [state.plan.objects, state.plan.colors]);
  useEffect(
    () => viewer.current?.selection(state.selection),
    [state.selection],
  );
  if (!shared && (entering || (!notice && data === undefined)))
    return (
      <div className="floorEntry" role="status">
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <path d="M5 5H59V59H5ZM5 36H25M32 5V21M32 32V59M32 26H59" />
        </svg>
        Opening Floorplans…
      </div>
    );
  if (user && !data)
    return (
      <div>
        <button onClick={onClose}>Back to dashboard</button>
        <p>
          {notice ||
            (data === null
              ? "The coordinator has not imported the layout yet."
              : "Loading layout…")}
        </p>
      </div>
    );
  if (data === null)
    return (
      <div className="space">
        <h1>Floorplans</h1>
        <form
          className="page"
          onSubmit={async (e) => {
            e.preventDefault();
            const { file, code } = e.currentTarget.elements;
            try {
              const r = await fetch("/api/admin/space", {
                method: "POST",
                headers: { "X-Move": "1", "Content-Type": "application/json" },
                body: JSON.stringify({
                  code: file.files[0] ? await file.files[0].text() : code.value,
                }),
              });
              const result = await r.json();
              if (!r.ok)
                return warn(
                  result.error || result.message || "Couldn’t import layout.",
                );
              warn("");
              set(layout(result));
            } catch {
              warn("Couldn’t load layout. Refresh to retry.");
            }
          }}
        >
          <label>
            Private layout file
            <input name="file" type="file" accept=".layout,.txt" />
          </label>
          <details>
            <summary>Or paste layout data</summary>
            <textarea name="code" aria-label="Layout data" />
          </details>
          <p>Import once to save both views in the coordinator workspace.</p>
          {notice && <p role="alert">{notice}</p>}
          <button>Import layout</button>
        </form>
      </div>
    );
  const inventory = shared?.objects.flatMap((o) => [o.kind, ...(o.gear || [])]);
  const scene = data && (
    <div className="scene">
      {mode === "3D" ? (
        <>
          <div className="viewport" ref={frame} />
          {!ready && <small>Building model…</small>}
          <div className="tools">
            {[
              ["minus", "Zoom out", 0.8],
              ["plus", "Zoom in", 1.25],
              ["rotate-left", "Reset view", 0],
            ].map(([icon, title, f]) => (
              <button
                key={icon}
                title={title}
                aria-label={title}
                onClick={() => viewer.current?.zoom(f)}
              >
                <Fa name={icon} />
              </button>
            ))}
          </div>
        </>
      ) : (
        <Plan
          state={state}
          readOnly={!!shared}
          data={data}
          active={active}
          select={select}
        />
      )}
    </div>
  );
  if (data && !shared)
    return (
      <Editor
        {...{ state, data, active, select, mode, notice, onClose }}
        toggle={(m) => {
          state.endDrag();
          warn("");
          show(m);
        }}
      >
        {scene}
      </Editor>
    );
  return (
    <div className="space">
      <div className="spaceHeading">
        <h1>{shared ? shared.name : "Floorplans"}</h1>
        <div className="switcher">
          {(data?.stories ? ["3D"] : ["3D", "2D"]).map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => {
                warn("");
                show(m);
              }}
            >
              <Fa name={m === "3D" ? "cube" : "map"} />
              {m === "3D" ? "3D model" : "2D plan"}
            </button>
          ))}
        </div>
      </div>
      {notice && <p role="status">{notice}</p>}
      {data ? (
        <div className="studio">
          {scene}
          <aside>
            <h2>
              {data.stories
                ? "Building exterior"
                : data.experimental
                  ? "Spaces"
                  : "Five classrooms"}
            </h2>
            {data.stories ? (
              <p>
                {data.stories} floors · {data.rooms.length} spaces
              </p>
            ) : (
              <>
                <p>
                  Select a room to focus the plan. Select again for the full
                  view.
                </p>
                {data.rooms.map(([id, size]) => (
                  <button
                    key={id}
                    aria-pressed={id === active}
                    onClick={() => select(active === id ? "" : id)}
                  >
                    <b>{id}</b>
                    {data.styles?.[id]?.name} {size}
                  </button>
                ))}
              </>
            )}
            <p>
              {mode === "3D"
                ? shared
                  ? "Drag to rotate. Pinch to zoom."
                  : "Drag furniture to move it. Drag empty space to rotate."
                : shared
                  ? "Blue lines mark windows."
                  : "Drag furniture to move it. Gold dots show ceiling power."}
            </p>
          </aside>
        </div>
      ) : (
        !notice && "Loading layout…"
      )}

      {shared && !data?.experimental && (
        <p>
          {inventory.length} items ·{" "}
          {Object.entries(catalog)
            .map(([key, [name]]) => [
              name,
              inventory.filter((k) => k === key).length,
            ])
            .filter(([, n]) => n)
            .map(([name, n]) => name + " × " + n)
            .join(" · ")}
        </p>
      )}
      {!data?.experimental && (
        <p className="spaceNote">
          Planning model based on the original drawings. Room letters are for
          reference. Dimensions are approximate. Wall heights, finishes and door
          swings are illustrative.
        </p>
      )}
    </div>
  );
}
