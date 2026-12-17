import React, { useState, useEffect } from "react";
import { Assets, assetName, size } from "./Assets.jsx";
import { SnapTools } from "./Planner.jsx";
import {
  catalog,
  dimensions,
  spans,
  machine,
  surface,
  usedWidth,
  validOptions,
} from "./furniture.js";
import { placement } from "./placement.js";
import { Fa } from "./Icons.jsx";

function Options({ item, patch }) {
  const { kind, gear = [] } = item;
  const range = spans[kind],
    width = dimensions(item)[1],
    used = usedWidth(gear);
  const limit = Math.floor((width - used) * 20) / 40;
  return (
    <>
      {range && (
        <label>
          Width · {width} ft
          <input
            type="range"
            aria-label="Width in feet"
            min={Math.max(range[0], Math.ceil(used))}
            max={range[1]}
            value={width}
            step="1"
            onChange={(e) => {
              const width = +e.target.value,
                space = (width - used) / 2;
              patch(
                {
                  width,
                  ...(gear.length
                    ? {
                        offset: Math.min(
                          space,
                          Math.max(-space, item.offset || 0),
                        ),
                      }
                    : {}),
                },
                "width",
              );
            }}
          />
        </label>
      )}
      {surface[kind] && (
        <>
          <strong>Equipment</strong>
          {gear.map((k, i) => (
            <div className="toolRow" key={i}>
              <span>{assetName(k)}</span>
              <Tool
                title={"Remove " + assetName(k)}
                icon="xmark"
                onClick={() =>
                  patch({ gear: gear.filter((_, j) => j !== i), offset: 0 })
                }
              />
            </div>
          ))}
          {gear.length > 0 && limit > 0 && (
            <label>
              Position on surface
              <input
                type="range"
                min={-limit}
                max={limit}
                step=".025"
                value={item.offset || 0}
                onChange={(e) => patch({ offset: +e.target.value }, "offset")}
              />
            </label>
          )}
          <select
            aria-label="Add equipment"
            value=""
            onChange={(e) =>
              patch({ gear: [...gear, e.target.value], offset: 0 })
            }
          >
            <option value="" disabled>
              Add equipment…
            </option>
            {["x1c", "laser"].map((k) => (
              <option
                key={k}
                value={k}
                disabled={
                  !validOptions({ ...item, gear: [...gear, k], offset: 0 })
                }
              >
                {assetName(k)}
              </option>
            ))}
          </select>
        </>
      )}
    </>
  );
}

function Tool({ icon, title, ...props }) {
  return (
    <button title={title} aria-label={title} {...props}>
      <Fa name={icon} />
    </button>
  );
}
const date = (t) =>
  new Date(t).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
function Versions({ state: s, hide }) {
  const { plan, list, busy, dirty } = s;
  async function load(id) {
    if (await s.open(id)) hide();
  }
  return (
    <div className="saves">
      <div className="toolRow">
        <button disabled={!!busy} onClick={() => load()}>
          <Fa name="plus" />
          New
        </button>
        <button disabled={!!busy} onClick={() => s.save(true)}>
          Save a copy
        </button>
      </div>
      <button
        className="primary"
        disabled={!!busy || !plan.id || dirty}
        onClick={s.publish}
      >
        {plan.published ? "Unpublish" : "Publish version"}
      </button>
      <a href="/designs" target="_blank" rel="noreferrer">
        Public proposals ↗
      </a>
      <b>All saves ({list.length})</b>
      {list.map((v) => (
        <button
          key={v.id}
          aria-pressed={plan.id === v.id}
          disabled={!!busy}
          onClick={() => load(v.id)}
        >
          <strong>
            {v.name} · v{v.version}
          </strong>
          <small>
            {date(v.created)}
            {v.published ? " · Public" : ""}
          </small>
        </button>
      ))}
    </div>
  );
}
export function Editor({
  state,
  data,
  active,
  select,
  mode,
  toggle,
  notice,
  onClose,
  children,
}) {
  const [tab, setTab] = useState("Assets"),
    [panel, setPanel] = useState(""),
    [help, setHelp] = useState(false);
  const { plan, busy, dirty, error, save, travel } = state;
  const [edge, wall] = useState("");
  const {
    plan: { objects, colors },
    change,
    selected,
    pick,
    update,
  } = state;
  const room = data.rooms.find((r) => r[0] === active) || data.rooms[0];
  const walls = data.segments.filter(
    (s) => s.room === room[0] && s.type === "wall",
  );
  const key = walls.some((w) => w.key === edge) ? edge : room[0];
  const o = objects[selected];
  function add(kind) {
    const equipment = machine(kind) ? kind : null;
    if (equipment && surface[o?.kind]) {
      const gear = [...(o.gear || []), equipment];
      if (!validOptions({ ...o, gear, offset: 0 }))
        return alert("This surface is full. Extend it or choose a larger one.");
      update(selected, { gear, offset: 0 });
      setPanel("");
      return;
    }
    if (equipment) kind = "bench";
    const [x, z] = room[2];
    let item = { kind, x, z, angle: 0, color: catalog[kind][3] };
    if (equipment) item.gear = [equipment];
    if (["wall", "counter", "peg", "pair"].includes(kind)) {
      const min = spans[kind]?.[0] ?? catalog[kind][1];
      const s =
        walls.find((w) => w.key === key && w.l >= min) ||
        [...walls].sort((a, b) => b.l - a.l).find((w) => w.l >= min);
      if (!s)
        return alert(
          "Select a room with at least " + min + " ft of solid wall.",
        );
      if (s.l < catalog[kind][1]) item.width = Math.floor(s.l);
      const midpoint = {
        x: s.x + (s.u * s.l) / 2 - s.v * 0.5,
        z: s.z + (s.v * s.l) / 2 + s.u * 0.5,
      };
      Object.assign(
        item,
        placement(
          item,
          midpoint,
          { ...data, segments: [s] },
          { grid: state.grid, walls: true },
        ),
      );
    } else {
      Object.assign(item, placement(item, item, data, state));
      for (
        let n = 1;
        n < 10 &&
        objects.some((p) => Math.hypot(p.x - item.x, p.z - item.z) < 0.5);
        n++
      )
        Object.assign(item, placement(item, { x: x + n * 2, z }, data, state));
    }
    setPanel("");
    change({ objects: [...objects, item] });
    pick(objects.length);
  }
  function remove() {
    change({ objects: objects.filter((_, i) => i !== selected) });
    pick(-1);
  }
  function rotate(dir = 1) {
    update(selected, { angle: (o.angle + dir * 90) % 360 });
  }
  function duplicate() {
    if (objects.length >= 300) return;
    const step = state.grid || 1;
    const pos = placement(o, { x: o.x + step, z: o.z + step }, data, state);
    change({ objects: [...objects, { ...o, ...pos }] });
    pick(objects.length);
  }
  const arrows = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  useEffect(() => {
    function press(e) {
      if (e.isComposing || busy === "Loading") return;
      const cmd = e.ctrlKey || e.metaKey,
        k = e.key.toLowerCase();
      if (cmd && k === "s") {
        e.preventDefault();
        if (!busy && !e.repeat) save();
        return;
      }
      if (e.target.closest("input,select,textarea,[contenteditable]")) return;
      if (cmd && ["z", "y"].includes(k)) travel(k === "z" && !e.shiftKey);
      else if (k === "escape") {
        pick(-1);
        setPanel("");
        setHelp(false);
      } else if (k === "?") setHelp((v) => !v);
      else if (!o) return;
      else if (cmd && k === "d") {
        if (!e.repeat) duplicate();
      } else if (cmd || e.altKey) return;
      else if (k === "r") rotate(e.shiftKey ? -1 : 1);
      else if (["delete", "backspace"].includes(k)) remove();
      else if (arrows[e.key]) {
        const [x, z] = arrows[e.key],
          step = state.grid || 0.25;
        update(
          selected,
          placement(
            o,
            { x: o.x + x * step, z: o.z + z * step },
            data,
            state,
            true,
          ),
          "nudge" + selected,
        );
      } else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });
  const hide = () => setPanel("");
  return (
    <div className="plannerApp" data-panel={panel}>
      <div className="planTop">
        <Tool
          title="Back to projects"
          icon="arrow-left"
          disabled={!!busy}
          onClick={async () => {
            if (
              !dirty ||
              (await save()) ||
              confirm("Leave without saving changes?")
            )
              onClose();
          }}
        />
        <div className="planMark">
          <Fa name="cube" />
        </div>
        <div className="planTitle">
          <input
            aria-label="Design name"
            maxLength={100}
            disabled={busy === "Loading"}
            value={plan.name}
            onChange={(e) => change({ name: e.target.value }, "name")}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.target.blur();
            }}
          />
          <small role="status">
            {plan.id && "v" + plan.version + " · "}
            {busy ||
              (dirty
                ? "Unsaved changes"
                : plan.created
                  ? "Saved " + date(plan.created)
                  : "New design")}
          </small>
        </div>
        <Tool
          icon="rotate-left"
          title="Undo"
          disabled={!state.canUndo || busy === "Loading"}
          onClick={() => travel(true)}
        />
        <Tool
          icon="rotate-right"
          title="Redo"
          disabled={!state.canRedo || busy === "Loading"}
          onClick={() => travel(false)}
        />
        <Tool
          icon="keyboard"
          title="Keyboard shortcuts"
          aria-pressed={help}
          onClick={() => setHelp(!help)}
        />
        <button
          aria-label="Save"
          className="savePlan"
          disabled={!!busy}
          onClick={() => save()}
        >
          <Fa name="floppy-disk" />
          <span>Save</span>
        </button>
        <div className="viewMode">
          {["3D", "2D"].map((m) => (
            <button key={m} aria-pressed={mode === m} onClick={() => toggle(m)}>
              {m}
            </button>
          ))}
        </div>
      </div>
      {help && (
        <div className="keyGuide">
          <Tool
            icon="xmark"
            title="Close shortcuts"
            onClick={() => setHelp(false)}
          />
          <strong>Keyboard shortcuts</strong>
          {[
            "Save|⌘ / Ctrl S",
            "Undo|⌘ / Ctrl Z",
            "Redo|⌘ / Ctrl Shift Z",
            "Duplicate|⌘ / Ctrl D",
            "Rotate ±90°|R / Shift R",
            "Move|Arrow keys",
            "Remove|Delete / Backspace",
            "Deselect|Esc",
          ].map((t) => (
            <div key={t}>
              {t.split("|")[0]}
              <kbd>{t.split("|")[1]}</kbd>
            </div>
          ))}
        </div>
      )}
      <div className="library">
        <div className="planTabs">
          {["Assets", "Versions"].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              <Fa name={t === "Assets" ? "shapes" : "clock-rotate-left"} />
              {t}
            </button>
          ))}
        </div>
        <div hidden={tab !== "Assets"} className="assetPanel">
          <small>
            {objects.length >= 300
              ? "300 item limit reached"
              : "Adding to Room " + room[0]}
          </small>
          <Assets
            add={add}
            disabled={busy === "Loading" || objects.length >= 300}
          />
        </div>
        {tab === "Versions" && <Versions state={state} hide={hide} />}
      </div>
      <div className="planStage" inert={busy === "Loading"}>
        {children}
        {(error || notice) && (
          <div className="planNotice" role="alert">
            {error || notice}
          </div>
        )}
      </div>
      <div className="inspector">
        <b>Properties</b>
        <select
          aria-label="Selection"
          value={o ? selected : -1}
          onChange={(e) => pick(+e.target.value)}
        >
          <option value={-1}>Room {room[0]}</option>
          {objects.map((item, i) => (
            <option key={i} value={i}>
              {i + 1} · {assetName(item.kind)}
            </option>
          ))}
        </select>
        <fieldset disabled={busy === "Loading"} key={selected}>
          {o ? (
            <>
              <strong>{assetName(o.kind)}</strong>
              <small>{size(o.kind, o.width)}</small>
              <Options
                item={o}
                patch={(patch, group) =>
                  update(selected, patch, group ? group + selected : undefined)
                }
              />
              <div className="coords">
                {["x", "z", "angle"].map((k) => (
                  <label key={k}>
                    {k === "angle" ? "Angle °" : k.toUpperCase() + " (ft)"}
                    <input
                      type="number"
                      step="any"
                      value={+o[k].toFixed(3)}
                      onChange={(e) =>
                        update(
                          selected,
                          {
                            [k]: Math.max(
                              k === "angle" ? -360 : 0,
                              Math.min(
                                k === "angle"
                                  ? 360
                                  : k === "x"
                                    ? data.width
                                    : data.depth,
                                +e.target.value,
                              ),
                            ),
                          },
                          k + selected,
                        )
                      }
                    />
                  </label>
                ))}
              </div>
              {o.kind === "peg" ? (
                <label>
                  Finish
                  <select
                    aria-label="Finish"
                    value={o.color}
                    onChange={(e) =>
                      update(selected, { color: e.target.value })
                    }
                  >
                    <option value="#232627">Black</option>
                    <option value="#ffffff">White</option>
                  </select>
                </label>
              ) : (
                <label>
                  Finish
                  <input
                    type="color"
                    value={o.color}
                    onChange={(e) =>
                      update(
                        selected,
                        { color: e.target.value },
                        "finish" + selected,
                      )
                    }
                  />
                </label>
              )}
              <div className="toolRow">
                <button onClick={() => rotate()}>
                  <Fa name="rotate-right" />
                  Rotate
                </button>
                <Tool
                  title="Duplicate"
                  icon="copy"
                  disabled={objects.length >= 300}
                  onClick={duplicate}
                />
                <Tool title="Remove" icon="trash" onClick={remove} />
              </div>
              <button onClick={() => pick(-1)}>Room properties</button>
            </>
          ) : (
            <>
              <strong>Room {room[0]}</strong>
              <small>{room[1]}</small>
              <label>
                Wall
                <select value={key} onChange={(e) => wall(e.target.value)}>
                  <option value={room[0]}>All walls</option>
                  {walls.map((s, i) => (
                    <option value={s.key} key={s.key}>
                      Wall {i + 1} · {s.l.toFixed(1)} ft
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Paint
                <input
                  type="color"
                  value={colors[key] || colors[room[0]] || "#f9f6e8"}
                  onChange={(e) => {
                    const next = { ...colors };
                    if (key === room[0])
                      for (const w of walls) delete next[w.key];
                    change(
                      { colors: { ...next, [key]: e.target.value } },
                      "paint" + key,
                    );
                  }}
                />
              </label>
            </>
          )}
        </fieldset>
        <b>Placement</b>
        <SnapTools state={state} data={data} />
      </div>
      <div className="roomStrip">
        {["", ...data.rooms.map((r) => r[0])].map((id) => (
          <button
            key={id}
            aria-pressed={id === active}
            onClick={() => {
              select(id);
              pick(-1);
              wall("");
              hide();
            }}
          >
            {id ? (
              <>
                <span>Room </span>
                {id}
              </>
            ) : (
              "Whole space"
            )}
          </button>
        ))}
      </div>
      <div className="mobilePlan">
        {["Library", "Properties"].map((t) => (
          <button
            key={t}
            aria-pressed={panel === t}
            onClick={() => setPanel(panel === t ? "" : t)}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
