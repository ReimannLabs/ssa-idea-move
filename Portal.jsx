import React, { useEffect, useState } from "react";
import { Space } from "./Space.jsx";

export function recordVisit() {
  let start;
  const report = (view = false) => {
    const now = performance.now();
    if (!view && start == null) return;
    const seconds = view ? 0 : Math.min(60, (now - start) / 1000);
    start = document.hidden ? null : now;
    fetch("/api/visit", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", "X-Move": "1" },
      body: JSON.stringify({ page: location.pathname, view, seconds }),
    }).catch(() => {});
  };
  report(true);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) report();
    else start = performance.now();
  });
  addEventListener("pagehide", () => {
    report();
    start = null;
  });
  setInterval(() => report(), 30000);
}
export function Usage({ items }) {
  const [metric, selectMetric] = useState(0);
  const [stats, set] = useState();
  useEffect(() => {
    fetch("/api/admin/usage")
      .then((r) => r.json())
      .then(set)
      .catch(() => set({}));
  }, []);
  if (!stats?.days)
    return (
      <div id="usage" tabIndex={-1}>
        <p>{stats ? "Usage unavailable" : "Loading usage…"}</p>
        <div id="versionHistory" tabIndex={-1} />
      </div>
    );
  const { days, pages } = stats;
  const sum = (a, k) => a.reduce((s, i) => s + i[k], 0);
  const bytes = (v) => (v / 1048576).toFixed(2) + " MB";
  const values = [
    ["Page views", sum(pages, "views")],
    ["Requests", sum(days, "requests")],
    ["HTTP errors", sum(days, "errors")],
    ["Storage now", bytes(days.at(-1).storage)],
    ["Response data", bytes(sum(days, "bytes"))],
  ];
  const key = ["views", "requests", "errors", "storage", "bytes"][metric];
  const format = (v) => (metric >= 3 ? bytes(v) : v.toLocaleString());
  const peak = Math.max(...days.map((d) => d[key]));
  const last = Date.parse(days.at(-1).day);
  const dates = Array.from({ length: 30 }, (_, i) =>
    new Date(last - (29 - i) * 86400000).toISOString().slice(0, 10),
  );
  const label = (day) =>
    new Date(day).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  return (
    <>
      <div className="prefPanel metrics" id="usage" tabIndex={-1}>
        <h2>Usage · Last 30 days</h2>
        <div className="meters">
          {values.map(([title, v], i) => (
            <button
              key={title}
              type="button"
              aria-pressed={i === metric}
              onClick={() => selectMetric(i)}
            >
              {title}
              <strong>{v.toLocaleString()}</strong>
            </button>
          ))}
        </div>
        <figure className="trend" key={key}>
          <figcaption>
            {values[metric][0]} by day (UTC)<span>Peak {format(peak)}</span>
          </figcaption>
          <div className="plot" aria-hidden="true">
            {dates.map((date, i) => {
              const d = days.find((row) => row.day === date);
              const value = d?.[key];
              return (
                <div
                  key={date}
                  data-tip={
                    label(date) + " · " + (d ? format(value) : "No data")
                  }
                >
                  <i
                    style={{
                      height: value
                        ? Math.max(1, (100 * value) / peak) + "%"
                        : "0%",
                      animationDelay: i * 10 + "ms",
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div className="axis">
            {[0, 9, 19, 29].map((i) => (
              <span key={i}>{label(dates[i])}</span>
            ))}
          </div>
        </figure>
        <p>
          Views count page loads. Time counts visible tabs. Response sizes
          exclude replies without a content length.
        </p>
        <table>
          <thead>
            <tr>
              <th>Page</th>
              <th>Views</th>
              <th>Average time</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((p) => (
              <tr key={p.page}>
                <td>
                  {items.find((i) => i.id === p.page.split("/").pop())?.title ||
                    p.page}
                </td>
                <td className="rankBar">
                  <i
                    aria-hidden="true"
                    style={{
                      width:
                        (100 * p.views) / Math.max(1, pages[0].views) + "%",
                    }}
                  />
                  <span>{p.views}</span>
                </td>
                <td>
                  {p.views ? Math.round(p.seconds / p.views) + " s" : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <details>
          <summary>Daily totals (UTC)</summary>
          <table>
            <thead>
              <tr>
                <th>Day</th>
                <th>Views</th>
                <th>Requests</th>
                <th>Errors</th>
                <th>Storage</th>
                <th>Response data</th>
              </tr>
            </thead>
            <tbody>
              {days
                .slice()
                .reverse()
                .map((d) => (
                  <tr key={d.day}>
                    <td>{d.day}</td>
                    <td>{d.views}</td>
                    <td>{d.requests}</td>
                    <td>{d.errors}</td>
                    <td>{bytes(d.storage)}</td>
                    <td>{bytes(d.bytes)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </details>
      </div>
      <div className="prefPanel releases" id="versionHistory" tabIndex={-1}>
        <h2>Version history</h2>
        {!stats.deployments.length && <p>No deployments recorded yet.</p>}
        {stats.deployments.map(({ revision, started, note }, i) => (
          <div key={started}>
            <a
              href={
                "https://github.com/ReimannLabs/ssa-idea-move/commit/" +
                revision
              }
            >
              <code>{revision.slice(0, 7)}</code>
            </a>
            <div>
              <strong>{note || "Portal update"}</strong>
              <time dateTime={new Date(started).toISOString()}>
                Started{" "}
                {new Date(started).toLocaleString("en-US", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </time>
            </div>
            {i === 0 && <b>Current</b>}
          </div>
        ))}
      </div>
    </>
  );
}
export function Gallery() {
  const [list, set] = useState(),
    [design, open] = useState(),
    [error, warn] = useState(false);
  useEffect(() => {
    fetch("/api/designs")
      .then((r) => r.json())
      .then(set)
      .catch(() => warn(true));
  }, []);
  async function load(id) {
    try {
      const r = await fetch("/api/designs/" + id);
      if (!r.ok) throw Error();
      open(await r.json());
      warn(false);
    } catch {
      warn(true);
    }
  }
  return (
    <section className="wrap custom">
      <h1>Space proposals</h1>
      {!list?.length && (
        <p>{list ? "No proposals published yet." : "Loading…"}</p>
      )}
      <div className="blockTools">
        {list?.map((v) => (
          <button
            key={v.id}
            aria-pressed={v.id === design?.id}
            className={design?.id === v.id ? "" : "outline"}
            onClick={() => load(v.id)}
          >
            {v.name} · v{v.version}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert">
          Proposal unavailable. Refresh to see the current list.
        </p>
      )}
      {design && <Space key={design.id} shared={design} />}
    </section>
  );
}
export function Policy({ privacy }) {
  return (
    <section className="page reading">
      {privacy ? (
        <>
          <h1>Privacy policy</h1>
          <h2>What we collect</h2>
          <p>
            We collect survey answers and feedback you submit to help plan the
            school move. Please leave out names, contact details and sensitive
            information. Survey codes control submission and do not verify
            identity.
          </p>
          <h2>Who can see it</h2>
          <p>
            The student coordinator can read and export responses and share
            summaries with staff and administrators. Live presentations can show
            aggregate results. Published pages, documents, project materials and
            space proposals are accessible to anyone.
          </p>
          <h2>Planner accounts</h2>
          <p>
            We store usernames, salted password hashes, uploaded images and
            saved layouts. The coordinator can view uploaded images, including
            TV images from private floorplans, and see their file locations.
            Shared versions show your username and layout to signed-in members.
            Review requests give the coordinator access to the submitted
            version. Published versions and their screen images are public. New
            versions start private.
          </p>
          <h2>Usage and storage</h2>
          <p>
            The app keeps daily totals for page views, visible time, requests,
            errors, response sizes and storage for 30 days. These metrics omit
            IP addresses, individual identifiers, query strings and answers. The
            app uses a temporary cookie for sign-in and remembers sidebar
            preferences locally.
          </p>
          <p>
            Cloudflare handles connections and may process IP addresses and
            security logs under its own policies. The coordinator stores
            submissions on a private server until removed. Backups and exports
            may last longer.
          </p>
          <h2>Questions and removal</h2>
          <p>
            Contact the coordinator through <a href="/feedback">feedback</a> or
            ask an Idea advisor. Include the survey title and approximate
            submission time. Anonymous answers may be difficult to identify.
          </p>
        </>
      ) : (
        <>
          <h1>Terms of use</h1>
          <p>
            This independent student project provides information and gathers
            input about the DCE Idea School move. It does not speak for the
            district. Confirm decisions with school staff.
          </p>
          <h2>Participation</h2>
          <p>
            Use the site respectfully. Submit only material you have permission
            to share. Do not include private student information, impersonate
            others, spam surveys, share restricted codes or attempt to access
            the coordinator workspace without authorization.
          </p>
          <h2>Planning materials</h2>
          <p>
            By submitting feedback you allow the project team to review it and
            use summaries for planning. The coordinator may remove inappropriate
            submissions or limit access. Please ask before redistributing photos
            or school plans.
          </p>
          <p>
            Layouts are proposals. Confirm measurements, accessibility,
            structural safety and electrical connections with qualified district
            personnel before implementing a design.
          </p>
          <a href="/privacy">Privacy policy</a>
        </>
      )}
    </section>
  );
}
