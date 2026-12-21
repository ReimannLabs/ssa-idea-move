import { Support } from "./Support.jsx";
import React, { useEffect, useState } from "react";
import { dimensions } from "./furniture.js";
import { layout, Space } from "./Space.jsx";
import { Fa } from "./Icons.jsx";
import { useLayout, Picture, Toasts } from "./Studio.jsx";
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
  const [view, toggle] = useLayout("Account");
  const [archive, browse] = useState(false);
  const visible = rows?.filter((u) => Boolean(u.archived) === archive);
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
        browse(false);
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
      <div className="row spread">
        <div className="viewSwitch">
          {[false, true].map((mode) => (
            <button
              className="outline"
              key={String(mode)}
              aria-pressed={mode === archive}
              onClick={() => browse(mode)}
            >
              {mode ? "Archived" : "Accounts"} (
              {rows?.filter((u) => Boolean(u.archived) === mode).length || 0})
            </button>
          ))}
        </div>
        {toggle}
      </div>
      <div className={"collection " + view}>
        {visible?.map((u) => (
          <div className="memberRow" key={u.id}>
            {u.avatar ? (
              <img
                className="userThumb"
                src={"/api/admin/site-image/" + u.avatar}
                alt=""
              />
            ) : (
              <span
                className={
                  "userThumb tone" + (parseInt(u.id.slice(0, 6), 16) % 4)
                }
              >
                <Fa name="lightbulb" />
              </span>
            )}
            <div>
              <b>{u.displayName || u.username}</b>
              {u.displayName && <span>@{u.username}</span>}
              <span>
                {archive
                  ? "Archived"
                  : u.disabled
                    ? "Disabled"
                    : u.active
                      ? "Active"
                      : u.expires < Date.now()
                        ? "Invite expired"
                        : "Invited"}
              </span>
            </div>
            {!archive && (
              <>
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
                      change({
                        action: "disabled",
                        id: u.id,
                        enabled: !u.disabled,
                      });
                  }}
                >
                  {u.disabled ? "Enable" : "Disable"}
                </button>
              </>
            )}
            <button
              className="outline"
              disabled={busy}
              onClick={() => {
                if (
                  archive ||
                  confirm(
                    "Archive " +
                      u.username +
                      " and sign them out? Their projects are retained and shared versions remain visible.",
                  )
                ) {
                  show("");
                  change({ action: archive ? "restore" : "archive", id: u.id });
                }
              }}
            >
              {archive ? "Restore" : "Archive"}
            </button>
          </div>
        ))}
      </div>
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

// One detached renderer for all visible cards. A card keeps a lightweight
// canvas snapshot when the pointer moves on to another project.
function usePreviews(data, api) {
  const renderer = React.useRef();
  useEffect(() => {
    if (!data) return;
    const host = document.createElement("div");
    let scene,
      loading,
      current,
      closed = false;
    renderer.current = async (canvas, path) => {
      const plan = await api(path);
      if (closed) return;
      const objects = plan.objects.map(({ screen, displays, ...o }) => o);
      const ctx = canvas.getContext("2d");
      // Keep a plan view available on devices without WebGL.
      const scale = Math.min(580 / data.width, 316 / data.depth);
      ctx.save();
      ctx.translate(
        320 - (data.width * scale) / 2,
        180 - (data.depth * scale) / 2,
      );
      ctx.scale(scale, scale);
      for (const [id, , , points] of data.rooms) {
        ctx.beginPath();
        for (const [x, z] of points) ctx.lineTo(x, z);
        ctx.closePath();
        ctx.fillStyle = "#cde1d9";
        ctx.fill();
        ctx.strokeStyle = plan.colors[id] || "#426559";
        ctx.stroke();
      }
      for (const item of objects) {
        const [, w, d] = dimensions(item);
        ctx.save();
        ctx.translate(item.x, item.z);
        ctx.rotate((item.angle * Math.PI) / 180);
        ctx.fillStyle = item.color;
        ctx.fillRect(-w / 2, -d / 2, w, d);
        ctx.restore();
      }
      ctx.restore();
      try {
        loading ??= import("./model.js").then(({ mount }) => {
          if (!closed)
            scene = mount(host, data, () => {}, null, true, true, true);
        });
        await loading;
        if (closed) return;
        return (yaw) => {
          if (closed) return;
          if (current !== canvas) {
            scene.furnish({ objects, colors: plan.colors });
            current = canvas;
          }
          scene.frame({
            yaw,
            tilt: 54,
            cutaway: true,
            background: "#e9f1ed",
            shadows: false,
          });
          ctx.drawImage(host.querySelector("canvas"), 0, 0, 640, 360);
        };
      } catch {
        return null;
      }
    };
    return () => {
      closed = true;
      scene?.dispose();
      renderer.current = null;
    };
  }, [data, api]);
  return renderer;
}
function ProjectCard({ v, preview, open, copy, busy }) {
  const canvas = React.useRef(),
    draw = React.useRef(),
    [hover, setHover] = useState(false),
    [ready, setReady] = useState(false),
    [failed, fail] = useState(false);
  useEffect(() => {
    let gone = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || gone) return;
      observer.disconnect();
      preview
        .current(
          canvas.current,
          (copy ? "community/" : "admin/designs/") + v.id + "?preview=1",
        )
        .then((render) => {
          if (gone) return;
          draw.current = render;
          render?.(28);
          setReady(true);
        })
        .catch(() => {
          if (!gone) fail(true);
        });
    });
    observer.observe(canvas.current);
    return () => {
      gone = true;
      observer.disconnect();
    };
  }, [v.id]);
  useEffect(() => {
    if (
      !ready ||
      !draw.current ||
      !hover ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    let frame,
      last = 0,
      start = performance.now();
    function turn(t) {
      if (t - last > 40) {
        draw.current(28 + (t - start) * 0.021);
        last = t;
      }
      frame = requestAnimationFrame(turn);
    }
    frame = requestAnimationFrame(turn);
    return () => {
      cancelAnimationFrame(frame);
      draw.current?.(28);
    };
  }, [ready, hover]);
  return (
    <div
      className="planCard"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <button
        className="cardOpen"
        onClick={open}
        disabled={busy}
        aria-label={(copy ? "View " : "Open ") + v.name}
      >
        <span className="cardModel">
          <canvas width="640" height="360" ref={canvas} />
          {!ready && (
            <span>{failed ? "Preview unavailable" : "Loading preview…"}</span>
          )}
          <small>v{v.version}</small>
        </span>
        <span className="cardInfo">
          <b>{v.name}</b>
          <Fa name={copy ? "eye" : "arrow-right"} />
          <small>
            {new Date(v.created).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </small>
        </span>
      </button>
      {copy && (
        <div className="plannerIdentity">
          {v.avatar && <img alt="" src={"/api/admin/media/" + v.avatar} />}
          <span>{v.author}</span>
          <button disabled={busy} className="outline" onClick={copy}>
            <Fa name="copy" /> Make a copy
          </button>
        </div>
      )}
    </div>
  );
}
export function Projects({ user, api, enter, building }) {
  const [data, setData] = useState(),
    [mine, own] = useState([]),
    [shared, list] = useState([]),
    [view, show] = useState(null),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const dialog = React.useRef(),
    preview = usePreviews(data, api);
  useEffect(() => {
    Promise.all([api("admin/space"), api("admin/designs"), api("community")])
      .then(([raw, versions, rows]) => {
        const projects = new Map();
        for (const row of versions) {
          if (!projects.has(row.file)) projects.set(row.file, { ...row });
          if (row.version === 1)
            projects.get(row.file).name = row.projectTitle || row.name;
        }
        own([...projects.values()]);
        list(rows.filter((v) => v.shared && !v.mine));
        setData(raw ? layout(raw) : null);
      })
      .catch(() => warn("Could not load floorplans. Refresh to try again."));
  }, []);
  async function run(fn) {
    wait(true);
    warn("");
    try {
      await fn();
    } catch {
      warn(
        "Could not open this project. Refresh to check that it’s still available.",
      );
    } finally {
      wait(false);
    }
  }
  function copy(id) {
    run(async () => enter((await api("community/" + id + "/copy", {})).file));
  }
  if (data === null)
    return user ? (
      <p>The coordinator hasn’t imported the floorplan yet.</p>
    ) : (
      <Space onClose={() => location.reload()} />
    );
  if (!data) return <p role="status">{error || "Loading floorplans…"}</p>;
  if (view)
    return (
      <div className="memberArea">
        <div className="memberHead">
          <button className="outline" onClick={() => show(null)}>
            Back to projects
          </button>
          <b>
            {view.name} · v{view.version}
          </b>
          <button disabled={busy} onClick={() => copy(view.id)}>
            Make a copy
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <Space shared={view} internal />
      </div>
    );
  return (
    <div className="planPicker">
      <div className="memberHead">
        <h1>{building?.name || "My floorplans"}</h1>
        <button onClick={() => dialog.current.showModal()}>
          <Fa name="plus" /> {building ? "New design" : "New floorplan"}
        </button>
      </div>
      <dialog ref={dialog}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const name = e.currentTarget.elements.title.value.trim();
            if (!name) return;
            dialog.current.close();
            run(async () =>
              enter(
                (await api("admin/designs", { name, objects: [], colors: {} }))
                  .file,
              ),
            );
          }}
        >
          <h2>New floorplan</h2>
          <label>
            Project name
            <input name="title" required maxLength={100} pattern={".*\\S.*"} />
          </label>
          <div className="memberHead">
            <button
              type="button"
              className="outline"
              onClick={() => dialog.current.close()}
            >
              Cancel
            </button>
            <button>Create project</button>
          </div>
        </form>
      </dialog>
      {error && <p role="alert">{error}</p>}
      {!mine.length && <p>Create a floorplan to start arranging the rooms.</p>}
      <div className="planCards">
        {mine.map((v) => (
          <ProjectCard
            key={v.id}
            v={v}
            preview={preview}
            busy={busy}
            open={() => enter(v.file)}
          />
        ))}
      </div>
      {(user || shared.length > 0) && (
        <>
          <h2>Shared with me</h2>
          {!shared.length && <p>No shared versions yet.</p>}
          <div className="planCards">
            {shared.map((v) => (
              <ProjectCard
                key={v.id}
                v={v}
                preview={preview}
                busy={busy}
                open={() =>
                  run(async () => show(await api("community/" + v.id)))
                }
                copy={() => copy(v.id)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
export function Floorplans({ api, user }) {
  const [editing, edit] = useState(false);
  if (editing) return <Space user={user} onClose={() => edit(false)} />;
  return (
    <Projects
      api={api}
      user={user}
      enter={(file) => {
        sessionStorage.setItem("activeSpaceProject", file);
        edit(true);
      }}
    />
  );
}
function Profile({ api, user, update }) {
  const [avatar, setAvatar] = useState(user.avatar),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      className="plannerProfile"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        try {
          update(
            await api("profile", {
              displayName: e.currentTarget.elements.displayName.value,
              avatar: avatar || null,
            }),
          );
          say("Profile saved.");
        } catch {
          say("Could not save your profile.");
        } finally {
          wait(false);
        }
      }}
    >
      <h1>Account settings</h1>
      <label>
        Display name
        <input
          name="displayName"
          maxLength={100}
          placeholder={user.username}
          defaultValue={user.displayName || ""}
          onChange={() => say("")}
        />
      </label>
      <Picture
        title="Profile picture"
        square
        value={avatar}
        onChange={(id) => {
          setAvatar(id);
          say("");
        }}
      />
      <button disabled={busy}>Save profile</button>
      <p role="status">{message}</p>
    </form>
  );
}
export function MemberHome({ api, user }) {
  const [settings, setSettings] = useState(false),
    [profile, update] = useState(user);
  return (
    <main className="admin memberHome">
      <Toasts />
      <aside>
        <a href="/">
          <img src="/idea.webp" alt="DCE Idea School" />
        </a>
        <div className="plannerIdentity">
          {profile.avatar ? (
            <img src={"/api/admin/media/" + profile.avatar} alt="" />
          ) : (
            <Fa name="circle-user" />
          )}
          <span>{profile.displayName || profile.username}</span>
        </div>
        <nav aria-label="Planner">
          <button
            aria-current={!settings ? "page" : undefined}
            onClick={() => setSettings(false)}
          >
            <Fa name="cube" /> Floorplans
          </button>
          <button
            aria-current={settings === true ? "page" : undefined}
            onClick={() => setSettings(true)}
          >
            <Fa name="user-gear" /> Account settings
          </button>
          <button
            aria-current={settings === "requests" ? "page" : undefined}
            onClick={() => setSettings("requests")}
          >
            <Fa name="lightbulb" /> Feature requests
          </button>
        </nav>
        <button
          className="outline"
          onClick={async () => {
            await api("admin/logout", {});
            location.replace("/admin");
          }}
        >
          Sign out
        </button>
      </aside>
      <div className="memberContent">
        {settings === "requests" ? (
          <Support api={api} />
        ) : settings ? (
          <Profile user={profile} api={api} update={update} />
        ) : (
          <Floorplans api={api} user={profile} />
        )}
      </div>
    </main>
  );
}
