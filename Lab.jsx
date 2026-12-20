import { Fa } from "./Icons.jsx";
import React, { useState, useRef, useEffect } from "react";
import { DoorSymbol, Space } from "./Space.jsx";
import { Projects } from "./Members.jsx";
import {
  buildLevel,
  doorStyles,
  alignments,
  positionOpening,
  validateBuilding,
  floorPlan,
  contains,
  corners,
  sides,
  mergeRooms,
  pieces,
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
  selection = [],
  cut = -1,
  fixture = -1,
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
          <polygon
            points={corners(r).join(" ")}
            fill={floors[r.floor]}
            stroke={selection.includes(i) ? "#00855e" : "#244a44"}
            strokeWidth={selection.includes(i) ? 0.65 : 0.39}
            strokeDasharray={r.wall === "plaster" ? "1 .15" : undefined}
          />
          <svg
            x={pieces(r)[0].x}
            y={pieces(r)[0].y}
            width={Math.max(0, pieces(r)[0].w)}
            height={Math.max(0, pieces(r)[0].h)}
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
          const [x, y] = line(r, o.edge, o.start),
            active = fixture === j && selection.includes(i);
          return (
            <g
              key={i + "-" + j}
              data-room={i}
              data-opening={j}
              transform={`translate(${x} ${y}) rotate(${sides(r)[o.edge].direction * 90})`}
              stroke={active ? "#007950" : "#30504a"}
              style={{ cursor: "pointer" }}
            >
              <path
                d={"M0 0H" + o.width}
                stroke={o.type === "glass" ? "#088ab1" : "#fafcfb"}
                strokeWidth=".95"
              />
              {o.type === "door" && <DoorSymbol width={o.width} door={o} />}
              {o.type === "passage" && (
                <path d={`M0 -.55V.55M${o.width} -.55V.55`} strokeWidth=".2" />
              )}
              <rect
                x="0"
                y="-.85"
                width={o.width}
                height="1.7"
                rx=".15"
                fill={active ? "#00ac752b" : "transparent"}
                strokeWidth={active ? 0.23 : 0}
              />
            </g>
          );
        }),
      )}
      {level.cutouts?.map(({ x, y, w, h }, i) => (
        <g key={i} stroke={cut === i ? "#00855e" : "#254756"}>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill="#f6fbff"
            strokeWidth={cut === i ? 0.65 : 0.35}
          />
          <path
            d={`M${x} ${y}l${w} ${h}m0 -${h}l-${w} ${h}`}
            strokeWidth=".15"
          />
        </g>
      ))}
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
function OpeningProperties({ room, o, edit, remove, back }) {
  const edges = sides(room),
    wall = edges[o.edge],
    space = Math.max(0, wall.length - o.width);
  const style = o.style || "solid";
  const paired = ["double", "doubleGlass"].includes(style);
  const sliding = style === "sliding";
  const compass = ["west", "north", "east", "south"];
  const from = compass[wall.direction],
    to = compass[(wall.direction + 2) % 4];
  function select(label, choices, value, change) {
    return (
      <label>
        {label}
        <select
          aria-label={label}
          value={value}
          onChange={(e) => change(e.target.value)}
        >
          {Object.entries(choices).map(([k, text]) => (
            <option key={k} value={k}>
              {text}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function move(start) {
    edit({ start, align: "manual" });
  }
  return (
    <>
      <button className="outline" onClick={back}>
        ← {room.name}
      </button>
      {select("Opening type", types, o.type, (type) => edit({ type }))}
      {o.type === "door" && (
        <>
          {select("Door style", doorStyles, style, (style) => edit({ style }))}
          {!sliding &&
            select(
              "Swing direction",
              { in: "Into " + room.name, out: "Out of " + room.name },
              o.swing || "in",
              (swing) => edit({ swing }),
            )}
          {!paired &&
            select(
              sliding ? "Slide toward" : "Hinge side",
              { start: from + " end", end: to + " end" },
              o.hinge || "start",
              (hinge) => edit({ hinge }),
            )}
        </>
      )}
      {select(
        "Wall",
        Object.fromEntries(
          edges.map((s) => [
            s.edge,
            s.edge +
              1 +
              " · " +
              ["North", "East", "South", "West"][s.direction] +
              " · " +
              s.length +
              " ft",
          ]),
        ),
        o.edge,
        (key) => {
          const edge = +key;
          edit({
            edge,
            start: Math.min(o.start, Math.max(0, edges[edge].length - o.width)),
          });
        },
      )}
      {select("Alignment", alignments, o.align || "manual", (align) =>
        edit({ align }),
      )}
      <div className="labDimensions">
        <label>
          Width (ft)
          <input
            type="number"
            min="2"
            step=".25"
            max={wall.length}
            value={o.width}
            onChange={(e) => {
              const width = Math.max(
                2,
                Math.min(wall.length, Math.round(+e.target.value * 4) / 4),
              );
              edit({ width, start: Math.min(o.start, wall.length - width) });
            }}
          />
        </label>
        <label>
          Offset (ft)
          <input
            type="number"
            step=".125"
            min="0"
            max={space}
            value={o.start}
            onChange={(e) =>
              move(
                Math.min(
                  space,
                  Math.max(0, Math.round(+e.target.value * 8) / 8),
                ),
              )
            }
          />
        </label>
      </div>
      <label>
        Position along wall
        <input
          type="range"
          min="0"
          max={space}
          step=".125"
          value={o.start}
          onChange={(e) => move(+e.target.value)}
        />
      </label>
      <div className="wallDistances">
        <span>
          {from} · {o.start} ft
        </span>
        <span>
          {to} · {space - o.start} ft
        </span>
      </div>
      <button className="outline" onClick={remove}>
        Remove opening
      </button>
    </>
  );
}
const types = { door: "Door", glass: "Window", passage: "Opening" };
function Builder({ seed, save, close, busy }) {
  const [name, title] = useState(seed?.name || ""),
    [levels, set] = useState(seed?.levels || [empty()]),
    [index, go] = useState(0),
    [tool, choose] = useState("Room"),
    [draft, draw] = useState(),
    [message, say] = useState(""),
    [preview, show] = useState(false);
  const [selection, select] = useState(seed?.levels[0].rooms.length ? [0] : []),
    [cut, setCut] = useState(-1),
    [multi, toggle] = useState(false),
    [panel, setPanel] = useState("");
  const [fixture, focusOpening] = useState(-1),
    [placement, alignNew] = useState("manual");
  const selected = selection.at(-1) ?? -1;
  const start = useRef(),
    past = useRef([]),
    future = useRef([]);
  const level = levels[index],
    { rooms, cutouts = [] } = level,
    r = rooms[selected],
    opening = cutouts[cut];
  const chosen = selection.length === 1 ? r?.openings[fixture] : null;
  function editOpening(values) {
    const next = { ...chosen, ...values };
    update({
      openings: r.openings.map((v, j) =>
        j === fixture ? positionOpening(next, sides(r)[next.edge].length) : v,
      ),
    });
  }
  function pick(i, extend = false) {
    focusOpening(-1);
    setCut(-1);
    select(
      i < 0
        ? []
        : extend
          ? selection.includes(i)
            ? selection.filter((j) => j !== i)
            : [...selection, i]
          : [i],
    );
  }
  function pickCut(i) {
    focusOpening(-1);
    select([]);
    setCut(i);
  }
  function snapshot() {
    return [levels, index, selection, cut, fixture];
  }
  function travel(back) {
    const from = back ? past : future,
      to = back ? future : past;
    if (!from.current.length) return;
    to.current.push(snapshot());
    const [old, i, ids, c, f] = from.current.pop();
    set(old);
    go(i);
    select(ids);
    setCut(c);
    focusOpening(f);
    say("");
  }
  function change(next) {
    past.current.push(snapshot());
    future.current = [];
    if (past.current.length > 80) past.current.shift();
    set(next);
    say("");
  }
  function remove() {
    if (chosen) {
      update({ openings: r.openings.filter((_, i) => i !== fixture) });
      focusOpening(-1);
      return;
    }
    if (opening) {
      patch({ cutouts: cutouts.filter((_, i) => i !== cut) });
      pick(-1);
      return;
    }
    if (!selection.length) return;
    patch({
      rooms: rooms.filter((_, i) => !selection.includes(i)),
      cutouts: cutouts.filter(
        (c) => !selection.some((i) => contains(rooms[i], c.x, c.y)),
      ),
    });
    pick(-1);
  }
  function merge() {
    try {
      const merged = mergeRooms(selection.map((i) => rooms[i]));
      const first = Math.min(...selection);
      const next = rooms.flatMap((q, i) =>
        i === first ? [merged] : selection.includes(i) ? [] : [q],
      );
      buildLevel({ ...level, rooms: next }, levels[index - 1]);
      patch({ rooms: next });
      pick(first);
      choose("Select");
      toggle(false);
    } catch (err) {
      say(err.message);
    }
  }
  function all() {
    focusOpening(-1);
    select(rooms.map((_, i) => i));
    setCut(-1);
    choose("Select");
  }
  function clear() {
    pick(-1);
    choose("Select");
    toggle(false);
    start.current = null;
    draw(null);
    setPanel("");
  }
  function submit() {
    if (!name.trim()) {
      say("Enter a building name.");
      return;
    }
    check(() => save({ name, levels }));
  }
  useEffect(() => {
    function key(e) {
      if (preview) {
        if (e.key === "Escape") show(false);
        return;
      }
      if (
        busy ||
        e.target.closest("input,select,textarea,[contenteditable=true]")
      )
        return;
      const cmd = e.metaKey || e.ctrlKey,
        k = e.key.toLowerCase();
      if (cmd && k === "a") all();
      else if (cmd && k === "z") travel(!e.shiftKey);
      else if (cmd && k === "y") travel(false);
      else if (cmd && k === "s") submit();
      else if (k === "escape") clear();
      else if (k === "delete" || k === "backspace") remove();
      else if (!cmd && !e.altKey && k === "m") merge();
      else if (!cmd && !e.altKey && k === "v") choose("Select");
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function patch(values) {
    change(levels.map((l, i) => (i === index ? { ...l, ...values } : l)));
  }
  function update(values) {
    if (values.w || values.h) {
      const edges = sides({ ...r, ...values });
      values.openings = r.openings.map((o) =>
        positionOpening(o, edges[o.edge].length),
      );
    }

    patch({
      rooms: rooms.map((item, i) =>
        selection.includes(i) ? { ...item, ...values } : item,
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
      const extend = multi || e.shiftKey || e.metaKey || e.ctrlKey;
      const target = e.target.closest("[data-opening]");
      if (target && !extend) {
        pick(+target.dataset.room);
        focusOpening(+target.dataset.opening);
        setPanel("props");
        return;
      }
      if (tool === "Select" || extend) {
        const c = cutouts.findIndex((c) => contains(c, x, y));
        if (c >= 0) pickCut(c);
        else
          pick(
            rooms.findIndex((r) => contains(r, x, y)),
            extend,
          );
        return;
      }
      if (["Room", "Hallway", "Cutout"].includes(tool)) {
        start.current = [x, y];
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
      const width = tool === "Door" ? 3 : tool === "Opening" ? 4 : 5;
      for (const [i, item] of rooms.entries()) {
        const wall = sides(item).find((s) => {
          const along = (x - s.x) * s.u + (y - s.y) * s.v;
          return (
            Math.abs((x - s.x) * s.v - (y - s.y) * s.u) <= 1 &&
            along >= 0 &&
            along <= s.length
          );
        });
        if (!wall) continue;
        const along = (x - wall.x) * wall.u + (y - wall.y) * wall.v;
        const align =
          placement === "manual" && Math.abs(along - wall.length / 2) <= 0.5
            ? "center"
            : placement;
        const opening = positionOpening(
          {
            edge: wall.edge,
            start: Math.max(
              0,
              Math.min(wall.length - width, along - width / 2),
            ),
            align,
            width,
            type:
              tool === "Door"
                ? "door"
                : tool === "Opening"
                  ? "passage"
                  : "glass",
          },
          wall.length,
        );
        const next = rooms.map((q, j) =>
          j === i ? { ...q, openings: [...q.openings, opening] } : q,
        );
        try {
          buildLevel({ ...level, rooms: next }, levels[index - 1]);
          patch({ rooms: next });
          pick(i);
          focusOpening(item.openings.length);
          setPanel("props");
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
      if (tool === "Cutout") {
        const next = [...cutouts, { x, y, w: width, h: height }];
        try {
          buildLevel({ ...level, cutouts: next }, levels[index - 1]);
          patch({ cutouts: next });
          pickCut(cutouts.length);
        } catch (err) {
          say(err.message);
        }
        return;
      }
      const next = [
        ...rooms,
        room(tool + " " + letter(rooms.length), x, y, width, height),
      ];
      try {
        buildLevel({ ...level, rooms: next }, levels[index - 1]);
        patch({ rooms: next });
        pick(rooms.length);
      } catch (err) {
        say(err.message);
      }
    },
  };
  function check(fn) {
    try {
      validateBuilding(levels);
      say("");
      fn();
    } catch (err) {
      say(err.message);
    }
  }
  function switchTo(i) {
    go(i);
    if (!i && tool === "Cutout") choose("Select");
    pick(-1);
    say("");
  }
  function options(label, items, value, fn) {
    return (
      <label>
        {label}
        <select
          aria-label={label}
          value={value}
          onChange={(e) => fn(e.target.value)}
        >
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
    <div className="labBuilder" data-panel={panel}>
      <header>
        <button
          className="outline"
          onClick={() => {
            if (!past.current.length || confirm("Discard this draft?")) close();
          }}
        >
          ← Library
        </button>
        <button
          className="outline labMobile"
          onClick={() => setPanel(panel === "tools" ? "" : "tools")}
        >
          Tools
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
          onClick={() => travel(true)}
          aria-label="Undo"
        >
          <Fa name="rotate-left" />
        </button>
        <button
          className="outline"
          aria-label="Redo"
          disabled={!future.current.length}
          onClick={() => travel(false)}
        >
          <Fa name="rotate-right" />
        </button>
        <button
          className="outline labMobile"
          onClick={() => setPanel(panel === "props" ? "" : "props")}
        >
          Properties
        </button>
        <button className="outline" onClick={() => check(() => show("all"))}>
          3D preview
        </button>
        <button disabled={busy || !name.trim()} onClick={submit}>
          Save to library
        </button>
      </header>
      <div className="labStudio">
        <aside className="labPalette">
          <h3>Drawing tools</h3>
          <div className="labChoices">
            {Object.entries({
              Select: "arrow-pointer",
              Room: "draw-polygon",
              Hallway: "road",
              Door: "door-open",
              Window: "table-columns",
              Opening: "arrows-left-right",
              Cutout: "border-none",
            }).map(([t, icon]) => (
              <button
                key={t}
                disabled={t === "Cutout" && !index}
                title={t === "Cutout" && !index ? "Available above Floor 1" : t}
                aria-pressed={tool === t}
                onClick={() => {
                  choose(t);
                  toggle(false);
                  say("");
                  setPanel("");
                }}
              >
                <Fa name={icon} />
                {t}
              </button>
            ))}
          </div>
          <button
            className="outline"
            aria-pressed={multi}
            onClick={() => {
              choose("Select");
              toggle(!multi);
            }}
          >
            <Fa name="object-group" /> Multi-select
          </button>
          {["Door", "Window", "Opening"].includes(tool) &&
            options(
              "Place on wall",
              { ...alignments, manual: "Click position" },
              placement,
              alignNew,
            )}
          <h3>
            Spaces <small>{rooms.length}</small>
          </h3>
          <div className="labTree">
            {rooms.map((q, i) => (
              <button
                key={i}
                aria-pressed={selection.includes(i)}
                onClick={(e) => {
                  choose("Select");
                  pick(i, multi || e.shiftKey || e.metaKey || e.ctrlKey);
                }}
              >
                <i style={{ background: floors[q.floor] }} />
                {q.name || letter(i)}
              </button>
            ))}
            {cutouts.map((c, i) => (
              <button
                key={"c" + i}
                aria-pressed={cut === i}
                onClick={() => {
                  choose("Select");
                  pickCut(i);
                }}
              >
                <Fa name="border-none" />
                Cutout {i + 1}
              </button>
            ))}
          </div>
          {!rooms.length && <p>Drag on the grid to draw your first room.</p>}
          <details>
            <summary>Keyboard shortcuts</summary>
            <p>
              V · Select
              <br />
              Shift + click · Multi-select
              <br />⌘ / Ctrl A · Select all
              <br />M · Merge rooms
              <br />
              Delete / Backspace · Remove
              <br />
              Esc · Clear selection
              <br />⌘ / Ctrl Z · Undo
              <br />⌘ / Ctrl Shift Z · Redo
              <br />⌘ / Ctrl S · Save
            </p>
          </details>
        </aside>
        <main>
          <div className="labContext">
            <strong>Floor {index + 1}</strong>
            <span>{tool} · 1 ft snap</span>
            <span>120 × 80 ft</span>
          </div>
          <Drawing {...{ level, draft, events, selection, cut, fixture }} />
          <div className="labHint">
            {message ? (
              <strong role="alert">{message}</strong>
            ) : tool === "Select" ? (
              "Shift-click to select multiple spaces."
            ) : tool === "Cutout" ? (
              "Drag over a room below. Leave 1 ft clear for railings."
            ) : tool === "Room" || tool === "Hallway" ? (
              "Drag to draw · Each grid square is 5 × 5 ft"
            ) : (
              "Click a wall to add a " + tool.toLowerCase() + "."
            )}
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
                  const remaining = levels.filter((_, i) => i !== index);
                  if (index === 0)
                    remaining[0] = { ...remaining[0], cutouts: [] };
                  change(remaining);
                  switchTo(0);
                }}
              >
                Remove floor
              </button>
            )}
          </div>
        </main>
        <aside className="labProperties">
          <h3>Properties</h3>
          {opening && (
            <>
              <b>Cutout {cut + 1} · Auto railings</b>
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
                      min={0}
                      value={opening[k]}
                      onChange={(e) =>
                        patch({
                          cutouts: cutouts.map((v, j) =>
                            j === cut
                              ? { ...v, [k]: clamp(+e.target.value, 120) }
                              : v,
                          ),
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <button className="outline" onClick={remove}>
                Remove cutout
              </button>
            </>
          )}
          {selection.length > 1 && (
            <>
              <strong>{selection.length} spaces selected</strong>
              <p>
                Keep the first space’s name and finishes. Remove shared walls
                and their openings.
              </p>
              <button onClick={merge}>Merge rooms</button>
              <button className="outline" onClick={remove}>
                Delete selected
              </button>
            </>
          )}
          {chosen ? (
            <OpeningProperties
              room={r}
              o={chosen}
              edit={editOpening}
              remove={remove}
              back={() => focusOpening(-1)}
            />
          ) : (
            options(
              "Exterior",
              Object.fromEntries(Object.keys(ground).map((k) => [k, k])),
              level.site,
              (site) => patch({ site }),
            )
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
          {r && !chosen && selection.length === 1 && (
            <>
              <label>
                Name
                <input
                  value={r.name}
                  maxLength={40}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </label>
              {!r.parts && (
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
              )}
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
                <button
                  className="outline"
                  key={i}
                  onClick={() => focusOpening(i)}
                >
                  {types[o.type]} {i + 1} ·{" "}
                  {
                    ["North", "East", "South", "West"][
                      sides(r)[o.edge].direction
                    ]
                  }{" "}
                  · {o.width} ft
                </button>
              ))}
              <button className="outline" onClick={remove}>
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
                  : floorPlan(levels, preview - 1),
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
