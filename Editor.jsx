import { schoolGroups } from "./equipment.js";
import { Render, plannerEvent } from "./Render.jsx";
import React, { useState, useEffect } from "react";
import { stock, tripod, specs, additionalCosts, prices } from "./owned.js";
import {
  Stock,
  money,
  categories,
  AssetIcon,
  Assets,
  assetName,
  size,
} from "./Assets.jsx";
import { SnapTools } from "./Planner.jsx";
import {
  inventory,
  catalog,
  dimensions,
  spans,
  machine,
  equipmentKinds,
  surface,
  usedWidth,
  validOptions,
} from "./furniture.js";
import { Picture } from "./Studio.jsx";
import { overlap, conflict, overCutout } from "./collision.js";
import { inRoom, canLineUp, wallRow } from "./placement.js";
import {
  capacity,
  role,
  seatCount,
  seatTotals,
  chairKinds,
  dividable,
  roundTable,
  displayKeys,
  fits,
  tv,
  paired,
  desktops,
  extras,
} from "./furniture.js";
import {
  translateSelection,
  placement,
  mounted,
  mountPoint,
  fitCounter,
} from "./placement.js";
import { Fa } from "./Icons.jsx";

function Screen({ item, id, patch }) {
  const dialog = React.useRef();
  const [library, list] = useState([]);
  const { image, mode = "fit" } = item.displays?.[id] || { image: item.screen };
  const name = id.startsWith("imac-")
    ? "iMac " + (Number(id.split("-")[1]) + 1)
    : id === "tv"
      ? "TV"
      : id.endsWith("macbook")
        ? "MacBook"
        : "Monitor " + (Number(id.at(-1)) + 1);
  function save(image, modeNext = mode) {
    const displays = { ...item.displays };
    if (image) displays[id] = { image, mode: modeNext };
    else delete displays[id];
    patch({ displays, screen: undefined });
    dialog.current.close();
  }
  async function browse() {
    dialog.current.showModal();
    try {
      const res = await fetch("/api/admin/screens");
      if (!res.ok) throw Error();
      list(await res.json());
    } catch {
      list(null);
    }
  }
  return (
    <div className="screenPicker">
      <button onClick={browse}>
        {image && <img alt="" src={"/api/admin/media/" + image} />}
        {name} image
      </button>
      {image && (
        <select
          aria-label={name + " image sizing"}
          value={mode}
          onChange={(e) => save(image, e.target.value)}
        >
          <option value="fit">Fit</option>
          <option value="fill">Fill</option>
          <option value="stretch">Stretch</option>
        </select>
      )}
      <dialog
        ref={dialog}
        aria-label={name + " image library"}
        className="screenLibrary"
      >
        <header>
          <b>{name} image</b>
          <button onClick={() => dialog.current.close()}>Close</button>
        </header>
        <Picture display title="Upload image" onChange={save} />
        {image && (
          <button onClick={() => save(null)}>Remove from screen</button>
        )}
        {!library && <p>Could not load your images.</p>}
        <div>
          {library?.map((m) => (
            <button
              key={m.id}
              aria-pressed={image === m.id}
              onClick={() => save(m.id)}
            >
              <img
                loading="lazy"
                alt={m.filename || "Saved image"}
                src={"/api/admin/media/" + m.id}
              />
            </button>
          ))}
        </div>
      </dialog>
    </div>
  );
}
function Options({ item, patch, data }) {
  const [chair, pickChair] = useState("seat");
  const seats = item.seats || [],
    max = capacity(item);
  const [desk, choose] = useState(0);
  const tops = desktops(item),
    slot = Math.min(desk, tops.length - 1),
    devices = item.desks?.[slot] || [];
  const wall = mounted(item.kind)
    ? mountPoint(item, item, data)?.segment
    : null;
  const { kind, gear = [] } = item;
  const range = spans[kind],
    width = dimensions(item)[1],
    used = usedWidth(gear);
  const limit = Math.floor((width - used) * 20) / 40;
  return (
    <>
      {tripod(kind) && (
        <label>
          Overall height · {item.height ?? specs[kind][3]}″
          <input
            type="range"
            aria-label="Light height in inches"
            min="48"
            max="96"
            value={item.height ?? specs[kind][3]}
            onChange={(e) => patch({ height: +e.target.value }, "height")}
          />
        </label>
      )}
      {kind === "adjustable" && (
        <label>
          Table height · {item.height ?? 36}″
          <input
            type="range"
            min="24"
            max="36"
            value={item.height ?? 36}
            onChange={(e) => patch({ height: +e.target.value }, "height")}
          />
        </label>
      )}
      {kind === "library" && (
        <label>
          Shelf offset · {item.shelfShift ?? 0}″
          <input
            type="range"
            min="-5"
            max="5"
            value={item.shelfShift ?? 0}
            onChange={(e) =>
              patch({ shelfShift: +e.target.value }, "shelfShift")
            }
          />
        </label>
      )}
      {mounted(kind) && (
        <label>
          Mounted wall
          <select
            value={wall?.key || ""}
            onChange={(e) => {
              const segment = data.segments.find(
                (s) => s.key === e.target.value,
              );
              patch(
                mountPoint(
                  item,
                  {
                    x: segment.x + (segment.u * segment.l) / 2,
                    z: segment.z + (segment.v * segment.l) / 2,
                  },
                  { segments: [segment] },
                ).pos,
              );
            }}
          >
            {data.segments
              .filter((s) => s.type === "wall" && s.l >= width - 1e-6)
              .map((s) => (
                <option key={s.key} value={s.key}>
                  Room {s.room} · Wall {s.key.split("-")[1]} · {s.l.toFixed(1)}{" "}
                  ft
                </option>
              ))}
          </select>
        </label>
      )}
      {kind === "counter" && wall && (
        <button
          onClick={() => {
            const fit = fitCounter(item, data);
            if (fit.width < used)
              return alert("Remove equipment before fitting this wall.");
            patch({ ...fit, ...(gear.length ? { offset: 0 } : {}) });
          }}
        >
          Stretch to fit wall
        </button>
      )}
      {kind === "wall" && (
        <label>
          TV diagonal · {item.diagonal || 63}″
          <input
            aria-label="TV diagonal in inches"
            type="range"
            min="24"
            max="80"
            value={item.diagonal || 63}
            onChange={(e) => patch({ diagonal: +e.target.value }, "size")}
          />
        </label>
      )}
      {tv(kind) && <Screen item={item} id="tv" patch={patch} />}
      {paired(kind) && (
        <label>
          Connected pairs
          <select
            value={item.count || 1}
            onChange={(e) => {
              const count = +e.target.value;
              if (
                item.desks?.slice(count * 2).some((d) => d.length) &&
                !confirm("Remove accessories on the desks being removed?")
              )
                return;
              patch({ count, desks: item.desks?.slice(0, count * 2) });
              choose(0);
            }}
          >
            {Array.from({ length: 8 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1} · {(i + 1) * 2} desks
              </option>
            ))}
          </select>
        </label>
      )}
      {tops.length > 0 && (
        <div className="deskExtras">
          <label>
            Desk use
            <select
              value={role(item)}
              onChange={(e) => patch({ role: e.target.value })}
            >
              <option value="student">Student</option>
              <option value="advisor">Advisor</option>
              <option value="flex">Flex</option>
            </select>
          </label>
          <small>
            {item.seatGroup
              ? "Grouped · counts as one seat"
              : seatCount(item) +
                " assigned " +
                (seatCount(item) === 1 ? "seat" : "seats")}
          </small>
          {max > 0 && (
            <>
              <label>
                Chair · {seats.length} of {max}
                <select
                  value={chair}
                  onChange={(e) => pickChair(e.target.value)}
                >
                  {chairKinds.map((k) => (
                    <option key={k} value={k}>
                      {catalog[k][0]}
                    </option>
                  ))}
                </select>
              </label>
              <button
                disabled={seats.length >= max}
                onClick={() => patch({ seats: [...seats, chair] })}
              >
                Add seat
              </button>
              {seats.length > 0 && (
                <button onClick={() => patch({ seats: seats.slice(0, -1) })}>
                  Remove last seat
                </button>
              )}
            </>
          )}
          {dividable(kind) && (
            <label>
              <input
                type="checkbox"
                checked={!!item.partitions}
                onChange={(e) => patch({ partitions: e.target.checked })}
              />
              Seat dividers
            </label>
          )}

          {tops.length > 1 ? (
            <label>
              {roundTable(kind) ? "Student section" : "Desk surface"}
              <select value={slot} onChange={(e) => choose(+e.target.value)}>
                {tops.map((_, i) => (
                  <option key={i} value={i}>
                    {kind === "advisor"
                      ? ["Rear", "Front", "Return"][i]
                      : paired(kind)
                        ? "Pair " +
                          (1 + Math.floor(i / 2)) +
                          " · " +
                          (kind === "pair"
                            ? ["Left", "Right"]
                            : ["Back", "Front"])[i % 2]
                        : roundTable(kind)
                          ? ["Front", "Left", "Back", "Right"][i]
                          : "Desk " + (i + 1)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <b>Desk accessories</b>
          )}
          {Object.entries(extras)
            .filter(([k]) => k !== "divider" || paired(kind) || kind === "cube")
            .map(([k, label]) => (
              <label key={k}>
                <input
                  type="checkbox"
                  disabled={
                    !devices.includes(k) &&
                    (!fits(item, slot, [...devices, k]) || devices.length >= 5)
                  }
                  checked={devices.includes(k)}
                  onChange={(e) => {
                    const desks = tops.map((_, i) => item.desks?.[i] || []);
                    desks[slot] = e.target.checked
                      ? [...devices, k]
                      : devices.filter((v) => v !== k);
                    patch({ desks });
                  }}
                />
                {label}
              </label>
            ))}
          {devices.includes("mini") && (
            <label>
              <input
                type="checkbox"
                checked={devices.filter((k) => k === "mini").length === 2}
                disabled={
                  devices.filter((k) => k === "mini").length === 1 &&
                  (!fits(item, slot, [...devices, "mini"]) ||
                    devices.length >= 5)
                }
                onChange={(e) => {
                  const desks = item.desks.slice();
                  desks[slot] = e.target.checked
                    ? [...devices, "mini"]
                    : devices.filter(
                        (k, i) => k !== "mini" || i === devices.indexOf("mini"),
                      );
                  patch({ desks });
                }}
              />
              Second Mac mini
            </label>
          )}
          {displayKeys(item)
            .filter((k) => k.startsWith(slot + "-"))
            .map((id) => (
              <Screen key={id} id={id} item={item} patch={patch} />
            ))}
        </div>
      )}
      {range && (
        <label>
          Width · {+width.toFixed(2)} ft
          <input
            type="range"
            aria-label="Width in feet"
            min={Math.max(range[0], Math.ceil(used))}
            max={Math.max(range[1], Math.ceil(width))}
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
                onClick={() => {
                  const displays = {};
                  for (const [id, value] of Object.entries(
                    item.displays || {},
                  )) {
                    if (!id.startsWith("imac-")) displays[id] = value;
                    else {
                      const index = Number(id.slice(5));
                      if (index !== i)
                        displays["imac-" + (index > i ? index - 1 : index)] =
                          value;
                    }
                  }
                  patch({
                    gear: gear.filter((_, j) => j !== i),
                    offset: 0,
                    displays,
                  });
                }}
              />
            </div>
          ))}
          {gear.map(
            (k, i) =>
              k === "imac" && (
                <Screen item={item} key={i} id={"imac-" + i} patch={patch} />
              ),
          )}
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
            {equipmentKinds.map((k) => (
              <option
                key={k}
                value={k}
                disabled={
                  item.desks?.some((d) => d.length) ||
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
function ProjectSwitcher({ state: s }) {
  const { projects, project, busy, plan } = s;
  const [action, setAction] = useState("");
  const dialog = React.useRef(null);
  const titles = {
    create: "New project",
    copy: "Duplicate project",
    rename: "Rename project",
    delete: "Delete project",
  };
  function show(key) {
    setAction(key);
    dialog.current.showModal();
  }
  const versions = project?.versions || [];
  const publicCount = versions.filter((v) => v.published).length;
  return (
    <div className="spaceProjects">
      <div className="projectHead">
        <b>Space project</b>
        <Tool
          title="New project"
          icon="plus"
          onClick={() => show("create")}
          disabled={!!busy}
        />
        <Tool
          title="Duplicate project"
          icon="copy"
          disabled={!!busy || !project}
          onClick={() => show("copy")}
        />
        <Tool
          title="Rename project"
          icon="pen"
          disabled={!!busy || !project}
          onClick={() => show("rename")}
        />
        <Tool
          title="Delete project"
          icon="trash"
          disabled={!!busy || !project}
          onClick={() => show("delete")}
        />
      </div>
      <select
        aria-label="Space project"
        disabled={!!busy || !projects.length}
        value={plan.file || ""}
        onChange={(e) =>
          s.open(projects.find((p) => p.file === e.target.value).versions[0].id)
        }
      >
        {!project && <option value="">New design</option>}
        {projects.map((p) => (
          <option key={p.file} value={p.file}>
            {p.title}
            {projects.some((other) => other !== p && other.title === p.title)
              ? " · " + date(p.versions[0].created)
              : ""}
          </option>
        ))}
      </select>
      {!projects.length && !busy && (
        <button className="primary" onClick={() => show("create")}>
          Create project
        </button>
      )}
      <dialog
        ref={dialog}
        onClose={() => setAction("")}
        aria-label={titles[action]}
      >
        {action && (
          <form
            key={action}
            onSubmit={async (e) => {
              e.preventDefault();
              const title = e.currentTarget.elements.projectName?.value.trim();
              if (action !== "delete" && !title) return;
              const ok =
                action === "create" || action === "copy"
                  ? await s.create(title, action === "copy")
                  : await s.manage(action, title);
              if (ok) dialog.current.close();
            }}
          >
            <strong>{titles[action]}</strong>
            {action === "delete" ? (
              <p>
                Permanently delete <b>{project?.title}</b> and all{" "}
                {versions.length} saved versions?{" "}
                {publicCount > 0 &&
                  "This also removes " + publicCount + " public proposals. "}
                This cannot be undone.
              </p>
            ) : (
              <>
                <label>
                  Project name
                  <input
                    autoFocus
                    name="projectName"
                    required
                    pattern=".*\S.*"
                    maxLength={100}
                    defaultValue={
                      action === "copy"
                        ? project.title.slice(0, 93) + " (copy)"
                        : action === "rename"
                          ? project.title
                          : ""
                    }
                  />
                </label>
                <small>
                  {action === "copy"
                    ? "Start with a private copy of the current layout. Earlier versions stay in the original project."
                    : action === "rename"
                      ? "Saved version titles and public proposals keep their names."
                      : "Start with an empty layout of the same rooms."}
                </small>
              </>
            )}
            {s.error && <p role="alert">{s.error}</p>}
            <div className="toolRow">
              <button
                type="button"
                onClick={() => dialog.current.close()}
                disabled={!!busy}
              >
                Cancel
              </button>
              <button
                className={action === "delete" ? "danger" : "primary"}
                disabled={!!busy}
              >
                {action === "create" ? "Create project" : titles[action]}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}

function Costs({ counts, scope }) {
  const { lines, total } = additionalCosts(counts);
  return (
    <div className="planCosts">
      <div>
        <b>Additional costs</b>
        <b>{money(total)}</b>
      </div>
      <small>{scope} · Priced items only</small>
      {lines.map(({ kind, quantity, unit, subtotal }) => (
        <div key={kind}>
          <span>
            {assetName(kind)}
            <br />
            {quantity} × {money(unit)}
          </span>
          <b>{money(subtotal)}</b>
        </div>
      ))}
    </div>
  );
}
function Inventory({ objects: all, data, active, buildingItems }) {
  const rooms = data.rooms
    .filter((r) => !active || r[0] === active)
    .map((r) => ({ name: r[0], items: all.filter((o) => inRoom(o, r[3])) }));
  const objects = active ? rooms[0]?.items || [] : all;
  const used = inventory(buildingItems).counts;
  const { counts, total, stations } = React.useMemo(
    () => inventory(objects),
    [objects],
  );
  const [query, search] = useState("");
  return (
    <div className="inventory">
      <div className="inventoryTitle">
        <b>
          {active
            ? data.styles?.[active]?.name || "Room " + active
            : data.experimental
              ? "Current floor"
              : "Whole space"}
        </b>
        <span>
          {total} {total === 1 ? "asset" : "assets"}
        </span>
      </div>
      <table className="seatSummary">
        <caption>Seats by room</caption>
        <thead>
          <tr>
            <th>Room</th>
            <th>Student</th>
            <th>Advisor</th>
            <th>Flex</th>
          </tr>
        </thead>
        <tbody>
          {rooms.map(({ name, items }) => {
            const t = seatTotals(items);
            return (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{t.student}</td>
                <td>{t.advisor}</td>
                <td>{t.flex}</td>
              </tr>
            );
          })}
        </tbody>
        {!active && (
          <tfoot>
            <tr>
              <th scope="row">All</th>
              <td>{stations}</td>
              <td>{seatTotals(all).advisor}</td>
              <td>{seatTotals(all).flex}</td>
            </tr>
          </tfoot>
        )}
      </table>
      <Costs
        counts={counts}
        scope={
          active
            ? data.styles?.[active]?.name || "Room " + active
            : data.experimental
              ? "Current floor"
              : "Whole space"
        }
      />
      {data.experimental ? (
        <small>Stock totals cover all floors.</small>
      ) : (
        active && <small>Stock totals cover all rooms.</small>
      )}
      <input
        type="search"
        aria-label="Filter inventory"
        placeholder="Filter inventory"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {Object.entries({
        ...categories,
        ...(data.experimental ? schoolGroups : {}),
        ...(counts.printer ? { "Legacy assets": ["printer"] } : {}),
        "Desk accessories": Object.keys(extras),
      }).map(([name, keys]) => {
        const rows = keys.filter(
          (k) =>
            counts[k] &&
            [name, extras[k], assetNameSafe(k), catalog[k]?.[0]]
              .join(" ")
              .toLowerCase()
              .includes(query.toLowerCase().trim()),
        );
        if (!rows.length) return null;
        return (
          <div key={name}>
            <b>{name}</b>
            {rows.map((k) => (
              <div key={k} className="stockRow">
                {catalog[k] ? <AssetIcon kind={k} /> : <Fa name="paperclip" />}
                <span>
                  {assetNameSafe(k)}
                  {stock[k] ? (
                    <Stock kind={k} used={used[k]} />
                  ) : (
                    <small>
                      {prices[k] ? money(prices[k]) + " each" : "Purchased"}
                    </small>
                  )}
                </span>
                <b>{counts[k]}</b>
              </div>
            ))}
          </div>
        );
      })}
      {!total && <small>Add assets to see counts here.</small>}
      {total > 0 && (
        <small>
          Each connected pair counts as one unit. Chairs and drawers built into
          workstations are included with their desks.
        </small>
      )}
    </div>
  );
}
function assetNameSafe(k) {
  return extras[k] || assetName(k);
}

function Versions({ state: s, hide }) {
  const { plan, busy, dirty } = s;
  const list = s.project?.versions || [];
  async function load(id) {
    if (await s.open(id)) hide();
  }
  return (
    <div className="saves">
      {!s.building && (
        <>
          <b>Version access</b>
          <button
            disabled={!!busy || !plan.id || dirty}
            onClick={() => s.visibility({ shared: !plan.shared })}
          >
            {plan.shared ? "Stop sharing with members" : "Share with members"}
          </button>
          <small>
            Members can keep editable copies of shared versions, including
            screen images, even after sharing stops.
          </small>
          {!s.canPublish && !plan.published ? (
            <button
              className="primary"
              disabled={!!busy || !plan.id || dirty}
              onClick={() => s.visibility({ pending: !plan.pending })}
            >
              {plan.pending ? "Cancel review request" : "Request public review"}
            </button>
          ) : (
            <button
              className="primary"
              disabled={!!busy || !plan.id || dirty}
              onClick={s.publish}
            >
              {plan.published ? "Unpublish" : "Publish version"}
            </button>
          )}
          <small>
            {dirty || !plan.id
              ? "Save to share this version."
              : plan.published
                ? "Publicly visible"
                : plan.pending
                  ? "Awaiting coordinator approval"
                  : plan.shared
                    ? "Visible to signed-in members"
                    : "Private"}
          </small>
          <a href="/designs" target="_blank" rel="noreferrer">
            Public proposals ↗
          </a>
        </>
      )}
      <b>Project versions ({list.length})</b>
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
            {v.published
              ? " · Public"
              : v.pending
                ? " · Pending"
                : v.shared
                  ? " · Members"
                  : ""}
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
  useEffect(() => {
    if (data.experimental) return;
    let start = performance.now(),
      last = start,
      visible = !document.hidden;
    function flush() {
      const now = performance.now(),
        seconds = (Math.min(now, last + 60000) - start) / 1000;
      if (visible && seconds > 0)
        plannerEvent("editing", Math.min(60, seconds));
      start = now;
    }
    function activity() {
      const now = performance.now();
      if (now - last > 60000) {
        flush();
        start = now;
      }
      last = now;
    }
    function visibility() {
      flush();
      visible = !document.hidden;
      if (visible) activity();
    }
    const timer = setInterval(flush, 30000);
    const listeners = {
      pointerdown: activity,
      keydown: activity,
      wheel: activity,
      visibilitychange: visibility,
      pagehide: flush,
    };
    for (const [event, handler] of Object.entries(listeners))
      window.addEventListener(event, handler);
    return () => {
      clearInterval(timer);
      flush();
      for (const [event, handler] of Object.entries(listeners))
        window.removeEventListener(event, handler);
    };
  }, []);
  const [tracking, track] = useState(false);
  const [rendering, render] = useState(false);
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
  const buildingItems = React.useMemo(
    () =>
      state.building
        ? state.building.levels.flatMap((_, i) =>
            i === state.floor ? objects : plan.levels?.[i]?.objects || [],
          )
        : objects,
    [objects, state.building, plan.levels, state.floor],
  );
  const room = data.rooms.find((r) => r[0] === active) || data.rooms[0];
  const walls = data.segments.filter(
    (s) => s.room === room[0] && s.type === "wall",
  );
  const key = walls.some((w) => w.key === edge) ? edge : room[0];
  const o = objects[selected];
  const { selection, multi, setMulti, setSelection } = state;
  const grouped = selection.length > 1;
  const canDuplicate = objects.length + selection.length <= 300;
  const selectAll = () => setSelection(objects.map((_, i) => i));

  function add(kind) {
    const equipment = machine(kind) ? kind : null;
    if (equipment && surface[o?.kind]) {
      const gear = [...(o.gear || []), equipment];
      if (
        o.desks?.some((d) => d.length) ||
        !validOptions({ ...o, gear, offset: 0 })
      )
        return alert("This surface is full. Extend it or choose a larger one.");
      update(selected, { gear, offset: 0 });
      setPanel("");
      return;
    }
    if (equipment)
      kind =
        equipment === "imac" || equipment === "rodecaster"
          ? "desk"
          : equipment === "toolTop"
            ? "warehouse"
            : "bench";
    const [x, z] = room[2];
    let item = { kind, x, z, angle: 0, color: catalog[kind][3] };
    if (kind === "wall") item.diagonal = 63;
    if (equipment) item.gear = [equipment];
    if (["wall", "counter", "peg", "pair"].includes(kind)) {
      const min = spans[kind]?.[0] ?? dimensions(item)[1];
      const s =
        walls.find((w) => w.key === key && w.l >= min) ||
        [...walls].sort((a, b) => b.l - a.l).find((w) => w.l >= min);
      if (!s)
        return alert(
          "Select a room with at least " + min + " ft of solid wall.",
        );
      if (spans[kind] && s.l < catalog[kind][1]) item.width = Math.floor(s.l);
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
    }
    setPanel("");
    insert([item], 0, 0, room);
  }
  function applyOptions(patch, group) {
    const next = { ...o, ...patch };
    if (next.displays) {
      const keys = displayKeys(next);
      next.displays = patch.displays = Object.fromEntries(
        Object.entries(next.displays).filter(([k]) => keys.includes(k)),
      );
    }
    if (
      !validOptions(next) ||
      (patch.width && next.desks?.some((d, i) => !fits(next, i, d)))
    )
      return state.block("Remove a seat or accessory to make space first.");
    if (patch.role && o.seatGroup)
      return change({
        objects: objects.map((p) =>
          p.seatGroup === o.seatGroup ? { ...p, role: patch.role } : p,
        ),
      });

    if (mounted(o.kind) && (patch.width || patch.diagonal)) {
      const s = mountPoint(o, o, data)?.segment;
      if (s && dimensions({ ...o, ...patch })[1] > s.l + 1e-6)
        return alert("Choose a longer wall first.");
    }
    update(selected, patch, group ? group + selected : undefined);
  }
  function remove() {
    change({ objects: objects.filter((_, i) => !selection.includes(i)) });
    pick(-1);
  }
  function rotate(dir = 1) {
    if (grouped || mounted(o.kind)) return;
    update(selected, { angle: (o.angle + dir * 90) % 360 });
  }
  const [clipboard, store] = useState([]);
  const selectedItems = selection.map((i) => objects[i]).filter(Boolean);
  function copy() {
    if (selectedItems.length) store(selectedItems);
  }
  function insert(items, dx = 0, dz = 0, target) {
    if (!items.length || objects.length + items.length > 300) return;
    const ids = new Map();
    const source = items.map((p) => {
      if (!p.seatGroup) return p;
      if (!ids.has(p.seatGroup)) ids.set(p.seatGroup, crypto.randomUUID());
      return { ...p, seatGroup: ids.get(p.seatGroup) };
    });
    const indices = source.map((_, i) => i);
    const step = Math.max(1, state.grid || 1);
    function attempt(x, z) {
      const copies = translateSelection(source, indices, x, z, data);
      if (target && copies.some((p) => !inRoom(p, target[3]))) return false;
      if (
        state.prevent &&
        (copies.some(
          (copy) =>
            overCutout(copy, data.cutouts) ||
            objects.some((p) => overlap(copy, p)),
        ) ||
          conflict(copies))
      )
        return false;
      if (!change({ objects: [...objects, ...copies] })) return false;
      setSelection(indices.map((i) => objects.length + i));
      setMulti(false);
      return true;
    }
    if (attempt(dx, dz)) return;
    if (!state.prevent || !conflict(source)) {
      for (let r = 1; r <= 12; r++)
        for (let t = -r; t < r; t++)
          for (const [x, z] of [
            [t, -r],
            [r, t],
            [-t, r],
            [-r, -t],
          ])
            if (attempt(dx + x * step, dz + z * step)) return;
    }
    state.block(
      "No clear placement nearby. Move furniture or turn off Prevent overlaps.",
    );
  }
  function paste() {
    if (!clipboard.length) return;
    const step = state.grid || 1;
    if (!active) return insert(clipboard, step, step);
    const delta = (key, i) =>
      room[2][i] -
      clipboard.reduce((sum, p) => sum + p[key], 0) / clipboard.length;
    insert(clipboard, delta("x", 0), delta("z", 1), room);
  }
  function duplicate() {
    const step = state.grid || 1;
    insert(selectedItems, step, step, active && room);
  }
  function alignDesks() {
    const row = wallRow(selectedItems, data, active);
    if (!row)
      return state.block(
        "No continuous wall is long enough for these desks in this room.",
      );
    const next = objects.slice();
    selection.forEach((id, i) => (next[id] = row[i]));
    change({ objects: next });
  }
  function groupSeats(join) {
    const seatGroup = join ? crypto.randomUUID() : undefined;
    change({
      objects: objects.map((p, i) =>
        selection.includes(i)
          ? { ...p, seatGroup, role: join ? role(o) : role(p) }
          : p,
      ),
    });
  }
  const warning =
    state.blocked ||
    (state.collision &&
      "Overlap · " +
        state.collision
          .map((i) => assetName(objects[i].kind) + " #" + (i + 1))
          .join(" and "));
  const arrows = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  useEffect(() => {
    function press(e) {
      if (
        e.isComposing ||
        busy === "Loading" ||
        document.querySelector(".plannerApp dialog[open]")
      )
        return;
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
      else if (cmd && k === "a") selectAll();
      else if (cmd && k === "c" && o) copy();
      else if (cmd && k === "v" && clipboard.length) {
        if (!e.repeat) paste();
      } else if (!o) return;
      else if (cmd && k === "d") {
        if (!e.repeat) duplicate();
      } else if (cmd || e.altKey) return;
      else if (k === "r") rotate(e.shiftKey ? -1 : 1);
      else if (["delete", "backspace"].includes(k)) remove();
      else if (arrows[e.key]) {
        const [x, z] = arrows[e.key],
          step = state.grid || 0.25;
        if (grouped)
          state.shift(x * step, z * step, "nudge" + selection.join("-"));
        else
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
            title="Version title"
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
        <button
          className="savePlan"
          aria-label="Render"
          title="Render image"
          disabled={busy === "Loading"}
          onClick={() => render(true)}
        >
          <Fa name="camera" />
          <span>Render</span>
        </button>
        {rendering && (
          <Render
            canPublish={state.canPublish}
            data={data}
            plan={plan}
            active={active}
            close={() => render(false)}
          />
        )}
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
            "Toggle asset|Shift + click",
            "Select all|⌘ / Ctrl A",
            "Copy / paste|⌘ / Ctrl C / V",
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
        <ProjectSwitcher state={state} />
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
              : "Adding to " +
                (data.styles?.[room[0]]?.name || "Room " + room[0])}
          </small>
          <Assets
            experimental={data.experimental}
            objects={buildingItems}
            add={add}
            disabled={busy === "Loading" || objects.length >= 300}
          />
        </div>
        {tab === "Versions" && <Versions state={state} hide={hide} />}
      </div>
      <div className="planStage" inert={busy === "Loading"}>
        {children}
        <div className="selectionBar">
          <button
            aria-pressed={multi}
            onClick={() => setMulti(!multi)}
            title="Toggle assets by tapping or use Shift + click"
          >
            <Fa name="object-group" />
            Multi-select
          </button>
          {o && <button onClick={copy}>Copy</button>}
          {clipboard.length > 0 && (
            <button
              disabled={objects.length + clipboard.length > 300}
              onClick={paste}
            >
              Paste ({clipboard.length})
            </button>
          )}
          {(multi || grouped) && (
            <>
              <span>{selection.length} selected</span>
              <Tool
                title="Select all assets"
                icon="check-double"
                onClick={selectAll}
              />
              <Tool
                title="Duplicate selection"
                icon="copy"
                disabled={!o || !canDuplicate}
                onClick={duplicate}
              />
              <Tool
                title="Clear selection"
                icon="xmark"
                onClick={() => pick(-1)}
              />
            </>
          )}
        </div>
        {(error || warning || notice) && (
          <div className="planNotice" role="alert">
            {error || warning || notice}
          </div>
        )}
      </div>
      <div className="inspector">
        <div className="planTabs">
          <button aria-pressed={!tracking} onClick={() => track(false)}>
            Properties
          </button>
          <button aria-pressed={tracking} onClick={() => track(true)}>
            Asset tracker
          </button>
        </div>
        {tracking ? (
          <Inventory
            buildingItems={buildingItems}
            objects={objects}
            active={active}
            data={data}
          />
        ) : (
          <>
            <select
              aria-label="Selection"
              value={o ? selected : -1}
              onChange={(e) => pick(+e.target.value)}
            >
              <option value={-1}>
                {data.styles?.[room[0]]?.name || "Room " + room[0]}
              </option>
              {objects.map((item, i) => (
                <option key={i} value={i}>
                  {i + 1} · {assetName(item.kind)}
                </option>
              ))}
            </select>
            <fieldset disabled={busy === "Loading"} key={selected}>
              {grouped &&
                selectedItems.every((p) => desktops(p).length > 0) && (
                  <button onClick={() => groupSeats(true)}>
                    Count as one {role(o)} seat
                  </button>
                )}
              {selectedItems.some((p) => p.seatGroup) && (
                <button onClick={() => groupSeats(false)}>Ungroup seats</button>
              )}
              {grouped ? (
                <>
                  <strong>{selection.length} assets selected</strong>
                  {canLineUp(selectedItems) && (
                    <button onClick={alignDesks}>
                      Line up along nearest wall
                    </button>
                  )}
                  <button
                    className="primary"
                    disabled={!canDuplicate}
                    onClick={duplicate}
                  >
                    <Fa name="copy" />
                    Duplicate {selection.length} assets
                  </button>
                  {!canDuplicate && (
                    <small>Copying this group would exceed 300 items.</small>
                  )}
                  <button onClick={remove}>Remove selected</button>
                  <small>
                    Drag a selected item or use the arrow keys to move the
                    group. Wall fixtures stay attached.
                  </small>
                  <div className="groupList">
                    {selection.map((i) => (
                      <button
                        title="Deselect"
                        key={i}
                        onClick={() => state.toggleItem(i)}
                      >
                        {i + 1} · {assetName(objects[i].kind)}{" "}
                        <Fa name="xmark" />
                      </button>
                    ))}
                  </div>
                </>
              ) : o ? (
                <>
                  <strong>{assetName(o.kind)}</strong>
                  <Stock
                    kind={o.kind}
                    used={inventory(buildingItems).counts[o.kind]}
                  />
                  <small>{size(o.kind, dimensions(o)[1], o)}</small>
                  <Options
                    item={o}
                    data={data}
                    patch={(patch, group) => applyOptions(patch, group)}
                  />
                  <div className="coords">
                    {["x", "z", "angle"].map((k) => (
                      <label key={k}>
                        {k === "angle" ? "Angle °" : k.toUpperCase() + " (ft)"}
                        <input
                          disabled={k === "angle" && mounted(o.kind)}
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
                    <button disabled={mounted(o.kind)} onClick={() => rotate()}>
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
                  <strong>
                    {data.styles?.[room[0]]?.name || "Room " + room[0]}
                  </strong>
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
            <Costs
              counts={inventory(buildingItems).counts}
              scope={state.building ? "Whole building" : "Whole space"}
            />
            <b>Placement</b>
            <label className="prevent">
              <input
                type="checkbox"
                checked={state.prevent}
                onChange={(e) => state.setPrevent(e.target.checked)}
              />
              Prevent overlaps
            </label>
            {!state.prevent && <small>Warn only · Overlaps are allowed.</small>}
            <SnapTools state={state} data={data} />
          </>
        )}
      </div>
      <div className="roomStrip" data-lab={data.experimental}>
        {state.building && (
          <select
            aria-label="Active floor"
            disabled={!!busy}
            value={state.floor}
            onChange={(e) => {
              wall("");
              state.go(+e.target.value);
            }}
          >
            {state.building.levels.map((_, i) => (
              <option key={i} value={i}>
                Floor {i + 1}
              </option>
            ))}
          </select>
        )}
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
            {data.styles?.[id]?.name ||
              (id ? (
                <>
                  <span>Room </span>
                  {id}
                </>
              ) : state.building ? (
                "Whole floor"
              ) : (
                "Whole space"
              ))}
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
