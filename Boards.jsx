import React, { useEffect, useState } from "react";
import { Fa } from "./Icons.jsx";
const standard = ["To do", "In progress", "Done"];
function Photo({ photo, privateView = false }) {
  const [preview, set] = useState("");
  useEffect(() => {
    if (!photo.file) return;
    const url = URL.createObjectURL(photo.file);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [photo.file]);
  const url = photo.file
    ? preview
    : "/api/" + (privateView ? "admin/" : "") + "photo/" + photo.id;
  return url ? (
    <a href={url} target="_blank" rel="noopener">
      <img loading="lazy" src={url} alt={photo.caption || "Project photo"} />
    </a>
  ) : null;
}
export function PublicProjects({ projects }) {
  return (
    <>
      <h1>Move projects</h1>
      {projects.map((project) => (
        <section key={project.id} className="publishedProject">
          <h2>{project.title}</h2>
          {project.boards.map((b, i) => (
            <div key={i}>
              <h3>{b.name}</h3>
              {b.tasks.map((task, j) => (
                <div key={j} className="row spread publicTask">
                  <span>{task.title}</span>
                  <small>{(b.columns || standard)[task.status]}</small>
                </div>
              ))}
              <div className="gallery">
                {b.photos.map((photo) => (
                  <figure key={photo.id}>
                    <Photo photo={photo} />
                    <figcaption>{photo.caption}</figcaption>
                  </figure>
                ))}
              </div>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
export function projectForm(edit, boards, v) {
  const data = new FormData();
  if (edit.id) data.append("id", edit.id);
  data.append("title", v.title);
  data.append("text", v.text);
  data.append("pins", JSON.stringify(v.pins || []));
  let index = 0;
  data.append(
    "boards",
    JSON.stringify(
      boards.map((b) => ({
        ...b,
        photos: b.photos.map((photo) => {
          if (!photo.file) return photo;
          data.append("photos", photo.file);
          return { id: "upload:" + index++, caption: photo.caption };
        }),
      })),
    ),
  );
  if (index > 6) throw Error("Save up to six new photos at a time.");
  return data;
}
export function Boards({ boards, set, initial = 0, expanded, expand, busy }) {
  const [active, select] = useState(initial);
  const [editing, edit] = useState(null);
  const b = boards[active];
  const lanes = b?.columns || standard;
  function dropColumn(i) {
    const count = b.tasks.filter((t) => t.status === i).length;
    if (
      count &&
      !confirm(
        "Move " +
          count +
          " tasks to the first remaining column and remove this column?",
      )
    )
      return;
    patch({
      columns: lanes.filter((_, j) => i !== j),
      tasks: b.tasks.map((t) => ({
        ...t,
        status: t.status === i ? 0 : t.status > i ? t.status - 1 : t.status,
      })),
    });
  }
  function switchTo(i) {
    select(i);
    edit(null);
  }
  function patch(fields) {
    set(
      boards.map((board, i) =>
        i === active ? { ...board, ...fields } : board,
      ),
    );
  }
  function task(i, fields) {
    patch({
      tasks: b.tasks.map((t, j) => (i === j ? { ...t, ...fields } : t)),
    });
  }
  function add(status) {
    edit(b.tasks.length);
    patch({
      tasks: [
        ...b.tasks,
        { title: "", detail: "", due: "", assignee: "", status },
      ],
    });
  }
  return (
    <div className={"boardEdit" + (expanded ? " boardWindow" : "")}>
      <div className="row spread">
        <h3>Boards</h3>
        <div className="blockTools">
          {expanded && <button disabled={busy}>Save project</button>}
          <button
            type="button"
            className="outline"
            onClick={() => expand(!expanded)}
          >
            <Fa name={expanded ? "compress" : "expand"} />
            {expanded ? "Back to project" : "Full screen"}
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            switchTo(boards.length);
            set([
              ...boards,
              { name: "Board " + (boards.length + 1), tasks: [], photos: [] },
            ]);
          }}
        >
          <Fa name="plus" />
          Add board
        </button>
      </div>
      <div className="row boardTabs">
        {boards.map((board, i) => (
          <button
            type="button"
            key={i}
            className={active === i ? "" : "outline"}
            onClick={() => switchTo(i)}
          >
            {board.pinned && <Fa name="thumbtack" />}
            {board.name || "Untitled"}
          </button>
        ))}
      </div>
      {b && (
        <>
          <label>
            Board name
            <input
              required
              maxLength={160}
              value={b.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
          </label>
          <div className="row spread">
            <label>
              <input
                type="checkbox"
                checked={!!b.pinned}
                onChange={(e) => patch({ pinned: e.target.checked })}
              />{" "}
              Pin board to project
            </label>
            <button
              type="button"
              className="outline"
              disabled={lanes.length >= 24}
              onClick={() =>
                patch({ columns: [...lanes, "Column " + (lanes.length + 1)] })
              }
            >
              Add column
            </button>
          </div>
          <div className="lanes">
            {lanes.map((lane, status) => (
              <section
                key={status}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("application/x-task");
                  if (id) task(Number(id), { status });
                }}
              >
                <div className="row">
                  <input
                    className="colTitle"
                    aria-label={"Column " + (status + 1)}
                    maxLength={60}
                    required
                    value={lane}
                    onChange={(e) =>
                      patch({
                        columns: lanes.map((x, k) =>
                          k === status ? e.target.value : x,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    aria-label={"Remove column " + (status + 1)}
                    disabled={lanes.length === 1}
                    className="outline"
                    onClick={() => dropColumn(status)}
                  >
                    <Fa name="xmark" />
                  </button>
                </div>
                {b.tasks.map(
                  (t, i) =>
                    t.status === status && (
                      <div
                        key={i}
                        className="task"
                        draggable
                        onDragStart={(e) =>
                          e.dataTransfer.setData(
                            "application/x-task",
                            String(i),
                          )
                        }
                      >
                        <button
                          type="button"
                          className="outline"
                          onClick={() => edit(i)}
                        >
                          {t.title || "New task"}
                        </button>
                        <p>{[t.assignee, t.due].filter(Boolean).join(" · ")}</p>
                        <select
                          aria-label={"Status of " + t.title}
                          value={status}
                          onChange={(e) =>
                            task(i, { status: Number(e.target.value) })
                          }
                        >
                          {lanes.map((x, j) => (
                            <option value={j} key={x}>
                              {x}
                            </option>
                          ))}
                        </select>
                      </div>
                    ),
                )}
                <button
                  type="button"
                  className="outline"
                  onClick={() => add(status)}
                >
                  <Fa name="plus" />
                  Add task
                </button>
              </section>
            ))}
          </div>
          {b.tasks[editing] && (
            <fieldset>
              <legend>Task details</legend>
              {Object.entries({
                title: "Task title",
                detail: "Private notes",
                assignee: "Assigned to",
                due: "Due date",
              }).map(([key, label]) => {
                const props = {
                  value: b.tasks[editing][key],
                  onChange: (e) => task(editing, { [key]: e.target.value }),
                };
                return (
                  <label key={key}>
                    {label}
                    {key === "detail" ? (
                      <textarea maxLength={5000} {...props} />
                    ) : (
                      <input
                        type={key === "due" ? "date" : "text"}
                        required={key === "title"}
                        maxLength={key === "title" ? 160 : 100}
                        {...props}
                      />
                    )}
                  </label>
                );
              })}
              <div className="row">
                <button type="button" onClick={() => edit(null)}>
                  Close details
                </button>
                <button
                  type="button"
                  className="outline"
                  onClick={() => {
                    if (confirm("Remove task on save?")) {
                      patch({ tasks: b.tasks.filter((_, j) => editing !== j) });
                      edit(null);
                    }
                  }}
                >
                  Remove task
                </button>
              </div>
            </fieldset>
          )}
          <label>
            Board gallery · JPEG, PNG or WebP, up to 5 MB each
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => {
                const files = Array.from(e.target.files);
                e.target.value = "";
                if (files.some((f) => f.size > 5 * 1024 * 1024))
                  return alert("Each image must be at most 5 MB.");
                patch({
                  photos: [
                    ...b.photos,
                    ...files.map((file) => ({
                      file,
                      caption: "",
                      id: Math.random().toString(36).slice(2),
                    })),
                  ],
                });
              }}
            />
          </label>
          <div className="gallery">
            {b.photos.map((photo, i) => (
              <figure key={photo.id}>
                <Photo photo={photo} privateView />
                <input
                  aria-label="Photo caption"
                  placeholder="Caption"
                  maxLength={300}
                  value={photo.caption}
                  onChange={(e) =>
                    patch({
                      photos: b.photos.map((p, j) =>
                        j === i ? { ...p, caption: e.target.value } : p,
                      ),
                    })
                  }
                />
                <button
                  type="button"
                  className="outline"
                  onClick={() =>
                    patch({ photos: b.photos.filter((_, j) => j !== i) })
                  }
                >
                  Remove photo
                </button>
              </figure>
            ))}
          </div>
          <fieldset>
            <legend>Public project page</legend>
            <p>
              Sharing either section publishes the project title and board name.
              Notes, assignments and dates stay private.
            </p>
            <label>
              <input
                type="checkbox"
                checked={!!b.shareTasks}
                onChange={(e) => patch({ shareTasks: e.target.checked })}
              />{" "}
              Publish task titles and statuses
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!b.sharePhotos}
                onChange={(e) => patch({ sharePhotos: e.target.checked })}
              />{" "}
              Publish this gallery and captions
            </label>
          </fieldset>
          <button
            type="button"
            className="outline"
            onClick={() => {
              if (
                confirm("Remove this board and its tasks and photos on save?")
              ) {
                set(boards.filter((_, i) => i !== active));
                switchTo(0);
              }
            }}
          >
            Remove board
          </button>
        </>
      )}
    </div>
  );
}
