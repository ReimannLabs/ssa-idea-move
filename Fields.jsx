import { Picture } from "./Studio.jsx";
import { AssetIcon, assetName, categories } from "./Assets.jsx";

import React from "react";
import { choices } from "./questions.js";
import { ArrowUp, ArrowDown } from "./Icons.jsx";
const clean = (text) =>
  text
    ?.split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .join("\n");
export function schema(q) {
  const { label, section, type, required, icon } = q;
  const item = {
    label,
    description: q.description,
    section,
    type,
    required,
    icon,
    image: q.image,
    asset: q.asset,
    heading: q.heading,
  };
  if (["choice", "multi", "rank", "grid"].includes(type))
    item.options = clean(q.options);
  if (["choice", "multi"].includes(type) && q.choiceMedia)
    item.choiceMedia = q.choiceMedia.filter((m) =>
      item.options?.split("\n").includes(m.label),
    );
  if (type === "grid") item.topics = clean(q.topics);
  if (type === "multi")
    Object.assign(item, { min: q.min ?? 1, max: q.max ?? 2 });
  if (type === "scale")
    Object.assign(item, { low: q.low ?? 1, high: q.high ?? 10 });
  return item;
}
export function Settings({ q, change }) {
  function number(name, label, fallback, min, max) {
    return (
      <label>
        {label}
        <input
          type="number"
          required
          min={min}
          max={max}
          value={q[name] ?? fallback}
          onChange={(e) =>
            change({
              [name]: e.target.value === "" ? "" : Number(e.target.value),
            })
          }
        />
      </label>
    );
  }
  return (
    <>
      {q.type === "scale" && (
        <div className="pair">
          {number("low", "Scale starts at", 1, 0, 9)}
          {number("high", "Scale ends at", 10, 1, 10)}
        </div>
      )}
      {q.type === "grid" && (
        <label>
          Topics (2 to 20 rows, one per line)
          <textarea
            required
            maxLength={2000}
            value={q.topics || ""}
            onChange={(e) => change({ topics: e.target.value })}
          />
        </label>
      )}
      {["choice", "multi"].includes(q.type) && (
        <OptionRows q={q} change={change} />
      )}
      {["rank", "grid"].includes(q.type) && (
        <label>
          {q.type === "rank"
            ? "Items to rank"
            : q.type === "grid"
              ? "Column choices"
              : "Choices"}{" "}
          (at least two, one per line)
          <textarea
            required
            maxLength={2000}
            value={q.options || ""}
            onChange={(e) => change(editOptions(q, e.target.value))}
          />
        </label>
      )}
      {q.type === "multi" && (
        <div className="pair">
          {number("min", "Minimum selections", 1, 1)}
          {number("max", "Maximum selections", 2, 1)}
        </div>
      )}
    </>
  );
}
export function Answer({ q, value, change }) {
  const options = choices(q);
  const list = value || [];
  if (q.type === "scale")
    return (
      <div className="rating">
        {options.map((x) => (
          <button
            type="button"
            aria-pressed={x === value}
            key={x}
            className={value === x ? "" : "outline"}
            onClick={() => change(x === value ? "" : x)}
          >
            {x}
          </button>
        ))}
      </div>
    );
  if (q.type === "multi")
    return (
      <>
        <p>
          Choose {q.min === q.max ? q.min : q.min + " to " + q.max}. Selected{" "}
          {list.length}.
        </p>
        {options.map((x) => (
          <ChoiceRow key={x} q={q} label={x} selected={list.includes(x)}>
            <input
              type="checkbox"
              checked={list.includes(x)}
              disabled={!list.includes(x) && list.length >= q.max}
              onChange={(e) => {
                const next = e.target.checked
                  ? [...list, x]
                  : list.filter((y) => y !== x);
                change(next.length ? next : "");
              }}
            />
          </ChoiceRow>
        ))}
      </>
    );
  if (q.type === "grid")
    return (
      <div className="scrollTable">
        <table className="matrix">
          <thead>
            <tr>
              <th>Topic</th>
              {options.map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {q.topics.split("\n").map((topic, i) => (
              <tr key={topic}>
                <th>{topic}</th>
                {options.map((x) => (
                  <td key={x}>
                    <input
                      type="radio"
                      aria-label={topic + " / " + x}
                      name={"row" + i}
                      checked={list[i] === x}
                      onChange={() => {
                        const next = Array(q.topics.split("\n").length).fill(
                          "",
                        );
                        Object.assign(next, list);
                        next[i] = x;
                        change(next);
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  const order = value || options;
  function move(i, j) {
    const next = order.slice();
    next.splice(j, 0, ...next.splice(i, 1));
    change(next);
  }
  return (
    <>
      <p>Put your first choice at the top. Drag items or use the arrows.</p>
      {order.map((x, i) => (
        <div
          className="rankRow"
          key={x}
          draggable
          onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const j = Number(e.dataTransfer.getData("text/plain"));
            if (Number.isInteger(j) && j >= 0 && j < order.length) move(j, i);
          }}
        >
          <strong>{i + 1}</strong>
          <span>{x}</span>
          <button
            type="button"
            className="outline"
            disabled={i === 0}
            aria-label={"Move " + x + " up"}
            onClick={() => move(i, i - 1)}
          >
            <ArrowUp />
          </button>
          <button
            type="button"
            className="outline"
            disabled={i === order.length - 1}
            aria-label={"Move " + x + " down"}
            onClick={() => move(i, i + 1)}
          >
            <ArrowDown />
          </button>
        </div>
      ))}
      {!value && (
        <button
          className="outline"
          type="button"
          onClick={() => change(options)}
        >
          Keep this order
        </button>
      )}
    </>
  );
}

function editOptions(q, options) {
  const before = q.options?.split("\n").map((x) => x.trim()) || [],
    after = options.split("\n").map((x) => x.trim());
  return {
    options,
    choiceMedia: q.choiceMedia?.flatMap((m) => {
      if (after.includes(m.label)) return [m];
      const label = after[before.indexOf(m.label)];
      return before.length === after.length && label && !before.includes(label)
        ? [{ ...m, label }]
        : [];
    }),
  };
}

export function VisualPicker({ value, title, onChange }) {
  return (
    <div className="visualPicker">
      <Picture
        square
        title={title}
        value={value.image}
        onChange={(image) => onChange({ image, asset: undefined })}
      />
      <label>
        Floorplan asset
        <select
          aria-label={title + " asset"}
          value={value.asset || ""}
          onChange={(e) =>
            onChange({ asset: e.target.value || undefined, image: "" })
          }
        >
          <option value="">No model</option>
          {Object.entries(categories).map(([group, items]) => (
            <optgroup key={group} label={group}>
              {items.map((k) => (
                <option key={k} value={k}>
                  {assetName(k)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {value.asset && <SurveyVisual value={value} />}
    </div>
  );
}
function OptionRows({ q, change }) {
  const options = (q.options ?? "\n").split("\n");
  while (options.length < 2) options.push("");
  const update = (next) =>
    change(editOptions({ ...q, options: options.join("\n") }, next.join("\n")));
  return (
    <div className="optionRows">
      {options.map((label, i) => {
        const media = q.choiceMedia?.find((m) => m.label === label.trim());
        return (
          <div className="row" key={i}>
            <input
              type={q.type === "multi" ? "checkbox" : "radio"}
              disabled
              aria-hidden="true"
            />
            {media && <SurveyVisual value={media} selected={false} />}
            <input
              type="text"
              aria-label={"Option " + (i + 1)}
              placeholder={"Option " + (i + 1)}
              required
              maxLength={300}
              value={label}
              onChange={(e) =>
                update(options.map((v, j) => (i === j ? e.target.value : v)))
              }
            />
            {options.length > 2 && (
              <button
                type="button"
                className="outline"
                aria-label={"Remove option " + (i + 1)}
                onClick={() => update(options.filter((_, j) => i !== j))}
              >
                ×
              </button>
            )}
          </div>
        );
      })}
      <button
        type="button"
        className="outline"
        onClick={() => update([...options, ""])}
      >
        + Add option
      </button>
      <details>
        <summary>Edit choices in bulk</summary>
        <label>
          Choices (one per line)
          <textarea
            maxLength={2000}
            value={q.options || ""}
            onChange={(e) => change(editOptions(q, e.target.value))}
          />
        </label>
      </details>
    </div>
  );
}
export function ChoiceEditor({ q, change }) {
  const labels = [...new Set(clean(q.options)?.split("\n").filter(Boolean))];
  if (!["choice", "multi"].includes(q.type) || !labels.length) return null;
  return (
    <details>
      <summary>Choice images</summary>
      {labels.map((label) => (
        <details key={label}>
          <summary>{label}</summary>
          <VisualPicker
            title={label + " image"}
            value={q.choiceMedia?.find((m) => m.label === label) || {}}
            onChange={(patch) =>
              change((current) => {
                const next = (current.choiceMedia || []).filter(
                  (m) => m.label !== label,
                );
                if (patch.asset || patch.image) next.push({ label, ...patch });
                return { choiceMedia: next };
              })
            }
          />
        </details>
      ))}
    </details>
  );
}
export function ChoiceRow({ q, label, selected, children }) {
  const [hover, setHover] = React.useState(false);
  const value = q.choiceMedia?.find((m) => m.label === label);
  return (
    <label
      className="option"
      onPointerEnter={(e) => setHover(e.pointerType === "mouse")}
      onPointerLeave={() => setHover(false)}
    >
      {children}
      {value && <SurveyVisual value={value} selected={selected || hover} />}
      {label}
    </label>
  );
}
export const MediaPath = React.createContext("/api/media/");
export function SurveyVisual({ value, selected }) {
  const path = React.useContext(MediaPath);
  const [hover, setHover] = React.useState(false),
    [playing, play] = React.useState(false);
  const choice = selected !== undefined;
  if (value.image)
    return (
      <img
        className={choice ? "answerPhoto" : "squarePrompt"}
        alt=""
        src={path + value.image}
      />
    );
  if (!value.asset) return null;
  const model = (
    <AssetIcon kind={value.asset} spin={hover || selected || playing} />
  );
  if (choice) return <span className="answerModel">{model}</span>;
  return (
    <button
      type="button"
      className="promptModel outline"
      aria-label={"Rotate " + assetName(value.asset)}
      aria-pressed={playing}
      onPointerEnter={(e) => setHover(e.pointerType === "mouse")}
      onPointerLeave={() => setHover(false)}
      onClick={() => play(!playing)}
    >
      {model}
    </button>
  );
}
