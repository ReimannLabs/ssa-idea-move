import React, { useState, useRef, useEffect } from "react";
import { Space } from "./Space.jsx";
import { Projects } from "./Members.jsx";
import {
  buildLevel,
  buildingShell,
  floors,
  ground,
  line,
  letter,
} from "./campus.js";
import "./lab.css";

const empty = () => ({ rooms: [], site: "Lawn" });
const room = (name, x, y, w, h, floor = "terrazzo") => ({
  name,
  x,
  y,
  w,
  h,
  floor,
  wall: "block",
  openings: [],
});
const sample = {
  site: "Lawn",
  rooms: [
    {
      ...room("Studio", 6, 6, 32, 24, "planks"),
      openings: [
        { edge: 2, start: 4, width: 3, type: "door" },
        { edge: 0, start: 7, width: 12, type: "glass" },
      ],
    },
    {
      ...room("Workshop", 38, 6, 40, 24),
      openings: [{ edge: 2, start: 6, width: 4, type: "door" }],
    },
    {
      ...room("Hallway", 6, 30, 72, 9),
      openings: [{ edge: 3, start: 2, width: 5, type: "door" }],
    },
    {
      ...room("Office", 6, 39, 22, 18, "carpet"),
      openings: [{ edge: 0, start: 4, width: 3, type: "door" }],
    },
  ],
};
function Drawing({
  level,
  selected,
  draft,
  events = {},
  id = "grid",
  mini = false,
}) {
  const { rooms } = level;
  const width = mini ? Math.max(...rooms.map((r) => r.x + r.w)) + 6 : 120,
    height = mini ? Math.max(...rooms.map((r) => r.y + r.h)) + 6 : 80;
  return (
    <svg
      viewBox={[-1, -1, width + 2, height + 2].join(" ")}
      {...events}
      aria-label="Building plan"
    >
      <defs>
        <pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 5V0H5" fill="none" stroke="#80998e" strokeWidth=".13" />
        </pattern>
      </defs>
      <rect
        width={width}
        height={height}
        fill={ground[level.site]}
        opacity=".32"
      />
      <rect width={width} height={height} fill={"url(#" + id + ")"} />
      {rooms.map((r, i) => (
        <g key={i}>
          <rect
            x={r.x}
            y={r.y}
            width={Math.max(0, r.w)}
            height={Math.max(0, r.h)}
            fill={floors[r.floor]}
            stroke={i === selected ? "#00855e" : "#244a44"}
            strokeWidth={selected === i ? 0.65 : 0.39}
            strokeDasharray={r.wall === "plaster" ? "1 .15" : undefined}
          />
          <svg
            x={r.x}
            y={r.y}
            width={Math.max(0, r.w)}
            height={Math.max(0, r.h)}
          >
            <text
              x="50%"
              y="50%"
              textAnchor="middle"
              fontSize="1.8"
              fontWeight="600"
            >
              {r.name}
            </text>
            {!mini && (
              <text
                x="50%"
                y="50%"
                dy="2.3"
                textAnchor="middle"
                fontSize="1.45"
              >
                {r.w} × {r.h} ft
              </text>
            )}
          </svg>
        </g>
      ))}
      {rooms.map((r, i) =>
        r.openings.map((o, j) => {
          const [x, y, a, b] = line(r, o.edge, o.start, o.width);
          return (
            <g key={i + "-" + j}>
              <path
                d={"M" + x + " " + y + "L" + a + " " + b}
                stroke={o.type === "door" ? "white" : "#088ab1"}
                strokeWidth=".9"
              />
              {o.type === "door" && (
                <path
                  transform={
                    "translate(" + x + " " + y + ") rotate(" + o.edge * 90 + ")"
                  }
                  d={`M0 0V${o.width}A${o.width} ${o.width} 0 0 0 ${o.width} 0`}
                  stroke="#30504a"
                  fill="none"
                  strokeWidth=".22"
                />
              )}
            </g>
          );
        }),
      )}
      {draft && (
        <rect
          {...draft}
          fill="#00845a33"
          stroke="#007552"
          strokeWidth=".4"
          strokeDasharray="1 .4"
        />
      )}
    </svg>
  );
}
const clamp = (v, max) => Math.max(0, Math.min(max, Math.round(v)));
function Builder({ seed, save, close, busy }) {
  const [name, title] = useState(seed?.name || ""),
    [levels, set] = useState(seed?.levels || [empty()]),
    [index, go] = useState(0),
    [selected, pick] = useState(0),
    [tool, choose] = useState("Room"),
    [draft, draw] = useState(),
    [message, say] = useState(""),
    [preview, show] = useState(false);
  const start = useRef(),
    past = useRef([]);
  const level = levels[index],
    { rooms } = level,
    r = rooms[selected];
  function change(next) {
    past.current.push([levels, index, selected]);
    if (past.current.length > 80) past.current.shift();
    set(next);
    say("");
  }
  function patch(values) {
    change(levels.map((l, i) => (i === index ? { ...l, ...values } : l)));
  }
  function update(values) {
    patch({
      rooms: rooms.map((item, i) =>
        i === selected ? { ...item, ...values } : item,
      ),
    });
  }
  function position(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      e.currentTarget.getScreenCTM().inverse(),
    );
    return [clamp(p.x, 120), clamp(p.y, 80)];
  }
  function rect(e) {
    const [x, y] = position(e),
      [a, b] = start.current;
    return {
      x: Math.min(x, a),
      y: Math.min(y, b),
      width: Math.abs(x - a),
      height: Math.abs(y - b),
    };
  }
  const events = {
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      say("");
      const [x, y] = position(e);
      if (tool === "Room" || tool === "Hallway") {
        start.current = [x, y];
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
      if (tool === "Select") {
        pick(
          rooms.findIndex(
            (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h,
          ),
        );
        return;
      }
      const width = tool === "Door" ? 3 : 5;
      for (const [i, item] of rooms.entries()) {
        const { x: a, y: b, w, h } = item;
        const edge = [
          Math.abs(y - b),
          Math.abs(x - a - w),
          Math.abs(y - b - h),
          Math.abs(x - a),
        ].findIndex(
          (dist, k) =>
            dist <= 1 && (k % 2 ? y >= b && y <= b + h : x >= a && x <= a + w),
        );
        if (edge < 0) continue;
        const length = edge % 2 ? h : w;
        const opening = {
          edge,
          start: clamp(
            [x - a, y - b, a + w - x, b + h - y][edge] - width / 2,
            length - width,
          ),
          width,
          type: tool === "Door" ? "door" : "glass",
        };
        const next = rooms.map((q, j) =>
          j === i ? { ...q, openings: [...q.openings, opening] } : q,
        );
        try {
          buildLevel({ ...level, rooms: next });
          patch({ rooms: next });
          pick(i);
        } catch (err) {
          say(err.message);
        }
        return;
      }
      say("Click a wall to place the opening.");
    },
    onPointerMove: (e) => {
      if (start.current) draw(rect(e));
    },
    onPointerCancel: () => {
      start.current = null;
      draw(null);
    },
    onPointerUp: (e) => {
      if (!start.current) return;
      const { x, y, width, height } = rect(e);
      start.current = null;
      draw(null);
      const next = [
        ...rooms,
        room(tool + " " + letter(rooms.length), x, y, width, height),
      ];
      try {
        buildLevel({ ...level, rooms: next });
        patch({ rooms: next });
        pick(rooms.length);
      } catch (err) {
        say(err.message);
      }
    },
  };
  function check(fn) {
    try {
      levels.forEach(buildLevel);
      say("");
      fn();
    } catch (err) {
      say(err.message);
    }
  }
  function switchTo(i) {
    go(i);
    pick(0);
    say("");
  }
  function options(label, items, value, fn) {
    return (
      <label>
        {label}
        <select value={value} onChange={(e) => fn(e.target.value)}>
          {Object.entries(items).map(([k, text]) => (
            <option key={k} value={k}>
              {text}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <div className="labBuilder">
      <header>
        <button
          className="outline"
          onClick={() => {
            if (!past.current.length || confirm("Discard this draft?")) close();
          }}
        >
          ← Library
        </button>
        <input
          aria-label="Building name"
          placeholder="Building name"
          maxLength={80}
          value={name}
          onChange={(e) => title(e.target.value)}
        />
        <button
          className="outline"
          disabled={!past.current.length}
          onClick={() => {
            const [old, i, s] = past.current.pop();
            set(old);
            go(i);
            pick(s);
            say("");
          }}
        >
          Undo
        </button>
        <button className="outline" onClick={() => check(() => show("all"))}>
          3D preview
        </button>
        <button
          disabled={busy || !name.trim()}
          onClick={() => check(() => save({ name, levels }))}
        >
          Save to library
        </button>
      </header>
      <div className="labStudio">
        <main>
          <div className="labTools">
            {["Select", "Room", "Hallway", "Door", "Window"].map((t) => (
              <button
                key={t}
                aria-pressed={tool === t}
                className={tool === t ? "" : "outline"}
                onClick={() => choose(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <Drawing {...{ level, draft, events, selected }} />
          <div className="labHint">
            {message ? (
              <strong role="alert">{message}</strong>
            ) : tool === "Select" ? (
              "Select a space to edit its dimensions."
            ) : tool === "Room" || tool === "Hallway" ? (
              "Drag to draw · 1 ft snap · 5 ft grid"
            ) : (
              "Click a wall to place a " + tool.toLowerCase()
            )}
            <span>120 × 80 ft</span>
          </div>
          <div className="labTools">
            {levels.map((_, i) => (
              <button
                key={i}
                className={i === index ? "" : "outline"}
                onClick={() => switchTo(i)}
              >
                Floor {i + 1}
              </button>
            ))}
            {levels.length < 10 &&
              ["Add floor", "Copy floor"].map((t, i) => (
                <button
                  key={t}
                  className="outline"
                  onClick={() => {
                    change([...levels, i ? level : empty()]);
                    switchTo(levels.length);
                  }}
                >
                  {t}
                </button>
              ))}
            {levels.length > 1 && (
              <button
                className="outline"
                onClick={() => {
                  change(levels.filter((_, i) => i !== index));
                  switchTo(0);
                }}
              >
                Remove floor
              </button>
            )}
          </div>
        </main>
        <aside>
          <h3>Floor {index + 1}</h3>
          {options(
            "Exterior",
            Object.fromEntries(Object.keys(ground).map((k) => [k, k])),
            level.site,
            (site) => patch({ site }),
          )}
          {!rooms.length && !seed && (
            <button
              className="outline"
              onClick={() => {
                patch(sample);
                pick(0);
              }}
            >
              Use starter layout
            </button>
          )}
          {!!rooms.length &&
            options(
              "Space",
              {
                "-1": "Choose a space",
                ...Object.fromEntries(
                  rooms.map((v, i) => [i, letter(i) + " · " + v.name]),
                ),
              },
              selected,
              (v) => pick(+v),
            )}
          {r && (
            <>
              <label>
                Name
                <input
                  value={r.name}
                  maxLength={40}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </label>
              <div className="labDimensions">
                {Object.entries({
                  x: "Left",
                  y: "Top",
                  w: "Width",
                  h: "Depth",
                }).map(([k, t]) => (
                  <label key={k}>
                    {t} (ft)
                    <input
                      type="number"
                      min={["w", "h"].includes(k) ? 4 : 0}
                      max={120}
                      value={r[k]}
                      onChange={(e) =>
                        update({ [k]: clamp(+e.target.value, 120) })
                      }
                    />
                  </label>
                ))}
              </div>
              {options(
                "Floor finish",
                {
                  terrazzo: "Terrazzo",
                  planks: "Oak planks",
                  carpet: "Carpet tile",
                },
                r.floor,
                (floor) => update({ floor }),
              )}
              {options(
                "Walls",
                { block: "Cinderblock", plaster: "Plaster" },
                r.wall,
                (wall) => update({ wall }),
              )}
              {r.openings.map((o, i) => (
                <div key={i}>
                  <b>
                    {o.type === "door" ? "Door" : "Window"} ·{" "}
                    {["North", "East", "South", "West"][o.edge]}
                  </b>
                  <div className="labDimensions">
                    {["start", "width"].map((k) => (
                      <label key={k}>
                        {k === "start" ? "Offset" : "Width"} (ft)
                        <input
                          type="number"
                          min={0}
                          value={o[k]}
                          onChange={(e) =>
                            update({
                              openings: r.openings.map((v, j) =>
                                j === i
                                  ? { ...v, [k]: clamp(+e.target.value, 120) }
                                  : v,
                              ),
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <button
                    className="outline"
                    onClick={() =>
                      update({ openings: r.openings.filter((_, j) => i !== j) })
                    }
                  >
                    Remove opening
                  </button>
                </div>
              ))}
              <button
                className="outline"
                onClick={() => {
                  patch({ rooms: rooms.filter((_, j) => j !== selected) });
                  pick(0);
                }}
              >
                Remove space
              </button>
            </>
          )}
        </aside>
      </div>
      {preview && (
        <div className="labPreview">
          <button onClick={() => show(false)}>← Back to drawing</button>
          <div className="labTools">
            <button
              className={preview === "all" ? "" : "outline"}
              onClick={() => show("all")}
            >
              Exterior
            </button>
            {levels.map((_, i) => (
              <button
                key={i}
                className={preview === i + 1 ? "" : "outline"}
                onClick={() => show(i + 1)}
              >
                Floor {i + 1}
              </button>
            ))}
          </div>
          <Space
            key={preview}
            shared={{
              name: name || "Floor " + (index + 1),
              layout:
                preview === "all"
                  ? buildingShell(levels)
                  : buildLevel(levels[preview - 1]),
              colors: {},
              objects: [],
            }}
            internal
          />
        </div>
      )}
    </div>
  );
}
export function Lab({ api }) {
  const [list, refresh] = useState(),
    [seed, build] = useState(),
    [building, open] = useState(),
    [editing, edit] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  async function run(action) {
    wait(true);
    warn("");
    try {
      await action?.();
      refresh(await api("admin/lab"));
    } catch (err) {
      warn(err.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    run();
  }, []);
  if (building) {
    if (editing)
      return <Space building={building} onClose={() => edit(false)} />;
    async function scoped(path, body) {
      if (path === "community") return [];
      if (path === "admin/space") return buildLevel(building.levels[0]);
      const result = await api(
        path.replace("admin/designs", "admin/lab/" + building.id + "/designs"),
        body
          ? {
              name: body.name,
              levels: building.levels.map(() => ({ colors: {}, objects: [] })),
            }
          : undefined,
      );
      return result.levels ? { ...result, ...result.levels[0] } : result;
    }
    return (
      <>
        <button
          className="outline"
          onClick={() => {
            open(null);
            run();
          }}
        >
          ← Experimental library
        </button>
        <Projects
          api={scoped}
          building={building}
          enter={(file) => {
            sessionStorage.setItem("lab-" + building.id, file);
            edit(true);
          }}
        />
      </>
    );
  }
  return (
    <div className="labHome">
      {error && <p role="alert">{error}</p>}
      {seed !== undefined ? (
        <Builder
          seed={seed}
          busy={busy}
          close={() => build(undefined)}
          save={(body) =>
            run(async () => {
              await api("admin/lab", body);
              build(undefined);
            })
          }
        />
      ) : (
        <>
          <div className="memberHead">
            <h1>Floorplan (Experimental)</h1>
            <button onClick={() => build(null)}>+ New building</button>
          </div>
          <p>
            Private library · Choose a building to furnish it or adapt a copy of
            its layout.
          </p>
          <div className="labCards">
            {list?.map((b) => (
              <article key={b.id}>
                <Drawing level={b.levels[0]} mini id={"grid" + b.id} />
                <h2>{b.name}</h2>
                <p>
                  {b.levels.length} floors ·{" "}
                  {b.levels.reduce((n, l) => n + l.rooms.length, 0)} spaces ·{" "}
                  {b.projects} designs
                </p>
                <div className="labTools">
                  <button onClick={() => open(b)}>Designs</button>
                  <button
                    className="outline"
                    onClick={() => build({ ...b, name: b.name + " copy" })}
                  >
                    Edit a copy
                  </button>
                  {!b.projects && (
                    <button
                      className="outline"
                      disabled={busy}
                      onClick={() => {
                        if (confirm("Delete " + b.name + "?"))
                          run(() => api("admin/lab/" + b.id, null, "DELETE"));
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </article>
            ))}
            {list && !list.length && (
              <article>
                <Drawing level={sample} mini />
                <h2>Studio wing</h2>
                <p>Starter layout · 4 spaces</p>
                <button
                  className="outline"
                  onClick={() =>
                    build({ name: "Studio wing", levels: [sample] })
                  }
                >
                  Customize starter
                </button>
              </article>
            )}
          </div>
        </>
      )}
    </div>
  );
}
