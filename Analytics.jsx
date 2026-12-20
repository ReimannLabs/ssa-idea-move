import React, { useState } from "react";

const duration = (s) =>
  s >= 3600
    ? (s / 3600).toFixed(1) + " h"
    : s >= 60
      ? Math.round(s / 60) + " min"
      : Math.round(s) + " s";
function Cards({ values }) {
  return (
    <dl className="usageCards">
      {Object.entries(values).map(([key, value]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{value ?? 0}</dd>
        </div>
      ))}
    </dl>
  );
}
function Ranking({ title, rows = [], percent = false }) {
  const peak = percent ? 100 : rows[0]?.[1] || 1;
  return (
    <div className="usageBox">
      <h4>{title}</h4>
      {!rows.length && <p>No activity recorded.</p>}
      {rows.map(([label, n]) => (
        <div key={label} className="usageRank">
          <span>{label}</span>
          <b>
            {n}
            {percent ? "%" : ""}
          </b>
          <i style={{ width: (n / peak) * 100 + "%" }} />
        </div>
      ))}
    </div>
  );
}
function Heatmap({ hours = [] }) {
  const lookup = Object.fromEntries(hours),
    peak = hours[0]?.[1] || 1;
  return (
    <div className="usageBox">
      <h4>Page views by weekday and hour · UTC</h4>
      <div className="usageHeat">
        <span />
        {Array.from({ length: 24 }, (_, i) => (
          <small key={i}>{i}</small>
        ))}
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, d) => (
          <React.Fragment key={day}>
            <small>{day}</small>
            {Array.from({ length: 24 }, (_, i) => {
              const n = lookup[d + "-" + i] || 0;
              const text = day + " " + i + ":00 UTC · " + n + " views";
              return (
                <span
                  key={i}
                  aria-label={text}
                  role="img"
                  title={text}
                  style={{ opacity: n ? 0.25 + (0.75 * n) / peak : 0.06 }}
                />
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
function Insights({ days, data }) {
  const { summary, proposals: p, events: e, active } = data;
  const week = (end) =>
    days.slice(end - 7, end).reduce((s, d) => s + d.views, 0);
  const ready =
    days.length >= 15 &&
    Date.parse(days.at(-1).day) - Date.parse(days.at(-15).day) ===
      14 * 86400000;
  const last = week(-1),
    prior = week(-8);
  const trend = prior ? Math.round(((last - prior) * 100) / prior) : 0;
  const peak = e.hour?.[0];
  const notes = [
    [
      "Traffic",
      ready
        ? last +
          " views in the last seven complete days, compared with " +
          prior +
          " the week before" +
          (prior ? " (" + (trend > 0 ? "+" : "") + trend + "%)." : ".")
        : "Weekly comparisons need 14 consecutive full days of page totals.",
    ],
    peak && [
      "Busiest hour",
      [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ][peak[0].split("-")[0]] +
        " at " +
        peak[0].split("-")[1] +
        ":00 UTC had the most page views (" +
        peak[1] +
        ").",
    ],
    [
      "Participation",
      active[1] +
        " of " +
        data.accounts.filter((a) => a.activated).length +
        " activated accounts were active in the last seven days.",
    ],
    [
      "Public review",
      summary.pending
        ? summary.pending + " floorplan versions are waiting for approval."
        : "No floorplan versions are awaiting approval.",
    ],
    p.plans > 0 && [
      "Student capacity",
      p.adequate +
        " of " +
        p.plans +
        " submitted plans have at least 56 student seats. " +
        p.over +
        " exceed available stock" +
        (p.over
          ? " with the most frequent shortage in " + p.shortages[0][0] + "."
          : "."),
    ],
    e.renderError && [
      "Rendering",
      e.renderError[0][1] + " export or sharing attempts failed.",
    ],
  ];
  return (
    <div className="usageGrid">
      {notes.filter(Boolean).map(([heading, text]) => (
        <div key={heading} className="usageBox">
          <h4>{heading}</h4>
          <p>{text}</p>
        </div>
      ))}
    </div>
  );
}
export function Analytics({ stats }) {
  const [tab, select] = useState(0);
  const data = stats.analytics;
  const {
    accounts,
    active,
    summary: s,
    events: e,
    audience: a,
    editor,
    proposals: p,
    popular,
  } = data;
  const n = (k) => e[k]?.[0]?.[1] || 0;
  const avg = (v) => (p.plans ? +(v / p.plans).toFixed(1) : "—");
  return (
    <div className="usageReport">
      <div className="usageTabs" role="group" aria-label="Usage reports">
        {[
          "Automated insights",
          "Website traffic",
          "User account analytics",
          "Floorplan analytics",
        ].map((name, i) => (
          <button
            type="button"
            key={name}
            aria-pressed={tab === i}
            onClick={() => select(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <p>
        Activity tracking began {new Date(data.started).toLocaleDateString()}.
        Account and project totals reflect current records.
      </p>
      {tab === 0 && <Insights days={stats.days} data={data} />}
      {tab === 1 && (
        <>
          <Cards
            values={{
              "Unique browsers": a.visitors,
              "Returning browsers": a.returning,
              "Online · 90 sec": a.online,
              Sessions: a.sessions,
              "Avg. visible time": a.sessions
                ? duration(a.seconds / a.sessions)
                : "—",
            }}
          />
          <p>
            Estimates include browsers that allow local keys. A session ends
            after 30 minutes away. Page totals include repeat loads and the
            dashboard.
          </p>
          <Heatmap hours={e.hour} />
          <div className="usageGrid">
            <Ranking title="Traffic sources" rows={e.source} />
            <Ranking title="Navigation paths" rows={e.path} />
            <Ranking title="Devices" rows={e.device} />
            <Ranking title="Browsers" rows={e.browser} />
          </div>
        </>
      )}
      {tab === 2 && (
        <>
          <Cards
            values={{
              Accounts: accounts.length,
              Activated: accounts.filter((a) => a.activated).length,
              "Awaiting setup": accounts.filter(
                (a) => !a.activated && !a.disabled,
              ).length,
              Disabled: accounts.filter((a) => a.disabled).length,
              "Active today": active[0],
              "Active · 7 days": active[1],
              "Active · 30 days": active[2],
              "Failed logins": n("failedLogin"),
            }}
          />
          <p>
            Activity counts signed-in requests from member accounts. Failed
            logins include coordinator attempts. Dates cover the last 30 days.
          </p>
          <div className="usageBox">
            <table>
              <thead>
                <tr>
                  {[
                    "Member",
                    "Status",
                    "Last login",
                    "Active (UTC)",
                    "Projects",
                    "Private versions",
                    "Shared versions",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {accounts.map((u) => (
                  <tr key={u.username}>
                    <td>
                      {u.displayName || u.username}
                      {u.displayName && <div>@{u.username}</div>}
                    </td>
                    <td>
                      {u.disabled
                        ? "Disabled"
                        : !u.activated
                          ? "Pending"
                          : u.publisher
                            ? "Publisher"
                            : "Active"}
                    </td>
                    <td>
                      {u.lastLogin
                        ? new Date(u.lastLogin).toLocaleString()
                        : "—"}
                    </td>
                    <td>{u.active || "—"}</td>
                    <td>{u.projects}</td>
                    <td>{u.private}</td>
                    <td>{u.shared}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!accounts.length && <p>No member accounts yet.</p>}
          </div>
        </>
      )}
      {tab === 3 && (
        <>
          <h4>Current floorplans</h4>
          <Cards
            values={{
              Projects: s.projects,
              Versions: s.versions,
              "Private versions": s.private,
              "Shared versions": s.shared,
              "Awaiting review": s.pending,
              Published: s.published,
            }}
          />
          <h4>Activity · Last 30 days</h4>
          <Cards
            values={{
              "New projects": s.newProjects,
              "Versions created": s.recent,
              "Active planners": editor.planners,
              "Editor time": duration(editor.seconds),
              "Shared opens": n("sharedView"),
              Copies: n("copy"),
              "Review requests": n("review"),
              "Proposal views": n("proposalView"),
              "PNG exports": n("download"),
              "Render shares": n("share"),
              "Render page views": n("renderView"),
              "Export failures": n("renderError"),
              "Avg. PNG time": n("download")
                ? duration(e.download[0][2] / n("download"))
                : "—",
            }}
          />
          <div className="usageGrid">
            <Ranking title="Saves with room changes" rows={e.room} />
            <div className="usageBox">
              <h4>Shared versions</h4>
              {popular.length ? (
                popular.map((v, i) => (
                  <p key={i}>
                    {v.name} · v{v.version} · {v.views} opens · {v.copies}{" "}
                    copies
                  </p>
                ))
              ) : (
                <p>No shared activity yet.</p>
              )}
            </div>
          </div>
          <h4>Current proposals</h4>
          <p>
            One latest submitted or published version per project. Costs include
            priced items only. Seat counts and costs are averages per proposal.
          </p>
          {p.plans ? (
            <>
              <Cards
                values={{
                  Proposals: p.plans,
                  "Seat 56 students":
                    Math.round((100 * p.adequate) / p.plans) + "%",
                  "Over stock": p.over,
                  "Student seats": avg(p.totals.student),
                  "Advisor seats": avg(p.totals.advisor),
                  "Flex seats": avg(p.totals.flex),
                  "Added cost": (p.cost / 100 / p.plans).toLocaleString(
                    "en-US",
                    { style: "currency", currency: "USD" },
                  ),
                }}
              />
              <div className="usageGrid">
                <Ranking title="Items across proposals" rows={p.assets} />
                <Ranking title="Proposals short on stock" rows={p.shortages} />
                <Ranking
                  title="Average owned stock used"
                  rows={p.utilization}
                  percent
                />
              </div>
            </>
          ) : (
            <p>No submitted floorplans yet.</p>
          )}
        </>
      )}
    </div>
  );
}
