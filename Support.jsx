import React, { useState, useEffect } from "react";
import { Fa } from "./Icons.jsx";
import "./support.css";

function incident(category, event = {}) {
  const page = location.pathname.split("/")[1] || "home";
  const bundle = event.filename?.split("/").pop();
  fetch("/api/incidents", {
    method: "POST",
    headers: { "X-Move": "1", "Content-Type": "application/json" },
    body: JSON.stringify({
      category,
      page: [
        "home",
        "survey",
        "surveys",
        "admin",
        "updates",
        "projects",
        "space",
        "page",
      ].includes(page)
        ? page
        : "other",
      bundle,
      line: event.lineno,
      column: event.colno,
    }),
    keepalive: true,
  }).catch(() => {});
}
window.addEventListener(
  "error",
  (e) => {
    if (e.target !== window) {
      if (["IMG", "SCRIPT", "LINK"].includes(e.target?.tagName))
        incident("Resource failure");
      return;
    }
    const name = e.error?.name;
    incident(
      ["TypeError", "ReferenceError", "RangeError", "SyntaxError"].includes(
        name,
      )
        ? name
        : "Error",
      e,
    );
  },
  true,
);
window.addEventListener("unhandledrejection", () =>
  incident("Unhandled rejection"),
);

function download(name, rows) {
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            exported: new Date(),
            records: rows.map((r) => ({
              ...r,
              created: new Date(r.created),
              ...(r.archived ? { archived: new Date(r.archived) } : {}),
            })),
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Support({
  api,
  admin = false,
  errors = false,
  archive = false,
}) {
  const [rows, set] = useState([]),
    [busy, wait] = useState(true),
    [error, warn] = useState(""),
    [creating, open] = useState(false),
    [filter, search] = useState("");
  const [shown, more] = useState(50);
  const endpoint = errors ? "admin/incidents" : "requests";
  async function refresh(task) {
    wait(true);
    warn("");
    try {
      await task?.();
      set(await api(endpoint));
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    refresh();
  }, [endpoint]);
  const visible = rows.filter(
    (r) =>
      (errors || !admin || !!r.archived === archive) &&
      [
        r.title,
        r.description,
        r.feature,
        r.author,
        r.urgency,
        r.category,
        r.source,
        r.location,
        r.revision,
      ]
        .join(" ")
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  );
  return (
    <div className="support">
      <div className="row spread">
        <h1>
          {errors
            ? "Errors · 30 days"
            : archive
              ? "Completed requests"
              : admin
                ? "Feature requests"
                : "My feature requests"}
        </h1>
        {!errors && !archive && (
          <button onClick={() => open(!creating)}>
            {creating ? "Cancel" : "New request"}
          </button>
        )}
      </div>
      {creating && (
        <form
          className="ticket"
          onSubmit={(e) => {
            e.preventDefault();
            const body = Object.fromEntries(new FormData(e.currentTarget));
            refresh(async () => {
              await api("requests", body);
              open(false);
              search("");
            });
          }}
        >
          <label>
            Title
            <input name="title" required maxLength={160} />
          </label>
          <div className="pair">
            <label>
              Related feature
              <select name="feature">
                {[
                  "New feature",
                  "Floorplans",
                  "Floorplan (Experimental)",
                  "Surveys",
                  "Responses",
                  "Projects",
                  "Meetings",
                  "Documents",
                  "Files",
                  "Accounts",
                  "Pages",
                  "Updates",
                  "Site settings",
                  "Other",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Urgency
              <select name="urgency" defaultValue="Normal">
                {["Low", "Normal", "High", "Urgent"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Description
            <textarea name="description" rows={4} maxLength={5000} required />
          </label>
          <button disabled={busy}>Submit request</button>
        </form>
      )}
      <div className="row supportBar">
        <input
          type="search"
          aria-label="Filter records"
          placeholder={
            errors ? "Search error, route or release" : "Search requests"
          }
          value={filter}
          onChange={(e) => {
            more(50);
            search(e.target.value);
          }}
        />
        <button className="outline" disabled={busy} onClick={() => refresh()}>
          Refresh
        </button>
        {admin && (
          <button
            className="outline"
            disabled={busy || !visible.length}
            onClick={() =>
              download(
                errors
                  ? "errors-30-days"
                  : archive
                    ? "completed-requests"
                    : "feature-requests",
                visible,
              )
            }
          >
            <Fa name="download" />
            Export JSON ({visible.length})
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {!busy && !error && !visible.length && (
        <p className="empty">
          {filter
            ? "No matches."
            : errors
              ? "No errors recorded in the last 30 days."
              : "No requests here yet."}
        </p>
      )}
      {visible.slice(0, shown).map((r) => (
        <div className="ticket" key={r.id}>
          <div className="row spread">
            <strong>
              {errors
                ? r.source + " · " + r.category
                : r.feature + " · " + r.urgency}
            </strong>
            <small>{new Date(r.created).toLocaleString()}</small>
          </div>
          {errors ? (
            <>
              <code>{r.location}</code>{" "}
              <small>Build {r.revision.slice(0, 12)}</small>
            </>
          ) : (
            <>
              <h3>{r.title}</h3>
              <p className="copy">{r.description}</p>
              <div className="row spread">
                <small>
                  @{r.author} · {r.archived ? "Completed" : "Open"}
                </small>
                {admin && (
                  <button
                    className="outline"
                    disabled={busy}
                    onClick={() =>
                      refresh(() =>
                        api("admin/requests/" + r.id, { archived: !archive }),
                      )
                    }
                  >
                    {archive ? "Restore" : "Complete and archive"}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      ))}
      {shown < visible.length && (
        <button className="outline" onClick={() => more(shown + 50)}>
          Show more
        </button>
      )}
    </div>
  );
}
