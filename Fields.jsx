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
    section,
    type,
    required,
    icon,
    image: q.image,
    heading: q.heading,
  };
  if (["choice", "multi", "rank", "grid"].includes(type))
    item.options = clean(q.options);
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
      {["choice", "multi", "rank", "grid"].includes(q.type) && (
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
            onChange={(e) => change({ options: e.target.value })}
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
          <label className="option" key={x}>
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
            {x}
          </label>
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
