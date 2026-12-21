import { createPortal } from "react-dom";
import { MediaPath } from "./Fields.jsx";
import { Support } from "./Support.jsx";
import { Files as FileBrowser } from "./Files.jsx";
import { Lab } from "./Lab.jsx";
import { Accounts, Community, MemberHome, Floorplans } from "./Members.jsx";
import { recordVisit, Policy, Gallery, Usage } from "./Portal.jsx";
import {
  useLayout,
  defaults,
  Site,
  Author,
  Grid,
  PageBuilder,
  Picture,
  Toasts,
  upload as transfer,
} from "./Studio.jsx";

import { Boards, PublicProjects, projectForm } from "./Boards.jsx";
import {
  ChoiceEditor,
  ChoiceRow,
  VisualPicker,
  SurveyVisual,
  Answer,
  Settings,
  schema,
} from "./Fields.jsx";
import { Fa, Picker } from "./Icons.jsx";
import { validQuestion, validAnswer } from "./questions.js";
import { Review, LiveLink, Live, groupId } from "./SurveyReview.jsx";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/roboto";
import "@fontsource-variable/roboto-slab";
import "./style.css";
import "./studio.css";
import "./layout.css";
import "./editor.css";
import {
  Pause,
  Play,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Search,
  ArrowRight,
  ArrowLeft,
  MessageSquarePlus,
  LockKeyhole,
  School,
  Users,
  GraduationCap,
  MapPin,
  ClipboardList,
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
} from "./Icons.jsx";

const Document = React.lazy(() => import("./Document.jsx"));
async function api(path, body, method) {
  const file = body instanceof FormData;
  if (file && [...body.values()].some((x) => x instanceof File))
    return transfer(path, body);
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
const feedback = {
  id: "feedback",
  title: "Feedback on the move",
  text: "What would help you work on projects in the new classrooms?",
  questions: ["Your feedback"],
};
const date = (t) =>
  new Date(t).toLocaleDateString("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
function Header({ path, projects, pages, docs }) {
  const active = path.startsWith("/updates/")
    ? "/updates"
    : path.startsWith("/survey/")
      ? "/surveys"
      : path;
  return (
    <header>
      <div className="wrap bar">
        <a className="logo" href="/">
          <img src="/idea.webp" alt="DCE Idea School" />
        </a>
        <nav>
          {[
            ["/", "Home"],
            ["/updates", "Updates"],
            ["/surveys", "Surveys"],
            ["/designs", "Space proposals"],
            ...(docs.length ? [["/documents", "Documents"]] : []),
            ...pages
              .filter((p) => p.header)
              .map((p) => ["/page/" + p.id, p.title]),
            ...(projects.length ? [["/projects", "Projects"]] : []),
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
    const published = i.publishedAt || i.created;
    const stamp = published && new Date(published);
    const options = { timeZone: "America/Chicago" };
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
        {stamp ? (
          <time
            className="publication"
            dateTime={stamp.toISOString()}
            title={stamp.toLocaleDateString("en-US", {
              ...options,
              dateStyle: "long",
            })}
          >
            <span className="tile">
              <span>
                {stamp.toLocaleDateString("en-US", {
                  ...options,
                  month: "short",
                })}
              </span>
              <b>
                {stamp.toLocaleDateString("en-US", {
                  ...options,
                  day: "numeric",
                })}
              </b>
            </span>
            Published on
          </time>
        ) : (
          <span className="tile">
            <ClipboardList size={25} />
          </span>
        )}
        <div>
          <h3>{i.title}</h3>
          <p>{i.text.split("\n")[0]}</p>
        </div>
        <ChevronRight />
      </a>
    );
  });
}
function Facts({ facts = defaults }) {
  if (!facts.length) return null;
  return (
    <aside>
      <h2>Move at a glance</h2>
      {facts.map(([k, v], i) => {
        const Icon = [MapPin, School, Users, GraduationCap][i] || School;
        return (
          <div className="fact" key={i}>
            <Icon />
            {k}
            <strong>{v}</strong>
          </div>
        );
      })}
    </aside>
  );
}
function LoginPhotos() {
  const [photos, set] = useState([]);
  useEffect(() => {
    api("login-photos")
      .then(set)
      .catch(() => set([]));
  }, []);
  return <Slideshow login photos={photos} />;
}
function Slideshow({ login = false, photos = [] }) {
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
    if (paused || photos.length < 2) return;
    let timer;
    function schedule() {
      clearInterval(timer);
      if (!document.hidden)
        timer = setInterval(
          () => show((i) => (i + 1) % photos.length),
          login ? 2000 : 6000,
        );
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [paused, photos.length, login]);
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
          src={"/api/media/" + url}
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
function AnswerControls({ q, field }) {
  return ["grid", "multi", "scale", "rank"].includes(q.type) ? (
    <Answer
      q={q}
      value={field.value}
      change={(value) => field.onChange({ target: { value } })}
    />
  ) : q.type === "choice" ? (
    q.options.split("\n").map((v) => (
      <ChoiceRow key={v} q={q} label={v} selected={field.value === v}>
        <input
          {...field}
          type="radio"
          name="answer"
          value={v}
          checked={field.value === v}
        />{" "}
      </ChoiceRow>
    ))
  ) : q.type === "short" ? (
    <input {...field} aria-label={q.label} maxLength={300} />
  ) : (
    <textarea {...field} aria-label={q.label} maxLength={3000} />
  );
}
function Trial({ item, close }) {
  const ref = React.useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      aria-label="Survey preview"
      className="trial"
      onCancel={close}
      onSubmit={(e) => e.stopPropagation()}
    >
      <div className="row spread">
        <strong>Preview · Answers won’t be saved</strong>
        <button type="button" className="outline" onClick={close}>
          Back to editor
        </button>
      </div>
      <Survey item={item} preview />
    </dialog>,
    document.body,
  );
}
function Builder({ initial, locked, cover }) {
  const [trial, preview] = useState(null),
    [error, warn] = useState("");
  function test(e) {
    const form = e.currentTarget.form;
    const questions = rows.map(schema);
    const invalid = questions.findIndex((q) => !validQuestion(q));
    if (invalid >= 0)
      return warn(
        "Check question " +
          (invalid + 1) +
          ". Enter the prompt, distinct choices and valid limits for the selected format.",
      );
    warn("");
    preview({
      questions,
      title: form.elements.title.value || "Untitled survey",
      text: form.elements.text.value,
      banner,
      requiresCode: protect,
    });
  }
  const [banner, image] = useState(cover);
  const [protect, toggle] = useState(!!locked);
  const [rows, set] = useState(() => (initial || [""]).map(question));
  const change = (i, patch) =>
    set((current) =>
      current.map((q, j) =>
        i === j
          ? { ...q, ...(typeof patch === "function" ? patch(q) : patch) }
          : q,
      ),
    );
  function move(i, j) {
    const next = rows.slice();
    next.splice(j, 0, ...next.splice(i, 1));
    set(next);
  }
  return (
    <>
      <MediaPath.Provider value="/api/admin/media/">
        <div className="row spread buildBar">
          <strong>{rows.length} of 10 questions</strong>
          <button type="button" onClick={test}>
            <Fa name="eye" />
            Preview survey
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {trial && <Trial item={trial} close={() => preview(null)} />}
        <div className="formOptions">
          <Picture
            title="Survey header image"
            value={banner}
            onChange={image}
          />
          <input type="hidden" name="banner" value={banner || ""} />
          <label>
            <input
              type="checkbox"
              name="protect"
              checked={protect}
              onChange={(e) => toggle(e.target.checked)}
            />{" "}
            Require a four-digit code to submit
          </label>
          {protect && (
            <label>
              {locked ? "Replace code (leave blank to keep it)" : "Survey code"}
              <input
                name="pin"
                autoComplete="off"
                required={!locked}
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
              />
            </label>
          )}
        </div>
        <input
          type="hidden"
          name="schema"
          value={JSON.stringify(rows.map(schema))}
        />
        {rows.map((q, i) => (
          <fieldset key={i}>
            <legend>Question {i + 1}</legend>
            {q.heading && (
              <img
                className="surveyBanner"
                alt=""
                src={"/api/admin/media/" + q.heading}
              />
            )}
            <div className="questionHeader">
              <label>
                Section name (optional)
                <input
                  value={q.section}
                  maxLength={80}
                  onChange={(e) => change(i, { section: e.target.value })}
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
                  <option value="multi">Multiple choice</option>
                  <option value="scale">Number scale</option>
                  <option value="rank">Rank items</option>
                  <option value="grid">Grid</option>
                </select>
              </label>
            </div>{" "}
            <label>
              {q.icon && <Fa name={q.icon} />} Question text
              <input
                placeholder="Ask a question"
                className="questionLine"
                required
                maxLength={300}
                value={q.label}
                onChange={(e) => change(i, { label: e.target.value })}
              />
            </label>
            <textarea
              aria-label="Question description"
              placeholder="Add a description (optional)"
              rows={2}
              maxLength={1500}
              value={q.description || ""}
              onChange={(e) => change(i, { description: e.target.value })}
            />
            <SurveyVisual value={q} />
            <Settings q={q} change={(patch) => change(i, patch)} />
            {!["choice", "multi"].includes(q.type) &&
              validQuestion({ ...schema(q), label: "Sample" }) && (
                <fieldset className="responseSample" disabled inert={true}>
                  <AnswerControls
                    q={schema(q)}
                    field={{
                      value: "",
                      onChange: () => {},
                      placeholder:
                        q.type === "long" ? "Long answer" : "Short answer",
                    }}
                  />
                </fieldset>
              )}
            <div className="questionTools">
              {" "}
              <details>
                <summary>Question images</summary>
                <Picture
                  title="Section heading image"
                  value={q.heading}
                  onChange={(heading) => change(i, { heading })}
                />
                <VisualPicker
                  title="Question image"
                  value={q}
                  onChange={(patch) => change(i, patch)}
                />
              </details>
              <ChoiceEditor q={q} change={(patch) => change(i, patch)} />
              <Picker value={q.icon} onPick={(icon) => change(i, { icon })} />
            </div>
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
      </MediaPath.Provider>
    </>
  );
}
function Survey({ item, preview = false }) {
  const media = React.useContext(MediaPath);
  const [code, setCode] = useState("");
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
    if (!validAnswer(answers[step], q))
      return warn(
        {
          rank: "Reorder the items or confirm the current order.",
          grid: "Choose one answer for every topic.",
          multi: "Check the number of choices.",
        }[q.type] || "Please answer this question.",
      );
    if (!last) return advance(1);
    if (preview) return set(true);
    wait(true);
    try {
      await api("respond", { id: item.id, answers, code });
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
  if (done && preview)
    return (
      <div className="receipt" role="status">
        <h2>Preview complete</h2>
        <p>No answers were submitted.</p>
        <button
          type="button"
          onClick={() => {
            go(0);
            write(item.questions.map(() => ""));
            set(false);
          }}
        >
          Try again
        </button>
      </div>
    );
  return done ? (
    <div className="receipt" role="status">
      <CheckCircle2 size={42} />
      <h1 ref={prompt} tabIndex={-1}>
        Thank you!
      </h1>
      <p>Response submitted.</p>
      <a className="btn" href="/">
        Return home
      </a>
    </div>
  ) : (
    <form className="survey" onSubmit={submit}>
      {item.banner && (
        <img className="surveyBanner" alt="" src={media + item.banner} />
      )}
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
      {q.heading && (
        <img className="surveyBanner" alt="" src={media + q.heading} />
      )}
      <fieldset key={step} className={back ? "prompt reverse" : "prompt"}>
        <legend tabIndex={-1} ref={prompt}>
          {q.icon && <Fa name={q.icon} />} {q.label}
          {!q.required ? " (optional)" : ""}
        </legend>
        {q.description && <p className="copy">{q.description}</p>}
        <SurveyVisual key={step} value={q} />
        <AnswerControls q={q} field={field} />
        {!q.required && answers[step] !== "" && (
          <button
            className="outline"
            type="button"
            onClick={() => field.onChange({ target: { value: "" } })}
          >
            Clear answer
          </button>
        )}
      </fieldset>
      {last && item.requiresCode && !preview && (
        <label>
          Four-digit survey code
          <input
            inputMode="numeric"
            pattern="[0-9]{4}"
            required
            maxLength={4}
            value={code}
            autoComplete="off"
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
      )}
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
              {preview ? "Finish preview" : "Submit response"}
            </>
          ) : (
            <>
              Next
              <ArrowRight />
            </>
          )}
        </button>
      </div>
      {!preview && (
        <p className="privacy">
          <LockKeyhole size={16} />{" "}
          <span>
            Only the move coordinator can read your answers. Leave out names,
            contact details and other personal information.
          </span>
        </p>
      )}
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
  const pages = data?.filter((i) => i.kind === "page") || [],
    site = data?.find((i) => i.kind === "site");
  const docs = data?.filter((i) => i.kind === "document") || [],
    doc = docs.find((d) => path === "/document/" + d.id);
  const custom = pages.find((p) => path === "/page/" + p.id);
  const projects = data?.filter((i) => i.kind === "project") ?? [];
  const updates = data?.filter((i) => i.kind === "update") ?? [];
  const emptyUpdates = data && !updates.length ? <p>No updates yet.</p> : null;
  const surveys = [...(data || []).filter((i) => i.kind === "form"), feedback];
  const item = (path.startsWith("/updates/") ? updates : surveys).find(
    (i) => i.id === path.split("/").pop(),
  );
  return (
    <>
      <Header docs={docs} pages={pages} path={path} projects={projects} />
      <main>
        <ErrorText error={error} />
        {path === "/designs" ? (
          <Gallery />
        ) : path === "/terms" || path === "/privacy" ? (
          <Policy privacy={path === "/privacy"} />
        ) : path === "/documents" ? (
          <section className="page reading">
            <h1>Documents</h1>
            {docs.map((d) => (
              <a className="card" key={d.id} href={"/document/" + d.id}>
                {d.title}
              </a>
            ))}
          </section>
        ) : doc ? (
          <section className="wrap publicDoc">
            <h1>{doc.title}</h1>
            <React.Suspense fallback={<p>Loading…</p>}>
              <Document readOnly item={doc} />
            </React.Suspense>
          </section>
        ) : custom ? (
          <section className="wrap custom">
            <h1>{custom.title}</h1>
            <Grid blocks={custom.blocks} />
          </section>
        ) : path === "/" ? (
          <>
            <section className="hero">
              <Slideshow photos={site?.heroPhotos} />
              <div className="wrap">
                <div className="intro">
                  <h1>We're moving!</h1>
                  <p>
                    Next school year, DCE Idea School will move into five
                    classrooms at a district high school.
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
                  {updates.length > 0 && (
                    <a href="/updates">
                      View all <ArrowRight />
                    </a>
                  )}
                </div>
                {emptyUpdates}
                <Cards items={updates.slice(0, 3)} />
              </section>
              <Facts facts={site?.facts} />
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
            {path === "/projects" ? (
              <PublicProjects projects={projects} />
            ) : path === "/updates" ? (
              <>
                <h1>Move updates</h1>
                {emptyUpdates}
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
                  <div className="row">
                    <Author site={site} />
                    <time className="byline">
                      {date(item.publishedAt || item.created)}
                    </time>
                  </div>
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
        <div className="wrap footerGrid">
          <div>
            <img src="/idea.webp" alt="" />
            <strong>DCE Idea School</strong>SSA Project by Ethan Reimann
          </div>
          <div>
            <strong>Public Pages</strong>
            <a href="/">Home</a>
            <a href="/updates">Updates</a>
            <a href="/surveys">Surveys</a>
            <a href="/designs">Space Proposals</a>
            {pages
              .filter((p) => p.footer)
              .map((p) => (
                <a key={p.id} href={"/page/" + p.id}>
                  {p.title}
                </a>
              ))}
          </div>
          <div>
            <strong>Policies</strong>
            <a href="/terms">Terms of Service</a>
            <a href="/privacy">Privacy Policy</a>
          </div>
          <div>
            <strong>Logins</strong>
            <a href="/admin">Admin login</a>
            <a href="/admin#user">User login</a>
          </div>
        </div>
        <div className="wrap legal">
          This independent website is created and managed by a current D.C.
          Everest Idea School student. It is unaffiliated with D.C. Everest, and
          its content does not represent the district or Idea School. The
          student develops and maintains the site with Idea staff and district
          administrators through the{" "}
          <a href="https://seniorhigh.dce.k12.wi.us/student-life/superintendentstudentdvisory">
            Superintendent Student Advisory Program
          </a>
          .
          <div className="powered">
            Powered by <a href="https://reimannlabs.com">Reimann Labs</a>
          </div>
        </div>
      </footer>
    </>
  );
}
const sections = {
  project: ["Projects", Folder],
  space: ["Floorplans", () => <Fa name="cube" />],
  community: ["Shared spaces", () => <Fa name="people-group" />],
  requests: ["Feature requests", () => <Fa name="lightbulb" />],
  incidents: ["Errors", () => <Fa name="triangle-exclamation" />],
  accounts: ["Accounts", () => <Fa name="user-gear" />],
  meeting: ["Meetings", CalendarDays],
  document: ["Documents", () => <Fa name="file-lines" />],
  page: ["Pages", () => <Fa name="table-cells-large" />],
  site: ["Site settings", () => <Fa name="gear" />],
  file: ["Files", Files],
  update: ["Updates", Newspaper],
  form: ["Surveys", ClipboardList],
  response: ["Responses", Inbox],
};
function Admin() {
  const [surveyView, viewToggle] = useLayout("Survey");
  const [user, identify] = useState(null);
  const [invite, claim] = useState(() =>
    location.hash.match(/^#activate=([a-z0-9._-]+):([a-f0-9]{64})$/),
  );
  const [boards, setBoards] = useState([]);
  const [collapsed, collapse] = useState(
    () =>
      (localStorage.getItem("collapsed") ?? String(innerWidth <= 760)) ===
      "true",
  );
  const [initial, index] = useState(0),
    [expanded, expand] = useState(false);
  function hideMobile() {
    if (innerWidth <= 760) collapse(true);
  }
  function startEdit(i, board = 0, full = false) {
    hideMobile();
    filter("");
    index(board);
    expand(full);
    if (i.kind === "document" || (!i.kind && kind === "document"))
      collapse(true);
    if (i.kind) select(i.kind);
    inspect(null);
    say("");
    warn("");
    setBoards(i.boards || []);
    open(i);
  }

  const [review, inspect] = useState(null);
  const [items, set] = useState(null),
    [kind, select] = useState(
      location.hash === "#experimental"
        ? "lab"
        : location.hash === "#new-space"
          ? "space"
          : "project",
    ),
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
      const identity = await api("session");
      if (identity.admin) {
        set(await api("admin"));
        if (!user && !location.hash && (await api("admin/designs")).length)
          select("space");
      }
      identify(identity);
      open(null);
      say(msg || "");
    } catch (e) {
      if (e.message === "Please sign in.") {
        set(null);
        identify(null);
      } else warn(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (invite) history.replaceState(null, "", "/admin");
    else run();
    const narrow = matchMedia("(max-width:760px)");
    const fold = () => {
      if (narrow.matches) collapse(true);
    };
    fold();
    narrow.addEventListener("change", fold);
    return () => narrow.removeEventListener("change", fold);
  }, []);
  const upload = ["file", "response"].includes(kind),
    publish = ["update", "form", "page", "document"].includes(kind);
  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      v = Object.fromEntries(f);
    run(async () => {
      if (!items) {
        if (invite) {
          if (v.password !== v.repeat) throw Error("Passwords do not match.");
          await api("activate", {
            username: v.username,
            password: v.password,
            invite: invite[2],
          });
          claim(null);
        } else await api("login", v);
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
      if (kind === "document") v.content = JSON.parse(v.content);
      if (kind === "page") v.blocks = JSON.parse(v.blocks);
      if (kind === "project") {
        v.pins = f.getAll("pins");
        await api("admin/project", projectForm(edit, boards, v));
        return "Project saved";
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
  if (user && !user.admin) return <MemberHome user={user} api={api} />;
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
    <main
      className={
        "admin wrap " +
        (items ? "dashboard" : "signIn") +
        (collapsed ? " collapsed" : "")
      }
    >
      <Toasts />
      <div className="bar">
        <button
          className="outline collapse"
          title="Toggle sidebar"
          aria-label="Toggle sidebar"
          aria-expanded={!collapsed}
          onClick={() => {
            localStorage.setItem("collapsed", String(!collapsed));
            collapse(!collapsed);
          }}
        >
          <Fa name="bars" />
        </button>
        <a href="/">
          <img
            className="dashboardLogo"
            src="/idea.webp"
            alt="DCE Idea School"
          />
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
        <>
          <form className="page login" onSubmit={submit}>
            <a href="/">
              <img
                className="loginLogo"
                src="/idea.webp"
                alt="DCE Idea School"
              />
            </a>
            <h2>{invite ? "Set your password" : "Workspace sign in"}</h2>
            <label>
              Username
              <input
                name="username"
                autoComplete="username"
                required={location.hash === "#user"}
                placeholder={location.hash === "#user" ? "Username" : "admin"}
                defaultValue={invite?.[1] || ""}
                readOnly={!!invite}
              />
            </label>
            <label>
              Password
              <input
                autoComplete={invite ? "new-password" : "current-password"}
                minLength={invite ? 12 : undefined}
                maxLength={invite ? 256 : undefined}
                name="password"
                type="password"
                required
              />
            </label>
            <ErrorText error={error} />
            {invite ? (
              <>
                <label>
                  Confirm password
                  <input
                    type="password"
                    name="repeat"
                    autoComplete="new-password"
                    required
                  />
                </label>
                <p>Use at least 12 characters.</p>
              </>
            ) : (
              <p>
                {location.hash === "#user"
                  ? "Enter your planner username."
                  : "Coordinators can leave the username blank."}{" "}
                For first sign-in, use your setup link.
              </p>
            )}
            <button disabled={busy}>
              {invite ? "Set password and sign in" : "Sign in"}
            </button>
          </form>
          <div className="loginPhoto">
            <LoginPhotos />
          </div>
        </>
      ) : (
        <>
          <div className="workspace">
            <nav aria-label="Workspace">
              {Object.entries(sections)
                .filter(([key]) => key !== "response")
                .map(([key, [title, Icon]]) => (
                  <React.Fragment key={key}>
                    <button
                      title={title}
                      aria-current={key === kind ? "page" : undefined}
                      aria-label={title}
                      disabled={busy}
                      className={key === kind ? "" : "outline"}
                      key={key}
                      onClick={() => {
                        history.replaceState(
                          null,
                          "",
                          key === "space" ? "#new-space" : location.pathname,
                        );
                        select(key);
                        hideMobile();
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
                    {key === "requests" &&
                      ["requests", "archive"].includes(kind) && (
                        <div className="subnav">
                          {["requests", "archive"].map((k) => (
                            <button
                              key={k}
                              className="outline"
                              aria-current={kind === k ? "page" : undefined}
                              onClick={() => {
                                select(k);
                                hideMobile();
                              }}
                            >
                              {k === "requests" ? "Open requests" : "Archive"}
                            </button>
                          ))}
                        </div>
                      )}
                    {key === "form" && (
                      <div className="subnav">
                        <button
                          disabled={busy}
                          aria-label="Responses"
                          className="outline"
                          aria-current={
                            kind === "response" ? "page" : undefined
                          }
                          onClick={() => {
                            history.replaceState(null, "", location.pathname);
                            select("response");
                            hideMobile();
                            inspect(null);
                            open(null);
                            filter("");
                            warn("");
                            say("");
                          }}
                        >
                          <Inbox />
                          Responses
                        </button>
                      </div>
                    )}
                    {key === "space" && ["space", "lab"].includes(kind) && (
                      <div className="subnav">
                        <button
                          type="button"
                          className="outline"
                          aria-current={kind === "lab" ? "page" : undefined}
                          onClick={() => {
                            history.replaceState(null, "", "#experimental");
                            select("lab");
                            hideMobile();
                          }}
                        >
                          Floorplan (Experimental)
                        </button>
                      </div>
                    )}
                    {kind === "site" && key === "site" && (
                      <div className="subnav">
                        {Object.entries({
                          authorProfile: "Author profile",
                          slideshows: "Slideshow photos",
                          moveFacts: "Move at a glance",
                          usage: "Usage",
                          versionHistory: "Version history",
                        }).map(([id, label]) => (
                          <button
                            key={id}
                            className="outline"
                            onClick={() => {
                              hideMobile();
                              const target = document.getElementById(id);
                              target?.focus({ preventScroll: true });
                              target?.scrollIntoView({
                                block: "start",
                                behavior: matchMedia(
                                  "(prefers-reduced-motion: reduce)",
                                ).matches
                                  ? "instant"
                                  : "smooth",
                              });
                            }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                    {kind === key &&
                      [
                        "project",
                        "form",
                        "document",
                        "page",
                        "meeting",
                        "update",
                      ].includes(key) && (
                        <div className="subnav">
                          {items
                            .filter((x) => x.kind === key)
                            .map((x) => (
                              <button
                                className="outline"
                                disabled={busy}
                                key={x.id}
                                title={x.title}
                                aria-label={"Open " + x.title}
                                onClick={() => startEdit(x)}
                              >
                                {x.title}
                              </button>
                            ))}
                          {kind === "project" &&
                            edit &&
                            boards.map((x, j) => (
                              <button
                                key={j}
                                className="outline"
                                onClick={() => {
                                  hideMobile();
                                  index(j);
                                  expand(true);
                                }}
                              >
                                <Fa name="table-columns" />
                                {x.name}
                              </button>
                            ))}
                        </div>
                      )}
                  </React.Fragment>
                ))}
            </nav>
            <section>
              <ErrorText error={error} />
              <p role="status">{notice}</p>
              {kind === "site" && <h1>Site settings</h1>}
              {kind === "site" ? (
                <>
                  <Site
                    site={items.find((i) => i.kind === "site")}
                    busy={busy}
                    save={(v) =>
                      run(async () => {
                        await api("admin/save", v);
                        return "Settings saved";
                      })
                    }
                  />
                  <Usage items={items} />
                </>
              ) : ["requests", "archive", "incidents"].includes(kind) ? (
                <Support
                  key={kind}
                  api={api}
                  admin
                  archive={kind === "archive"}
                  errors={kind === "incidents"}
                />
              ) : kind === "accounts" ? (
                <Accounts api={api} />
              ) : kind === "community" ? (
                <Community api={api} admin />
              ) : kind === "lab" ? (
                <Lab api={api} />
              ) : kind === "space" ? (
                <Floorplans api={api} />
              ) : review ? (
                <Review
                  items={items}
                  initial={review}
                  close={() => inspect(null)}
                  busy={busy}
                  refresh={() => run()}
                  remove={(id) =>
                    confirm("Delete this response permanently?") &&
                    run(async () => {
                      await api("admin/" + id, null, "DELETE");
                      return "Response deleted";
                    })
                  }
                />
              ) : edit && kind === "page" ? (
                <PageBuilder
                  key={edit.id || "new"}
                  item={edit}
                  busy={busy}
                  submit={submit}
                  cancel={() => open(null)}
                  error={error}
                />
              ) : edit ? (
                <form
                  className={"page editForm " + kind}
                  key={edit.id || kind}
                  onSubmit={submit}
                >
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
                          placeholder={
                            kind === "form" ? "Survey title" : undefined
                          }
                          name="title"
                          required
                          maxLength={160}
                          defaultValue={edit.title}
                        />
                      </label>
                      {kind === "document" ? (
                        <React.Suspense fallback={<p>Loading editor…</p>}>
                          <Document item={edit} />
                        </React.Suspense>
                      ) : (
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
                            rows={kind === "form" || kind === "project" ? 3 : 8}
                            placeholder={
                              kind === "form"
                                ? "Introduce your survey"
                                : undefined
                            }
                            name="text"
                            required={kind !== "project"}
                            maxLength={30000}
                            defaultValue={edit.text}
                          />
                        </label>
                      )}
                      {kind === "form" && (
                        <Builder
                          initial={edit.questions}
                          cover={edit.banner}
                          locked={edit.requiresCode}
                        />
                      )}
                      {kind === "project" && (
                        <>
                          <details className="pinPanel">
                            <summary>Pin surveys and documents</summary>
                            {items
                              .filter((x) =>
                                ["document", "form"].includes(x.kind),
                              )
                              .map((x) => (
                                <label key={x.id}>
                                  <input
                                    type="checkbox"
                                    value={x.id}
                                    name="pins"
                                    defaultChecked={edit.pins?.includes(x.id)}
                                  />
                                  {x.kind === "form" ? "Survey" : "Document"} ·{" "}
                                  {x.title}
                                </label>
                              ))}
                            {!items.some((x) =>
                              ["document", "form"].includes(x.kind),
                            ) && (
                              <p>Create a survey or document to pin it here.</p>
                            )}
                          </details>
                          <Boards
                            key={initial}
                            initial={initial}
                            expanded={expanded}
                            expand={expand}
                            busy={busy}
                            boards={boards}
                            set={setBoards}
                          />
                        </>
                      )}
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
              ) : kind === "file" ? (
                <FileBrowser
                  items={items}
                  api={api}
                  upload={() => startEdit({})}
                  remove={(i) =>
                    confirm("Permanently delete " + i.title + "?") &&
                    run(async () => {
                      await api("admin/" + i.id, null, "DELETE");
                    })
                  }
                />
              ) : (
                <>
                  <div className="row spread">
                    <h2>
                      {sections[kind][0]}{" "}
                      <span className="count">{visible.length}</span>
                    </h2>
                    {kind === "form" && viewToggle}
                    <button onClick={() => startEdit({})}>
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
                        ? "No matches."
                        : "No " + sections[kind][0].toLowerCase() + " yet."}
                    </p>
                  )}
                  <div
                    className={
                      kind === "form"
                        ? "collection " + surveyView
                        : "passThrough"
                    }
                  >
                    {visible.map((i) => (
                      <article key={i.id}>
                        <div className="row spread">
                          <strong>{i.title}</strong>
                          <time>{date(i.created)}</time>
                        </div>
                        {kind === "form" ? (
                          <p>
                            {i.questions?.length}{" "}
                            {i.questions?.length === 1
                              ? "question"
                              : "questions"}
                          </p>
                        ) : (
                          i.questions?.map((q, j) => (
                            <p key={j} className="copy">
                              <b>{question(q).label}</b>{" "}
                              {i.answers &&
                                (Array.isArray(i.answers[j])
                                  ? i.answers[j].join(", ")
                                  : i.answers[j] || "Skipped")}
                            </p>
                          ))
                        )}
                        {kind === "project" && (
                          <div className="pinBar">
                            {i.boards?.map(
                              (b, j) =>
                                b.pinned && (
                                  <button
                                    className="outline"
                                    key={j}
                                    onClick={() => startEdit(i, j, true)}
                                  >
                                    <Fa name="table-columns" />
                                    {b.name}
                                  </button>
                                ),
                            )}
                            {items
                              .filter(
                                (x) =>
                                  i.pins?.includes(x.id) &&
                                  ["form", "document"].includes(x.kind),
                              )
                              .map((x) => (
                                <button
                                  className="outline"
                                  key={x.id}
                                  onClick={() => startEdit(x)}
                                >
                                  <Fa
                                    name={
                                      x.kind === "form"
                                        ? "clipboard-list"
                                        : "file-lines"
                                    }
                                  />
                                  {x.title}
                                </button>
                              ))}
                          </div>
                        )}
                        {kind === "project" && i.boards?.length > 0 && (
                          <div className="projectBoards">
                            {i.boards.map((b, j) => (
                              <button
                                key={j}
                                className="outline"
                                aria-label={"Open board " + b.name}
                                onClick={() => startEdit(i, j, true)}
                              >
                                <Fa name="table-columns" />
                                <span>{b.name}</span>
                                <small>
                                  {b.tasks.length}{" "}
                                  {b.tasks.length === 1 ? "task" : "tasks"} ·{" "}
                                  {b.photos.length}{" "}
                                  {b.photos.length === 1 ? "photo" : "photos"}
                                </small>
                                <Fa name="expand" />
                              </button>
                            ))}
                            {i.published && (
                              <a href="/projects">Public projects</a>
                            )}
                          </div>
                        )}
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
                                  (kind === "document"
                                    ? "/document/"
                                    : kind === "page"
                                      ? "/page/"
                                      : kind === "form"
                                        ? "/survey/"
                                        : "/updates/") + i.id
                                }
                              >
                                View published page
                              </a>
                            ) : (
                              <small>Draft</small>
                            ))}
                          {!upload && (
                            <button
                              className="outline"
                              onClick={() => startEdit(i)}
                            >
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
                  </div>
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
recordVisit();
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
