import React, { useEffect, useState, useRef } from "react";
import { Fa } from "./Icons.jsx";
import "./space.css";

// Split edges once so the drawing and solid model share every opening.
function layout(data) {
  const segments = [];
  for (const [id, , , points, holes] of data.rooms) {
    points.forEach(([x, z], edge) => {
      const [a, b] = points[(edge + 1) % points.length],
        length = Math.hypot(a - x, b - z),
        u = (a - x) / length,
        v = (b - z) / length;
      let from = 0;
      function add(to, type = "wall") {
        if (to > from)
          segments.push({
            x: x + u * from,
            z: z + v * from,
            u,
            v,
            l: to - from,
            type,
          });
        from = to;
      }
      for (const [i, start, width, type = "glass"] of holes)
        if (i === edge) {
          add(start);
          add(start + width, type);
        }
      add(length);
    });
  }
  const vertices = data.rooms.flatMap((r) => r[3]);
  return {
    ...data,
    segments,
    width: Math.max(...vertices.map((p) => p[0])),
    depth: Math.max(...vertices.map((p) => p[1])),
  };
}
function Plan({ data, active, select }) {
  return (
    <svg
      className="floor"
      viewBox={`-4 -3 ${data.width + 8} ${data.depth + 6}`}
      aria-label="Floor plan of five classrooms and the central hall"
    >
      <polygon points={data.hall.join(" ")} fill="#eee4cf" />
      <text
        transform={`translate(${data.width / 2} ${data.depth / 2}) rotate(-90)`}
        fontSize="1.5"
        letterSpacing=".22"
      >
        {data.hallLabel}
      </text>
      {data.rooms.map(([id, size, [x, z], points]) => (
        <g key={id} onClick={() => select(id)} className="floorRoom">
          <polygon
            points={points.join(" ")}
            fill={id === active ? "#abdac6" : "#e0efe9"}
          />
          <text x={x} y={z - 0.25} fontWeight="700" fontSize="2.45">
            Room {id}
          </text>
          <text x={x} y={z + 2.6} fontSize="1.68">
            {size}
          </text>
        </g>
      ))}
      {data.segments.map(({ x, z, u, v, l, type }, i) => (
        <g
          key={i}
          transform={`translate(${x} ${z}) rotate(${(Math.atan2(v, u) * 180) / Math.PI})`}
          stroke="#213d37"
          fill="none"
        >
          {type === "wall" ? (
            <path strokeWidth=".66" strokeLinecap="square" d={"M0 0H" + l} />
          ) : type === "door" ? (
            <>
              <path strokeWidth=".24" d={"M0 0V-" + l} />
              <path strokeWidth=".1" d={`M0 ${-l}A${l} ${l} 0 0 1 ${l} 0`} />
            </>
          ) : (
            <path
              stroke="#298799"
              strokeWidth=".18"
              d={`M0 -.28H${l}M0 .28H${l}`}
            />
          )}
        </g>
      ))}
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
export function Space() {
  const [data, set] = useState(),
    [mode, show] = useState("3D"),
    [active, select] = useState(""),
    [notice, warn] = useState(""),
    [ready, loaded] = useState(false);
  const frame = useRef(),
    viewer = useRef();
  useEffect(() => {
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
    if (!data || mode !== "3D") return;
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
          viewer.current = mount(frame.current, data, fallback);
          viewer.current.highlight(active);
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
  }, [mode, data]);
  useEffect(() => viewer.current?.highlight(active), [active]);
  if (data === null)
    return (
      <div className="space">
        <h1>Our new space</h1>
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
  return (
    <div className="space">
      <div className="spaceHeading">
        <h1>Our new space</h1>
        <div className="switcher">
          {["3D", "2D"].map((m) => (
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
              <Plan data={data} active={active} select={select} />
            )}
          </div>
          <aside>
            <h2>Five classrooms</h2>
            <p>Choose a room to highlight it in either view.</p>
            {data.rooms.map(([id, size]) => (
              <button
                key={id}
                aria-pressed={id === active}
                onClick={() => select(active === id ? "" : id)}
              >
                <b>{id}</b>
                {size}
              </button>
            ))}
            <p>
              {mode === "3D"
                ? "Drag to rotate. Pinch to zoom or use the controls."
                : "Blue lines mark window openings. Arcs show door clearances."}
            </p>
          </aside>
        </div>
      ) : (
        !notice && "Loading layout…"
      )}
      <p className="spaceNote">
        Planning model based on the original drawings. Room letters are for
        reference. Dimensions are approximate. Wall heights, finishes and door
        swings are illustrative.
      </p>
    </div>
  );
}
