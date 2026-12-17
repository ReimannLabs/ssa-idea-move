import { Color, FontSize, LineHeight } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Image from "@tiptap/extension-image";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { Picture } from "./Studio.jsx";
import React, { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TextStyle, FontFamily } from "@tiptap/extension-text-style";
import { Fa } from "./Icons.jsx";
const installed = new Map();
async function install(name, readOnly) {
  const key = String(readOnly) + name;
  if (!installed.has(key)) {
    const face = new FontFace(
      name,
      (readOnly ? 'url("/api/doc-font/' : 'url("/api/admin/fonts/') +
        encodeURIComponent(name) +
        '")',
    );
    installed.set(
      key,
      face
        .load()
        .then((loaded) => document.fonts.add(loaded))
        .catch((e) => {
          installed.delete(key);
          throw e;
        }),
    );
  }
  return installed.get(key);
}
export default function Document({ item, readOnly = false }) {
  const [find, searchFor] = useState(""),
    [replacement, replace] = useState(""),
    [panel, tools] = useState("");

  const initial = React.useMemo(() => {
    const root = structuredClone(item.content);
    function clean(n) {
      if (n?.type === "image") {
        const path = n.attrs?.src || "";
        n.attrs = {
          ...n.attrs,
          src: /^\/api\/admin\/media\/[a-f0-9-]{36}$/.test(path)
            ? readOnly
              ? path.replace("/admin/", "/")
              : path
            : "",
        };
      }
      n?.content?.forEach(clean);
    }
    clean(root);
    return root;
  }, [item]);

  const [fonts, set] = useState([]),
    [status, tell] = useState(""),
    [content, update] = useState(item.content),
    [search, query] = useState("");
  const editor = useEditor({
    editable: !readOnly,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        link: { openOnClick: readOnly, defaultProtocol: "https" },
      }),
      TextStyle,
      FontFamily,
      Color,
      FontSize,
      LineHeight,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Highlight.configure({ multicolor: true }),
      Subscript,
      Superscript,
      TableKit,
      TaskList,
      TaskItem.configure({ nested: true }),
      Image,
    ],
    injectCSS: false,
    content: initial || "",
    editorProps: {
      handleKeyDown(view, event) {
        if (
          !readOnly &&
          (event.ctrlKey || event.metaKey) &&
          event.key.toLowerCase() === "s"
        ) {
          event.preventDefault();
          view.dom.closest("form")?.requestSubmit();
          return true;
        }
        return false;
      },
      attributes: { "aria-label": "Document body", role: "textbox" },
    },
    onUpdate: ({ editor }) => update(editor.getJSON()),
  });
  useEffect(() => {
    (readOnly
      ? Promise.resolve([])
      : fetch("/api/admin/fonts").then((r) => r.json())
    )
      .then((names) => {
        if (!Array.isArray(names)) throw Error();
        set(names);
        const used = new Set();
        function load(n) {
          n?.marks?.forEach((m) => {
            const f = m.attrs?.fontFamily;
            if (f && (readOnly || names.includes(f))) used.add(f);
          });
          n?.content?.forEach(load);
        }
        load(item.content);
        Promise.all([...used].map((n) => install(n, readOnly))).catch(() =>
          tell("A saved font could not be loaded."),
        );
      })
      .catch(() => tell("Could not load font catalog."));
  }, []);
  if (!editor) return <p>Opening document…</p>;

  const print = (
    <button type="button" className="outline" onClick={() => window.print()}>
      <Fa name="print" /> Print
    </button>
  );
  if (readOnly)
    return (
      <>
        {print}
        <EditorContent editor={editor} />
      </>
    );
  function cmd(action, arg) {
    editor.chain().focus()[action](arg).run();
  }
  function tool(icon, label, action, arg, active) {
    return (
      <button
        key={label}
        type="button"
        aria-label={label}
        title={label}
        className={active && editor.isActive(active) ? "" : "outline"}
        onClick={() => cmd(action, arg)}
      >
        <Fa name={icon} />
      </button>
    );
  }
  function match(all = false) {
    if (!find) return;
    const matches = [];
    editor.state.doc.descendants((node, pos) => {
      if (!node.isText) return;
      let i = node.text.indexOf(find);
      while (i >= 0) {
        matches.push({ from: pos + i, to: pos + i + find.length });
        i = node.text.indexOf(find, i + find.length);
      }
    });
    if (!matches.length) return tell("No matches");
    if (!all)
      return cmd(
        "setTextSelection",
        matches.find((m) => m.from >= editor.state.selection.to) || matches[0],
      );
    const tr = editor.state.tr;
    for (const { from, to } of matches.reverse())
      tr.insertText(replacement, from, to);
    editor.view.dispatch(tr);
    tell("Replaced " + matches.length);
  }
  return (
    <div className="writer">
      <input
        type="hidden"
        name="content"
        value={JSON.stringify(content || editor.getJSON())}
      />
      <div className="ribbon">
        <div className="blockTools">
          {tool("rotate-left", "Undo", "undo")}
          {tool("rotate-right", "Redo", "redo")}
          {print}
          <select
            aria-label="Paragraph style"
            value={editor.getAttributes("heading").level || 0}
            onChange={(e) =>
              +e.target.value
                ? cmd("setHeading", { level: +e.target.value })
                : cmd("setParagraph")
            }
          >
            <option value="0">Normal text</option>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                Heading {n}
              </option>
            ))}
          </select>
          <select
            aria-label="Font size"
            value={editor.getAttributes("textStyle").fontSize || ""}
            onChange={(e) =>
              e.target.value
                ? cmd("setFontSize", e.target.value)
                : cmd("unsetFontSize")
            }
          >
            <option value="">Size</option>
            {[8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72].map(
              (n) => (
                <option key={n} value={n + "pt"}>
                  {n}
                </option>
              ),
            )}
          </select>
          <select
            aria-label="Line spacing"
            onChange={(e) => cmd("setLineHeight", e.target.value)}
            defaultValue=""
          >
            <option disabled value="">
              Spacing
            </option>
            {[1, 1.15, 1.5, 2, 2.5].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <input
            type="color"
            aria-label="Text color"
            onChange={(e) => cmd("setColor", e.target.value)}
          />
          <input
            type="color"
            aria-label="Highlight color"
            defaultValue="#fff29a"
            onChange={(e) => cmd("setHighlight", { color: e.target.value })}
          />
          {["Find", "Image", "Table"].map((p) => (
            <button
              type="button"
              key={p}
              className={panel === p ? "" : "outline"}
              onClick={() => tools(panel === p ? "" : p)}
            >
              {p}
            </button>
          ))}
        </div>
        <div className="blockTools">
          <div className="fontTools">
            <input
              type="search"
              placeholder="Search Google Fonts"
              aria-label="Search Google Fonts"
              value={search}
              onChange={(e) => query(e.target.value)}
            />
            <select
              aria-label="Apply font"
              value=""
              onChange={async (e) => {
                const name = e.target.value;
                if (!name) return;
                if (name === "default") {
                  editor.chain().focus().unsetFontFamily().run();
                  return;
                }
                tell("Loading " + name + "…");
                try {
                  await install(name);
                  editor.chain().focus().setFontFamily(name).run();
                  tell(name);
                } catch {
                  tell(
                    "Could not load " + name + ". Check server connectivity.",
                  );
                }
              }}
            >
              <option value="">Apply font</option>
              <option value="default">Default</option>
              {fonts
                .filter((n) => n.toLowerCase().includes(search.toLowerCase()))
                .map((n) => (
                  <option key={n}>{n}</option>
                ))}
            </select>
          </div>

          {[
            "bold",
            "italic",
            "underline",
            "strike",
            "superscript",
            "subscript",
            "code",
          ].map((a) =>
            tool(
              a === "strike" ? "strikethrough" : a,
              a[0].toUpperCase() + a.slice(1),
              "toggle" + a[0].toUpperCase() + a.slice(1),
              undefined,
              a,
            ),
          )}
          {["left", "center", "right", "justify"].map((a) =>
            tool("align-" + a, "Align " + a, "setTextAlign", a),
          )}
          {tool("list-ul", "Bullets", "toggleBulletList", null, "bulletList")}
          {tool(
            "list-ol",
            "Numbered list",
            "toggleOrderedList",
            null,
            "orderedList",
          )}
          {tool("list-check", "Checklist", "toggleTaskList", null, "taskList")}
          {tool(
            "indent",
            "Indent list",
            "sinkListItem",
            editor.isActive("taskItem") ? "taskItem" : "listItem",
          )}
          {tool(
            "outdent",
            "Outdent list",
            "liftListItem",
            editor.isActive("taskItem") ? "taskItem" : "listItem",
          )}
          {tool("quote-left", "Quote", "toggleBlockquote", null, "blockquote")}
          {tool("minus", "Divider", "setHorizontalRule")}
          <button
            type="button"
            className="outline"
            title="Link"
            aria-label="Link"
            onClick={() => {
              const href = prompt(
                "Link URL (clear to remove)",
                editor.getAttributes("link").href || "https://",
              );
              if (href === null) return;
              if (!href) cmd("unsetLink");
              else if (/^https?:\/\//i.test(href)) cmd("setLink", { href });
              else tell("Use an http or https URL.");
            }}
          >
            <Fa name="link" />
          </button>
          <button
            type="button"
            className="outline"
            title="Clear formatting"
            aria-label="Clear formatting"
            onClick={() =>
              editor.chain().focus().unsetAllMarks().clearNodes().run()
            }
          >
            <Fa name="eraser" />
          </button>
        </div>
        {panel === "Find" && (
          <div className="blockTools">
            <input
              aria-label="Find text"
              placeholder="Find text"
              value={find}
              onChange={(e) => searchFor(e.target.value)}
            />
            <input
              aria-label="Replace with"
              placeholder="Replace with"
              value={replacement}
              onChange={(e) => replace(e.target.value)}
            />
            <button type="button" onClick={() => match()}>
              Next match
            </button>
            <button type="button" onClick={() => match(true)}>
              Replace all
            </button>
          </div>
        )}
        {panel === "Image" && (
          <Picture
            title="Document image"
            onChange={(id) => {
              cmd("setImage", { src: "/api/admin/media/" + id });
              tools("");
            }}
          />
        )}
        {panel === "Table" && (
          <div className="blockTools">
            {Object.entries({
              insertTable: "Insert table",
              addColumnAfter: "Add column",
              addRowAfter: "Add row",
              deleteColumn: "Delete column",
              deleteRow: "Delete row",
              deleteTable: "Remove table",
            }).map(([action, label]) => (
              <button
                type="button"
                key={action}
                className="outline"
                onClick={() => cmd(action)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="row spread">
        <small>
          {editor.getText().trim().split(/\s+/).filter(Boolean).length} words ·{" "}
          {editor.getText().length} characters
        </small>
        <small role="status">{status}</small>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
