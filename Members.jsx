import React, { useEffect, useState } from "react";
import { Space } from "./Space.jsx";
import { Fa } from "./Icons.jsx";
import { Toasts } from "./Studio.jsx";
import "./members.css";

function useList(api, path) {
  const [rows, set] = useState(null),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  async function refresh(action) {
    wait(true);
    warn("");
    try {
      await action?.();
      set(await api(path));
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  return { rows, error, busy, refresh };
}

export function Accounts({ api }) {
  const { rows, error, busy, refresh } = useList(api, "admin/accounts");
  const [link, show] = useState(""),
    [copied, copy] = useState(false);
  function change(data, form) {
    refresh(async () => {
      const result = await api("admin/accounts", data);
      if (result.invite) {
        copy(false);
        show(
          location.origin +
            "/admin#activate=" +
            result.username +
            ":" +
            result.invite,
        );
        form?.reset();
      }
    });
  }
  return (
    <div className="memberArea">
      <h1>Planner accounts</h1>
      <p>
        Members can plan the space and share saved versions. Only the
        coordinator can manage accounts and review requests.
      </p>
      <form
        className="memberForm"
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          change(
            {
              action: "create",
              username: f.elements.username.value,
              enabled: f.elements.publisher.checked,
            },
            f,
          );
        }}
      >
        <label>
          Username
          <input
            name="username"
            required
            maxLength={40}
            autoComplete="off"
            placeholder="e.g. alex.r"
          />
        </label>
        <label>
          <input type="checkbox" name="publisher" /> Can publish without
          approval
        </label>
        <button disabled={busy}>Create account</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {link && (
        <div className="inviteBox">
          <b>Send this setup link privately</b>
          <p>
            It works once and expires in 7 days. The recipient sets their own
            password.
          </p>
          <input
            aria-label="Setup link"
            value={link}
            readOnly
            onFocus={(e) => e.target.select()}
          />
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                copy(true);
              } catch {
                document.querySelector(".inviteBox input").focus();
              }
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </button>{" "}
          <button className="outline" onClick={() => show("")}>
            Dismiss
          </button>
        </div>
      )}
      {rows?.map((u) => (
        <div className="memberRow" key={u.id}>
          <div>
            <b>{u.username}</b>
            <span>
              {u.disabled
                ? "Disabled"
                : u.active
                  ? "Active"
                  : u.expires < Date.now()
                    ? "Invite expired"
                    : "Invited"}
            </span>
          </div>
          <label>
            <input
              type="checkbox"
              checked={!!u.publisher}
              disabled={busy || !!u.disabled}
              onChange={(e) =>
                change({
                  action: "publisher",
                  id: u.id,
                  enabled: e.target.checked,
                })
              }
            />{" "}
            Can publish
          </label>
          <button
            className="outline"
            disabled={busy || !!u.disabled}
            onClick={() => {
              if (
                confirm(
                  "Replace the sign-in link and revoke the current password and sessions for " +
                    u.username +
                    "?",
                )
              )
                change({ action: "reset", id: u.id });
            }}
          >
            {u.active ? "Reset password" : "Replace link"}
          </button>
          <button
            className="outline"
            disabled={busy}
            onClick={() => {
              if (
                u.disabled ||
                confirm(
                  "Disable access for " +
                    u.username +
                    " and sign them out? Shared and public versions will remain visible.",
                )
              )
                change({ action: "disabled", id: u.id, enabled: !u.disabled });
            }}
          >
            {u.disabled ? "Enable" : "Disable"}
          </button>
        </div>
      ))}
    </div>
  );
}

export function Community({ api, admin = false }) {
  const { rows, error, busy, refresh } = useList(api, "community");
  const [view, preview] = useState(null),
    [problem, warn] = useState("");
  async function open(id) {
    warn("");
    try {
      preview(await api("community/" + id));
    } catch {
      warn("This layout is no longer available.");
    }
  }
  function review(v, action) {
    if (
      action === "approve" &&
      !confirm(
        "Publish this version, including the floor plan, dimensions and TV images, for everyone to view? Confirm school approval first.",
      )
    )
      return;
    if (
      action === "withdraw" &&
      !confirm("Remove this version from public review?")
    )
      return;
    refresh(async () => {
      await api("admin/review/" + v.id, { action });
      preview(null);
    });
  }
  const current = rows?.find((v) => v.id === view?.id);
  const pending = rows?.filter((v) => v.pending) || [];
  return (
    <div className="memberArea">
      <div className="memberHead">
        <h1>Shared spaces</h1>
        <button
          className="outline"
          disabled={busy}
          onClick={() => {
            preview(null);
            refresh();
          }}
        >
          {view ? "Back to list" : "Refresh"}
        </button>
      </div>
      {(error || problem) && <p role="alert">{error || problem}</p>}
      {view && current ? (
        <>
          <div className="memberRow">
            <b>
              {current.author} · v{current.version}
            </b>
            {admin && !!current.pending && (
              <>
                <button
                  disabled={busy}
                  onClick={() => review(current, "approve")}
                >
                  Approve for public review
                </button>
                <button
                  className="outline"
                  disabled={busy}
                  onClick={() => review(current, "decline")}
                >
                  Decline
                </button>
              </>
            )}
            {admin && !!current.published && (
              <button
                disabled={busy}
                onClick={() => review(current, "withdraw")}
              >
                Unpublish
              </button>
            )}
          </div>
          <Space shared={view} internal />
        </>
      ) : (
        rows && (
          <>
            {admin && <h2>Awaiting approval ({pending.length})</h2>}
            {[pending, rows.filter((v) => !v.pending)].map((group, i) => (
              <React.Fragment key={i}>
                {i === 1 && admin && <h2>Shared and published</h2>}
                {group.map((v) => (
                  <div key={v.id} className="memberRow">
                    <div>
                      <b>
                        {v.name} · v{v.version}
                      </b>
                      <span>
                        {v.author} · {new Date(v.created).toLocaleDateString()}
                      </span>
                    </div>
                    <small>
                      {v.pending
                        ? "Review requested"
                        : v.published
                          ? "Public"
                          : "Members"}
                    </small>
                    <button className="outline" onClick={() => open(v.id)}>
                      {v.pending ? "Review" : "View layout"}
                    </button>
                  </div>
                ))}
              </React.Fragment>
            ))}
            {!rows.length && <p>No layouts have been shared yet.</p>}
          </>
        )
      )}
    </div>
  );
}

export function MemberHome({ api, user }) {
  const [editing, edit] = useState(location.hash === "#new-space");
  return (
    <main className="admin wrap memberHome">
      <Toasts />
      <div className="memberHead">
        <a href="/">
          <img src="/idea.webp" alt="DCE Idea School" />
        </a>
        <b>{user.username}</b>
        <button
          className="outline"
          onClick={async () => {
            await api("admin/logout", {});
            location.replace("/admin");
          }}
        >
          Sign out
        </button>
      </div>
      {editing ? (
        <Space
          user={user}
          onClose={() => {
            history.replaceState(null, "", "/admin");
            edit(false);
          }}
        />
      ) : (
        <>
          <div className="memberRow personal">
            <div>
              <h2>My space projects</h2>
              <p>
                New versions are private. Use Versions to share a layout or{" "}
                {user.publisher ? "publish it" : "request public review"}.
              </p>
            </div>
            <button
              onClick={() => {
                history.replaceState(null, "", "#new-space");
                edit(true);
              }}
            >
              <Fa name="cube" /> Open Floorplans
            </button>
          </div>
          <Community api={api} />
        </>
      )}
    </main>
  );
}
