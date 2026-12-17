import React, { useEffect, useRef, useState } from "react";
import { Fa } from "./Icons.jsx";
import "./files.css";

async function pdfPreview(url, canvas, signal) {
  const [pdf, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  if (signal.aborted) return;
  pdf.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdf.getDocument({ url, isEvalSupported: false });
  const stop = () => task.destroy();
  signal.addEventListener("abort", stop, { once: true });
  try {
    const doc = await task.promise,
      page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: Math.min(3, 1400 / Math.max(base.width, base.height)),
    });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport })
      .promise;
  } finally {
    signal.removeEventListener("abort", stop);
    if (!signal.aborted) await task.destroy();
  }
}

function Preview({ file, large = false }) {
  const host = useRef(),
    canvas = useRef(),
    [text, set] = useState(""),
    [failed, fail] = useState(false);
  const ext = file.title.split(".").pop().toLowerCase();
  const pdf = ext === "pdf",
    plain = /^(txt|md|csv|json|log|tsv|xml|yaml|yml)$/.test(ext);
  useEffect(() => {
    const controller = new AbortController(),
      signal = controller.signal;
    if (!pdf && !plain) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        const load = pdf
          ? pdfPreview(file.url, canvas.current, signal)
          : fetch(file.url, { signal, headers: { Range: "bytes=0-32767" } })
              .then((r) => {
                if (!r.ok) throw Error();
                return r.text();
              })
              .then(set);
        load.catch(() => {
          if (!signal.aborted) fail(true);
        });
      },
      { rootMargin: "150px" },
    );
    observer.observe(host.current);
    return () => {
      observer.disconnect();
      controller.abort();
    };
  }, [file.url]);
  const points = file.polygons?.flat();
  return (
    <div ref={host} className={"filePreview" + (large ? " enlarged" : "")}>
      {points ? (
        <svg
          style={{ width: "100%", height: "100%" }}
          viewBox={[
            -1,
            -1,
            2 + Math.max(...points.map((p) => p[0])),
            2 + Math.max(...points.map((p) => p[1])),
          ].join(" ")}
          aria-label="Building floorplan"
        >
          {file.polygons.map((poly, i) => (
            <polygon
              key={i}
              points={poly.join(" ")}
              stroke="#074735"
              strokeWidth=".45"
              fill={i ? "#bae2d4" : "#eee5d8"}
            />
          ))}
        </svg>
      ) : failed ? (
        <span>Preview unavailable</span>
      ) : !file.library || /^(png|jpe?g|webp|gif)$/.test(ext) ? (
        <img alt="" loading="lazy" src={file.url} onError={() => fail(true)} />
      ) : pdf ? (
        <canvas ref={canvas} aria-label="PDF first page" />
      ) : plain ? (
        <pre>{text}</pre>
      ) : (
        <span>
          <Fa name="file" /> {ext.slice(0, 10).toUpperCase()}
          {large ? " · Download to open" : ""}
        </span>
      )}
    </div>
  );
}
function Detail({ file }) {
  return (
    <div className="fileDetail">
      <Preview file={file} large />
      <strong>{file.title}</strong>
      <small>
        {file.owner}
        {file.created
          ? " · " + new Date(file.created).toLocaleDateString()
          : ""}
        {file.size ? " · " + Math.ceil(file.size / 1024) + " KB" : ""}
      </small>
      {file.locations.map((path) => (
        <p key={path}>{path}</p>
      ))}
      <a href={file.url} download={file.title}>
        Download
      </a>
    </div>
  );
}
function Viewer({ file, close }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      className="fileViewer"
      ref={ref}
      onClose={close}
      aria-label="File preview"
    >
      <button className="outline" onClick={() => ref.current.close()}>
        Close
      </button>
      <Detail file={file} />
    </dialog>
  );
}
export function Files({ items, api, upload, remove }) {
  const [all, tab] = useState(false),
    [site, set] = useState(null),
    [mode, view] = useState(() => localStorage.getItem("fileView") || "Grid"),
    [query, search] = useState(""),
    [folder, group] = useState(""),
    [selected, pick] = useState(""),
    [error, warn] = useState(false);
  useEffect(() => {
    if (!all) return;
    let active = true;
    warn(false);
    set(null);
    api("admin/site-files")
      .then((rows) => active && set(rows))
      .catch(() => active && warn(true));
    return () => {
      active = false;
    };
  }, [all, items]);
  const library = items
    .filter((i) => i.kind === "file")
    .map((i) => ({
      ...i,
      library: true,
      locations: ["Library / " + i.text],
      owner: "Coordinator",
      url: "/api/admin/file/" + i.id,
    }));
  const files = all ? [...library, ...(site || [])] : library;
  const groups = (f) =>
    f.locations.map((path) => (all ? path.split(" / ")[0] : f.text));
  const folders = [...new Set(files.flatMap(groups))].sort();
  const visible = files.filter(
    (f) =>
      (!folder || groups(f).includes(folder)) &&
      [f.title, f.owner, ...f.locations]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const current = visible.find((f) => f.id === selected);
  return (
    <div className="fileBrowser">
      <div className="row spread">
        <h2>Files</h2>
        <button onClick={upload}>
          <Fa name="plus" />
          Upload file
        </button>
      </div>
      <div className="fileModes">
        {["Library", "All site files"].map((name, i) => (
          <button
            className="outline"
            key={name}
            aria-pressed={all === !!i}
            onClick={() => {
              tab(!!i);
              group("");
              search("");
              pick("");
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="fileFilters">
        <input
          type="search"
          placeholder="Search files and locations"
          aria-label="Search"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="File location"
          value={folder}
          onChange={(e) => group(e.target.value)}
        >
          <option value="">All locations</option>
          {folders.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <div>
          {["Grid", "Columns", "List"].map((m) => (
            <button
              key={m}
              className="outline"
              aria-pressed={mode === m}
              onClick={() => {
                view(m);
                pick("");
                localStorage.setItem("fileView", m);
              }}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      {all && error ? (
        <p role="alert">
          Unable to load site images. Reopen this tab to retry.
        </p>
      ) : all && !site ? (
        <p>Loading files…</p>
      ) : !visible.length ? (
        <p>No files in this view.</p>
      ) : (
        <div className={"fileLayout " + mode}>
          <div className="fileRows">
            {visible.map((f) => (
              <article key={f.id} data-current={current === f}>
                <button
                  className="filePick"
                  onClick={() => pick(f.id)}
                  aria-label={"Preview " + f.title}
                >
                  {mode !== "Columns" && <Preview file={f} />}
                  <span>
                    <strong>{f.title}</strong>
                    <small>
                      {f.locations[0]}
                      {f.locations.length > 1
                        ? " +" + (f.locations.length - 1)
                        : ""}
                    </small>
                  </span>
                </button>
                <div className="fileActions">
                  <a href={f.url} download={f.title}>
                    Download
                  </a>
                  {f.library && (
                    <button className="outline" onClick={() => remove(f)}>
                      Delete
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
          {mode === "Columns" ? (
            <Detail
              key={(current || visible[0]).id}
              file={current || visible[0]}
            />
          ) : (
            current && (
              <Viewer key={current.id} file={current} close={() => pick("")} />
            )
          )}
        </div>
      )}
    </div>
  );
}
