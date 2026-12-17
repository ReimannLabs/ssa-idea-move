import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/roboto";
import "@fontsource-variable/roboto-slab";
import "./style.css";
import {
  Pause,
  Play,
  ArrowUp,
  ArrowDown,
  MountainSnow,
  ArrowRight,
  ArrowLeft,
  MessageSquarePlus,
  LockKeyhole,
  School,
  Users,
  GraduationCap,
  MapPin,
  ClipboardList,
  Boxes,
  ChevronRight,
  Newspaper,
  Plus,
  CalendarDays,
  Folder,
  Files,
  Inbox,
  LogOut,
  Send,
  Trash2,
} from "lucide-react";

async function api(path, body, method) {
  const file = body instanceof FormData;
  const r = await fetch("/api/" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      "X-Move": "1",
      ...(body && !file ? { "Content-Type": "application/json" } : {}),
    },
    body: file ? body : JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Request failed");
  return data;
}
const background = [
  {
    id: "space",
    tag: "The move",
    title: "A new home for DCE Idea School",
    text: "Our school is moving into five classrooms at an existing district high school next school year.\n\nThe district is closing our current building to reduce expenses. The new space is smaller and will accommodate our three current advisors. We’re exploring how to make it work for roughly 56 students learning through projects.",
  },
  {
    id: "planning",
    tag: "Student input",
    title: "Help us plan the new space",
    text: "We’ll start with empty classrooms. Tell us what you need for projects, quiet work and collaboration.\n\nThink about where you store materials, how you meet with your advisor and what you use most in our current building. Your ideas will help guide conversations with advisors and district leaders.",
  },
];
const feedback = {
  id: "feedback",
  title: "Share your ideas",
  text: "What should we keep, change or add in our new space?",
  questions: ["Your feedback"],
};
const date = (t) =>
  new Date(t).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
function Header({ path }) {
  return (
    <header>
      <div className="wrap bar">
        <a className="logo" href="/">
          <b>
            <MountainSnow size={28} />
          </b>
          DCE Idea School
        </a>
        <nav>
          {[
            ["/", "Home"],
            ["/updates", "Updates"],
            ["/surveys", "Surveys"],
          ].map(([link, label]) => (
            <a key={link} className={path === link ? "active" : ""} href={link}>
              {label}
            </a>
          ))}
        </nav>
        <a className="btn outline" href="/feedback">
          <MessageSquarePlus />
          Give feedback
        </a>
      </div>
    </header>
  );
}
function Cards({ items, form = false }) {
  return items.map((i, j) => {
    const Icon = form
      ? ClipboardList
      : i.id === "space"
        ? Boxes
        : i.id === "planning"
          ? MessageSquarePlus
          : Newspaper;
    return (
      <a
        className="card"
        key={i.id}
        href={
          i.id === "feedback"
            ? "/feedback"
            : (form ? "/survey/" : "/updates/") + i.id
        }
      >
        <span className={"tile t" + (j % 3)}>
          <Icon size={31} />
        </span>
        <div>
          <small>{i.tag || (form ? "Survey" : "Update")}</small>
          {i.created && <time>{date(i.created)}</time>}
          <h3>{i.title}</h3>
          <p>{i.text.split("\n")[0]}</p>
        </div>
        <ChevronRight />
      </a>
    );
  });
}
function Facts() {
  return (
    <aside>
      <h2>Move at a glance</h2>
      {[
        [MapPin, "Destination", "District high school"],
        [School, "New space", "5 classrooms"],
        [Users, "Students", "About 56"],
        [GraduationCap, "Advisors", "3"],
      ].map(([Icon, k, v]) => (
        <div className="fact" key={k}>
          <Icon />
          {k}
          <strong>{v}</strong>
        </div>
      ))}
    </aside>
  );
}
const photos = ["/hero/1.jpg", "/hero/2.jpg", "/hero/3.jpg"];
function Slideshow() {
  const [paused, pause] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [index, show] = useState(0);
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => show((i) => (i + 1) % photos.length), 6000);
    return () => clearInterval(timer);
  }, [paused]);
  return (
    <>
      {photos.map((url, i) => (
        <img
          className={index === i ? "slide current" : "slide"}
          key={url}
          src={url}
          alt=""
        />
      ))}
      {photos.length > 1 && (
        <button
          className="pause"
          aria-label={paused ? "Play slideshow" : "Pause slideshow"}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play /> : <Pause />}
        </button>
      )}
    </>
  );
}
const question = (q) =>
  typeof q === "string"
    ? { label: q, type: "long", required: true, section: "" }
    : q;
function Builder({ initial }) {
  const [rows, set] = useState(() => (initial || [""]).map(question));
  const change = (i, patch) =>
    set(rows.map((q, j) => (i === j ? { ...q, ...patch } : q)));
  function move(i, j) {
    const next = rows.slice();
    next.splice(j, 0, ...next.splice(i, 1));
    set(next);
  }
  return (
    <>
      <input
        type="hidden"
        name="schema"
        value={JSON.stringify(
          rows.map((q) => ({
            ...q,
            options:
              q.type === "choice"
                ? q.options
                    ?.split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .join("\n")
                : undefined,
          })),
        )}
      />
      {rows.map((q, i) => (
        <fieldset key={i}>
          <legend>Question {i + 1}</legend>
          <label>
            Section name (optional)
            <input
              value={q.section}
              maxLength={80}
              onChange={(e) => change(i, { section: e.target.value })}
            />
          </label>
          <label>
            Question text
            <input
              required
              maxLength={300}
              value={q.label}
              onChange={(e) => change(i, { label: e.target.value })}
            />
          </label>
          <label>
            Answer format
            <select
              value={q.type}
              onChange={(e) => change(i, { type: e.target.value })}
            >
              <option value="long">Paragraph</option>
              <option value="short">Short answer</option>
              <option value="choice">Single choice</option>
            </select>
          </label>
          {q.type === "choice" && (
            <label>
              Choices (one per line)
              <textarea
                required
                maxLength={2000}
                value={q.options || ""}
                onChange={(e) => change(i, { options: e.target.value })}
              />
            </label>
          )}
          <div className="row">
            <label>
              <input
                type="checkbox"
                checked={q.required}
                onChange={(e) => change(i, { required: e.target.checked })}
              />{" "}
              Required
            </label>
            <button
              type="button"
              className="outline"
              disabled={!i}
              aria-label="Move up"
              onClick={() => move(i, i - 1)}
            >
              <ArrowUp />
            </button>
            <button
              type="button"
              className="outline"
              disabled={i === rows.length - 1}
              aria-label="Move down"
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown />
            </button>
            <button
              type="button"
              className="outline"
              disabled={rows.length === 1}
              onClick={() => set(rows.filter((_, j) => j !== i))}
            >
              Remove
            </button>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        className="outline"
        disabled={rows.length >= 10}
        onClick={() => set([...rows, question("")])}
      >
        <Plus />
        Add question
      </button>
    </>
  );
}
function Survey({ item }) {
  const [done, set] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const [step, go] = useState(0),
    [back, reverse] = useState(false);
  const [answers, write] = useState(() => item.questions.map(() => ""));
  const q = question(item.questions[step]),
    last = step === answers.length - 1;
  function advance(offset) {
    warn("");
    reverse(offset < 0);
    go(step + offset);
  }
  async function submit(e) {
    e.preventDefault();
    if (q.required && !answers[step].trim())
      return warn("Please answer this question.");
    if (!last) return advance(1);
    wait(true);
    try {
      await api("respond", { id: item.id, answers });
      set(true);
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  const field = {
    required: q.required,
    value: answers[step],
    onChange: (e) => {
      const next = answers.slice();
      next[step] = e.target.value;
      write(next);
      warn("");
    },
  };
  return done ? (
    <>
      <h1>Thank you!</h1>
      <p>Your input has been sent to the move coordinator.</p>
      <a href="/">Return home</a>
    </>
  ) : (
    <form onSubmit={submit}>
      <h1>{item.title}</h1>
      <p className="copy">{item.text}</p>
      {item.id !== "feedback" && (
        <>
          <div className="row spread" aria-live="polite">
            <strong>{q.section || "Question " + (step + 1)}</strong>
            <span>
              {step + 1} of {answers.length}
            </span>
          </div>
          <div className="progress">
            {answers.map((_, i) => (
              <span key={i} className={i <= step ? "filled" : ""} />
            ))}
          </div>
        </>
      )}
      <fieldset key={step} className={back ? "prompt reverse" : "prompt"}>
        <legend>
          {q.label}
          {!q.required ? " (optional)" : ""}
        </legend>
        {q.type === "choice" ? (
          q.options.split("\n").map((v) => (
            <label className="option" key={v}>
              <input
                {...field}
                type="radio"
                name="answer"
                value={v}
                checked={answers[step] === v}
              />{" "}
              {v}
            </label>
          ))
        ) : q.type === "short" ? (
          <input {...field} aria-label={q.label} maxLength={300} />
        ) : (
          <textarea {...field} aria-label={q.label} maxLength={3000} />
        )}
      </fieldset>
      <ErrorText error={error} />
      <div className="row spread">
        {step > 0 && (
          <button
            disabled={busy}
            className="outline"
            type="button"
            onClick={() => advance(-1)}
          >
            <ArrowLeft />
            Back
          </button>
        )}
        <button disabled={busy} type="submit">
          {last ? (
            <>
              <Send />
              Submit response
            </>
          ) : (
            <>
              Next
              <ArrowRight />
            </>
          )}
        </button>
      </div>
      <p className="privacy">
        Responses are private to the move coordinator. Please leave out names,
        contact details and sensitive information.
      </p>
    </form>
  );
}
function ErrorText({ error }) {
  return error && <p role="alert">{error}</p>;
}
function Public() {
  const path = location.pathname,
    [data, set] = useState(null),
    [error, warn] = useState("");
  useEffect(() => {
    api("public")
      .then(set)
      .catch((e) => warn(e.message));
  }, []);
  const updates = [
    ...(data || []).filter((i) => i.kind === "update"),
    ...background,
  ];
  const surveys = [...(data || []).filter((i) => i.kind === "form"), feedback];
  const item = (path.startsWith("/updates/") ? updates : surveys).find(
    (i) => i.id === path.split("/").pop(),
  );
  return (
    <>
      <Header path={path} />
      <main>
        <ErrorText error={error} />
        {path === "/" ? (
          <>
            <section className="hero">
              <Slideshow />
              <div className="wrap">
                <div className="intro">
                  <h1>We’re moving!</h1>
                  <p>
                    DCE Idea School is moving to a new space next school year.
                    Follow the move and help shape our next chapter.
                  </p>
                  <div className="row">
                    <a href="/surveys" className="btn">
                      Share your input <ArrowRight />
                    </a>
                    <a className="btn outline" href="/updates">
                      View updates
                    </a>
                  </div>
                </div>
              </div>
            </section>
            <div className="wrap grid">
              <section>
                <div className="row spread">
                  <h2>Latest updates</h2>
                  <a href="/updates">
                    View all <ArrowRight />
                  </a>
                </div>
                <Cards items={updates.slice(0, 3)} />
              </section>
              <Facts />
            </div>
          </>
        ) : (
          <section className="page">
            <a href="/">
              <ArrowLeft />
              Home
            </a>
            {path === "/updates" ? (
              <>
                <h1>Move updates</h1>
                <Cards items={updates} />
              </>
            ) : path === "/surveys" ? (
              <>
                <h1>Student surveys</h1>
                <Cards form items={surveys} />
              </>
            ) : item?.questions ? (
              <Survey item={item} />
            ) : item ? (
              <>
                <h1>{item.title}</h1>
                {item.created && date(item.created)}
                <p className="copy">{item.text}</p>
                <a className="btn" href="/feedback">
                  Give feedback <ArrowRight />
                </a>
              </>
            ) : (
              <p>{data ? "Page unavailable" : "Loading…"}</p>
            )}
          </section>
        )}
      </main>
      <footer>
        <div className="wrap row spread">
          DCE Idea School · Move Hub
          <a href="/admin">
            <LockKeyhole />
            Coordinator sign in
          </a>
        </div>
      </footer>
    </>
  );
}
const sections = {
  project: ["Projects", Folder],
  meeting: ["Meetings", CalendarDays],
  file: ["Files", Files],
  update: ["Updates", Newspaper],
  form: ["Surveys", ClipboardList],
  response: ["Responses", Inbox],
};
function Admin() {
  const [items, set] = useState(null),
    [kind, select] = useState("project"),
    [edit, open] = useState(null),
    [error, warn] = useState(""),
    [search, filter] = useState(""),
    [busy, wait] = useState(false),
    [notice, say] = useState("");
  async function run(action) {
    wait(true);
    warn("");
    say("");
    try {
      const msg = await action?.();
      set(await api("admin"));
      open(null);
      say(msg || "");
    } catch (e) {
      if (e.message === "Please sign in.") set(null);
      else warn(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    run();
  }, []);
  const upload = ["file", "response"].includes(kind),
    publish = ["update", "form"].includes(kind);
  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      v = Object.fromEntries(f);
    run(async () => {
      if (!items) {
        await api("login", v);
        return;
      }
      if (upload) {
        const result = await api(
          "admin/" + (kind === "file" ? "file" : "import"),
          f,
        );
        return result.count
          ? result.count + " responses imported"
          : "File uploaded";
      }
      await api("admin/save", {
        ...v,
        kind,
        id: edit.id,
        questions: v.schema ? JSON.parse(v.schema) : undefined,
        published: !!v.published,
      });
      return v.published ? "Published" : "Saved privately";
    });
  }
  const visible = items?.filter(
    (i) =>
      i.kind === kind &&
      [
        i.title,
        i.text,
        ...(i.answers || []),
        ...(i.questions || []).map((q) => question(q).label),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <main className="admin wrap">
      <div className="bar">
        <a href="/">
          <MountainSnow />
          Move Hub
        </a>
        {items && (
          <button
            className="outline"
            onClick={() =>
              run(async () => {
                await api("admin/logout", {});
                set(null);
              })
            }
          >
            <LogOut />
            Sign out
          </button>
        )}
      </div>
      {!items ? (
        <form className="page" onSubmit={submit}>
          <h2>Coordinator sign in</h2>
          <label>
            Password
            <input name="password" type="password" required />
          </label>
          <ErrorText error={error} />
          <button disabled={busy}>Sign in</button>
        </form>
      ) : (
        <>
          <div className="workspace">
            <nav aria-label="Workspace">
              {Object.entries(sections).map(([key, [title, Icon]]) => (
                <button
                  aria-label={title}
                  disabled={busy}
                  className={key === kind ? "" : "outline"}
                  key={key}
                  onClick={() => {
                    select(key);
                    open(null);
                    filter("");
                    warn("");
                    say("");
                  }}
                >
                  <Icon />
                  <span>{title}</span>
                </button>
              ))}
            </nav>
            <section>
              <ErrorText error={error} />
              <p role="status">{notice}</p>
              {edit ? (
                <form className="page" onSubmit={submit}>
                  <h2>{sections[kind][0]}</h2>
                  {upload ? (
                    <>
                      {kind === "file" ? (
                        <label>
                          Library
                          <input
                            name="folder"
                            maxLength={100}
                            defaultValue="General"
                            required
                          />
                        </label>
                      ) : (
                        <p>
                          CSV with questions in the first row and one response
                          per row. Remove identifying details before importing.
                        </p>
                      )}
                      <label>
                        {kind === "file"
                          ? "Select file (25 MB maximum)"
                          : "Select CSV (1 MB maximum)"}
                        <input
                          name="file"
                          type="file"
                          accept={kind === "response" ? ".csv" : undefined}
                          required
                        />
                      </label>
                    </>
                  ) : (
                    <>
                      <label>
                        {kind === "meeting"
                          ? "Meeting title and date"
                          : "Title"}
                        <input
                          name="title"
                          required
                          maxLength={160}
                          defaultValue={edit.title}
                        />
                      </label>
                      <label>
                        {
                          {
                            project: "Project details and next steps",
                            meeting: "Agenda, preparation and notes",
                            update: "Article",
                            form: "Introduction",
                          }[kind]
                        }
                        <textarea
                          rows={9}
                          name="text"
                          required
                          maxLength={30000}
                          defaultValue={edit.text}
                        />
                      </label>
                      {kind === "form" && <Builder initial={edit.questions} />}
                      {publish && (
                        <label>
                          <input
                            type="checkbox"
                            name="published"
                            defaultChecked={edit.published}
                          />{" "}
                          Publish on the public site
                        </label>
                      )}
                    </>
                  )}
                  <div className="row">
                    <button disabled={busy}>
                      {upload
                        ? kind === "file"
                          ? "Upload"
                          : "Import"
                        : "Save"}
                    </button>
                    <button
                      type="button"
                      className="outline"
                      onClick={() => open(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="row spread">
                    <h2>
                      {sections[kind][0]} ({visible.length})
                    </h2>
                    <button onClick={() => open({})}>
                      <Plus />
                      {upload
                        ? kind === "file"
                          ? "Upload file"
                          : "Import CSV"
                        : "New " + (kind === "form" ? "survey" : kind)}
                    </button>
                  </div>
                  <input
                    type="search"
                    aria-label="Search"
                    placeholder="Search this section"
                    value={search}
                    onChange={(e) => filter(e.target.value)}
                  />
                  {visible.map((i) => (
                    <article key={i.id}>
                      <div className="row spread">
                        <strong>{i.title}</strong>
                        {date(i.created)}
                      </div>
                      {i.questions?.map((q, j) => (
                        <p key={j} className="copy">
                          <b>{question(q).label}</b> {i.answers?.[j]}
                        </p>
                      ))}
                      <p className="copy">{i.text}</p>
                      <div className="row">
                        {publish &&
                          (i.published ? (
                            <a
                              href={
                                (kind === "form" ? "/survey/" : "/updates/") +
                                i.id
                              }
                            >
                              View published page
                            </a>
                          ) : (
                            "Draft"
                          ))}
                        {kind === "file" && (
                          <a href={"/api/admin/file/" + i.id}>Download</a>
                        )}
                        {!upload && (
                          <button className="outline" onClick={() => open(i)}>
                            Edit
                          </button>
                        )}
                        <button
                          className="outline"
                          onClick={() =>
                            confirm("Permanently delete this item?") &&
                            run(async () => {
                              await api("admin/" + i.id, null, "DELETE");
                            })
                          }
                        >
                          <Trash2 />
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
                </>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")).render(
  location.pathname === "/admin" ? <Admin /> : <Public />,
);
