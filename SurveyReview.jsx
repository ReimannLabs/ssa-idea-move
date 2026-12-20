import React, { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  ChartColumn,
  Download,
  Table2,
  Monitor,
  Maximize,
} from "./Icons.jsx";
import { summarize } from "./results.js";

export function groupId(record) {
  return (
    record.formId ||
    record.batch ||
    JSON.stringify([record.title, record.questions])
  );
}
function exportCsv(title, fields, rows) {
  function escape(value) {
    let text = String(value ?? "");
    if (/^\s*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }
  const lines = [
    ["Response", ...fields.map((c) => c.label)],
    ...rows.map((row, i) => [i + 1, ...fields.map((c) => row.get(c.key))]),
  ];
  const blob = new Blob(
    ["\uFEFF" + lines.map((line) => line.map(escape).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download =
    title.replace(/[^a-z0-9]+/gi, "-").slice(0, 80) + "-responses.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function Bars({ chart }) {
  const max = Math.max(1, chart.total);
  return (
    <div className={chart.bars.length > 6 ? "bars many" : "bars"}>
      {chart.bars.map(({ name, count }) => (
        <div className="barLine" key={name}>
          <div className="row spread">
            <span>{name}</span>
            <strong>
              {count} <em>{Math.round((1000 * count) / max) / 10}%</em>
            </strong>
          </div>
          <progress aria-label={name} value={count} max={max} />
        </div>
      ))}
    </div>
  );
}
export function Review({ items, initial, close, refresh, busy, remove }) {
  const groups = new Map();
  for (const f of items.filter((i) => i.kind === "form"))
    groups.set(f.id, { ...f, records: [] });
  for (const r of items.filter((i) => i.kind === "response")) {
    const id = groupId(r);
    if (!groups.has(id))
      groups.set(id, { title: r.title, questions: r.questions, records: [] });
    groups.get(id).records.push(r);
  }
  const [group, choose] = useState(initial);
  const [table, toggle] = useState(false);
  const form = groups.get(group);
  if (!form) return <button onClick={close}>Back to list</button>;
  const { fields, charts, rows } = summarize(form.questions, form.records);
  const showTable = table || !charts.length;
  return (
    <div className="review">
      <button className="outline" onClick={close}>
        <ArrowLeft />
        Back to list
      </button>
      <h2>Review responses</h2>
      <label>
        Survey or import
        <select
          value={group}
          onChange={(e) => {
            choose(e.target.value);
            toggle(false);
          }}
        >
          {[...groups].map(([id, g]) => (
            <option key={id} value={id}>
              {g.title} ({g.records.length})
            </option>
          ))}
        </select>
      </label>
      <div className="row spread">
        <strong>
          {rows.length} {rows.length === 1 ? "response" : "responses"}
        </strong>
        <div className="row">
          <button disabled={busy} className="outline" onClick={refresh}>
            Refresh
          </button>
          <button
            disabled={!rows.length}
            onClick={() => exportCsv(form.title, fields, rows)}
          >
            <Download />
            Export CSV
          </button>
          {form.published && <LiveLink id={group} />}
        </div>
      </div>
      <div className="row switcher">
        {charts.length > 0 && (
          <button
            aria-pressed={!showTable}
            className="outline"
            onClick={() => toggle(false)}
          >
            <ChartColumn />
            Charts
          </button>
        )}
        <button
          aria-pressed={showTable}
          className="outline"
          onClick={() => toggle(true)}
        >
          <Table2 />
          Response table
        </button>
      </div>
      {showTable ? (
        <div className="scrollTable" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>#</th>
                {fields.map((f) => (
                  <th key={f.key}>{f.label}</th>
                ))}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  <th>{i + 1}</th>
                  {fields.map((f) => (
                    <td key={f.key}>{row.get(f.key) || "—"}</td>
                  ))}
                  <td>
                    <button
                      className="outline"
                      disabled={busy}
                      onClick={() => remove(form.records[i].id)}
                    >
                      Delete response
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p>No responses yet.</p>}
        </div>
      ) : (
        charts.map((chart) => (
          <article key={chart.key}>
            <h3>{chart.label}</h3>
            <p>
              {chart.total} of {rows.length} responses match a current choice.
            </p>
            <Bars chart={chart} />
          </article>
        ))
      )}
      <p>
        CSV files include every answer, including written comments. Remove
        personal details before sharing with an approved AI service.
      </p>
    </div>
  );
}
export function LiveLink({ id }) {
  return (
    <a
      className="btn outline"
      href={"/admin?live=" + encodeURIComponent(id)}
      target="_blank"
      rel="noopener"
    >
      <Monitor />
      Live view
    </a>
  );
}
export function Live({ id }) {
  const [data, set] = useState(null),
    [selected, choose] = useState(null),
    [error, warn] = useState(""),
    [full, track] = useState(false);
  const url = new URL("/survey/" + encodeURIComponent(id), location.origin)
    .href;
  useEffect(() => {
    let disposed = false,
      timer;
    async function load() {
      try {
        const r = await fetch("/api/admin/live/" + encodeURIComponent(id), {
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
        if (!r.ok)
          throw Error(
            r.status === 401
              ? "Session expired. Sign in again on your device."
              : r.status === 404
                ? "This survey is closed."
                : "Connection lost. Retrying…",
          );
        const next = await r.json();
        if (!disposed) {
          set(next);
          warn("");
        }
      } catch (e) {
        if (!disposed) {
          set(null);
          warn(
            e instanceof TypeError || e.name === "TimeoutError"
              ? "Connection lost. Retrying…"
              : e.message,
          );
        }
      }
      if (!disposed) timer = setTimeout(load, 2000);
    }
    load();
    const sync = () => track(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      disposed = true;
      clearTimeout(timer);
      document.removeEventListener("fullscreenchange", sync);
    };
  }, [id]);
  const chart = data?.charts.find(
    (c) => c.key === (selected ?? data.charts[0]?.key),
  );
  return (
    <main className="live">
      <div className="row spread">
        <strong>
          <img className="liveLogo" src="/idea.webp" alt="DCE Idea School" />
        </strong>
        <div className="row">
          {data && data.charts.length > 0 && (
            <select
              aria-label="Question to display"
              value={chart?.key || ""}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">QR code only</option>
              {data.charts.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
          {document.fullscreenEnabled && (
            <button
              className="outline"
              onClick={() =>
                full
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
              }
            >
              <Maximize />
              {full ? "Exit fullscreen" : "Fullscreen"}
            </button>
          )}
        </div>
      </div>
      {data ? (
        <div className="stage">
          <section>
            <small>Live survey</small>
            <h1>{data.title}</h1>
            {chart ? (
              <>
                <h2>{chart.label}</h2>
                <Bars chart={chart} />
                <p aria-live="polite">
                  {chart.total} {chart.total === 1 ? "answer" : "answers"} ·
                  Updates every 2 seconds
                </p>
              </>
            ) : (
              <p>Scan the code with your phone to answer the survey.</p>
            )}
          </section>
          <div className="qr">
            <QRCodeSVG
              value={url + "?src=qr"}
              level="M"
              size={400}
              marginSize={4}
              title="Scan to open the student survey"
            />
            <h2>Scan to participate</h2>
            <a href={url} target="_blank" rel="noopener">
              {location.host}
            </a>
          </div>
        </div>
      ) : (
        <h2 role="status">{error || "Loading survey…"}</h2>
      )}
    </main>
  );
}
