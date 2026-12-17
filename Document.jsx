import React, { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TextStyle, FontFamily } from "@tiptap/extension-text-style";
import { Fa } from "./Icons.jsx";
const installed = new Map();
async function install(name) {
  if (!installed.has(name)) {
    const face = new FontFace(
      name,
      'url("/api/admin/fonts/' + encodeURIComponent(name) + '")',
    );
    installed.set(
      name,
      face
        .load()
        .then((loaded) => document.fonts.add(loaded))
        .catch((e) => {
          installed.delete(name);
          throw e;
        }),
    );
  }
  return installed.get(name);
}
export default function Document({ item }) {
  const [fonts, set] = useState([]),
    [status, tell] = useState(""),
    [content, update] = useState(item.content),
    [search, query] = useState("");
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: false }), TextStyle, FontFamily],
    injectCSS: false,
    content: item.content || "",
    editorProps: {
      attributes: { "aria-label": "Document body", role: "textbox" },
    },
    onUpdate: ({ editor }) => update(editor.getJSON()),
  });
  useEffect(() => {
    fetch("/api/admin/fonts")
      .then((r) => r.json())
      .then((names) => {
        if (!Array.isArray(names)) throw Error();
        set(names);
        const used = new Set();
        function load(n) {
          n?.marks?.forEach((m) => {
            const f = m.attrs?.fontFamily;
            if (names.includes(f)) used.add(f);
          });
          n?.content?.forEach(load);
        }
        load(item.content);
        Promise.all([...used].map(install)).catch(() =>
          tell("A saved font could not be loaded."),
        );
      })
      .catch(() => tell("Could not load font catalog."));
  }, []);
  if (!editor) return <p>Opening document…</p>;
  const actions = [
    ["bold", "Bold", "toggleBold"],
    ["italic", "Italic", "toggleItalic"],
    ["underline", "Underline", "toggleUnderline"],
    ["strikethrough", "Strike", "toggleStrike"],
    ["heading", "Heading", "toggleHeading", { level: 2 }],
    ["list-ul", "Bullets", "toggleBulletList"],
    ["list-ol", "Numbered list", "toggleOrderedList"],
    ["quote-left", "Quote", "toggleBlockquote"],
    ["rotate-left", "Undo", "undo"],
    ["rotate-right", "Redo", "redo"],
  ];
  return (
    <div className="document">
      <input
        type="hidden"
        name="content"
        value={JSON.stringify(content || editor.getJSON())}
      />
      <div className="blockTools">
        {actions.map(([icon, title, cmd, args]) => (
          <button
            key={cmd}
            type="button"
            title={title}
            aria-label={title}
            className="outline"
            onClick={() => editor.chain().focus()[cmd](args).run()}
          >
            <Fa name={icon} />
          </button>
        ))}
      </div>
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
              tell("Could not load " + name + ". Check server connectivity.");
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
      <small role="status">{status}</small>
      <EditorContent editor={editor} />
    </div>
  );
}
