import { Review, LiveLink, Live, groupId } from "./SurveyReview.jsx";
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
  CheckCircle2,
  Search,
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
    title: "Where DCE Idea School is moving",
    text: "Next school year, our school will share a building with a district high school. We'll have five classrooms of our own.\n\nThe district is closing our current building to cut costs. The new space is smaller, with room for three advisors. We're planning how about 56 students can work on projects there.",
  },
  {
    id: "planning",
    tag: "Student input",
    title: "What should we bring with us?",
    text: "The five classrooms will be empty when we move in. Think about the last project you worked on. What did you use every day? Where did you leave your work overnight?\n\nTell us what you need. We'll bring your ideas to our meetings with advisors and district leaders.",
  },
];
const feedback = {
  id: "feedback",
  title: "Feedback on the move",
  text: "What would help you work on projects in the new classrooms?",
  questions: ["Your feedback"],
};
const date = (t) =>
  new Date(t).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
function Header({ path }) {
  const active = path.startsWith("/updates/")
    ? "/updates"
    : path.startsWith("/survey/")
      ? "/surveys"
      : path;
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
            <a
              key={link}
              aria-current={active === link ? "page" : undefined}
              className={active === link ? "active" : ""}
              href={link}
            >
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
  return items.map((i) => {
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
        <span className="tile">
          <Icon size={25} />
        </span>
        <div>
          <small>
            {i.tag ||
              (i.id === "feedback"
                ? "Always open"
                : form
                  ? i.questions.length +
                    " question" +
                    (i.questions.length === 1 ? "" : "s")
                  : "Update")}
          </small>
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
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const stopMotion = () => {
      if (preference.matches) pause(true);
    };
    preference.addEventListener("change", stopMotion);
    return () => preference.removeEventListener("change", stopMotion);
  }, []);
  useEffect(() => {
    if (paused) return;
    let timer;
    function schedule() {
      clearInterval(timer);
      if (!document.hidden)
        timer = setInterval(() => show((i) => (i + 1) % photos.length), 6000);
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [paused]);
  return (
    <>
      {photos.map((url, i) => (
        <img
          className={
            index === i
              ? "slide current"
              : (i + 1) % photos.length === index
                ? "slide previous"
                : "slide"
          }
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
              Choices (at least two, one per line)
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
  const prompt = React.useRef(null);
  const visited = React.useRef(false);
  useEffect(() => {
    if (visited.current) prompt.current?.focus();
    visited.current = true;
  }, [step, done]);
  return done ? (
    <div className="receipt" role="status">
      <CheckCircle2 size={42} />
      <h1 ref={prompt} tabIndex={-1}>
        Thank you!
      </h1>
      <p>The move coordinator received your response.</p>
      <a className="btn" href="/">
        Return home
      </a>
    </div>
  ) : (
    <form className="survey" onSubmit={submit}>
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
        <legend tabIndex={-1} ref={prompt}>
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
          <textarea
            placeholder="Write your answer here"
            {...field}
            aria-label={q.label}
            maxLength={3000}
          />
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
          {busy ? (
            "Sending…"
          ) : last ? (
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
        <LockKeyhole size={16} />{" "}
        <span>
          Only the move coordinator can read your answers. Leave out names,
          contact details and other personal information.
        </span>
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
                  <h1>We're moving!</h1>
                  <p>
                    Next school year, DCE Idea School will move into five
                    classrooms at a district high school. Help us plan how to
                    use them.
                  </p>
                  <div className="row">
                    <a href="/surveys" className="btn">
                      Student surveys <ArrowRight />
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
          <section className="page reading">
            <a
              href={
                item && item.id !== "feedback"
                  ? item.questions
                    ? "/surveys"
                    : "/updates"
                  : "/"
              }
            >
              <ArrowLeft />
              {item && item.id !== "feedback"
                ? item.questions
                  ? "All surveys"
                  : "All updates"
                : "Home"}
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
                {item.created && (
                  <time className="byline">{date(item.created)}</time>
                )}
                <p className="copy story">{item.text}</p>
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
  const [review, inspect] = useState(null);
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
                inspect(null);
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
        <form className="page login" onSubmit={submit}>
          <LockKeyhole size={26} />
          <h2>Coordinator sign in</h2>
          <label>
            Password
            <input
              autoComplete="current-password"
              name="password"
              type="password"
              required
            />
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
                  title={title}
                  aria-current={key === kind ? "page" : undefined}
                  aria-label={title}
                  disabled={busy}
                  className={key === kind ? "" : "outline"}
                  key={key}
                  onClick={() => {
                    select(key);
                    inspect(null);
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
              {review ? (
                <Review
                  items={items}
                  initial={review}
                  close={() => inspect(null)}
                  busy={busy}
                  refresh={() => run()}
                />
              ) : edit ? (
                <form className="page" onSubmit={submit}>
                  <h2>
                    {upload
                      ? kind === "file"
                        ? "Upload file"
                        : "Import responses"
                      : (edit.id ? "Edit " : "New ") +
                        (kind === "form" ? "survey" : kind)}
                  </h2>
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
                          Put the questions in the first row of your CSV file.
                          Use one row per response. Remove names and other
                          identifying details before you import.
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
                          rows={kind === "form" ? 3 : 8}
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
                          Publish on the public site when I save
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
                      {sections[kind][0]}{" "}
                      <span className="count">{visible.length}</span>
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
                  <div className="search">
                    <Search size={18} />
                    <input
                      type="search"
                      aria-label="Search"
                      placeholder={"Search " + sections[kind][0].toLowerCase()}
                      value={search}
                      onChange={(e) => filter(e.target.value)}
                    />
                  </div>
                  {!visible.length && (
                    <p className="empty">
                      {search
                        ? "No matches. Try a different search."
                        : "No " + sections[kind][0].toLowerCase() + " yet."}
                    </p>
                  )}
                  {visible.map((i) => (
                    <article key={i.id}>
                      <div className="row spread">
                        <strong>{i.title}</strong>
                        <time>{date(i.created)}</time>
                      </div>
                      {i.questions?.map((q, j) => (
                        <p key={j} className="copy">
                          <b>{question(q).label}</b>{" "}
                          {i.answers && (i.answers[j] || "Skipped")}
                        </p>
                      ))}
                      {i.text && <p className="copy">{i.text}</p>}
                      <div className="row">
                        {(kind === "form" || kind === "response") && (
                          <button
                            className="outline"
                            disabled={busy}
                            onClick={() => {
                              inspect(kind === "form" ? i.id : groupId(i));
                              run();
                            }}
                          >
                            Review data
                          </button>
                        )}
                        {kind === "form" && i.published && (
                          <LiveLink id={i.id} />
                        )}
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
                            <small>Draft</small>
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
                            confirm("Permanently delete " + i.title + "?") &&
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
const liveId = new URLSearchParams(location.search).get("live");
createRoot(document.getElementById("root")).render(
  location.pathname === "/admin" ? (
    liveId ? (
      <Live id={liveId} />
    ) : (
      <Admin />
    )
  ) : (
    <Public />
  ),
);
