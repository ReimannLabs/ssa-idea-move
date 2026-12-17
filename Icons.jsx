import React, { useState } from "react";
import "@fortawesome/fontawesome-free/css/fontawesome.css";
import "@fortawesome/fontawesome-free/css/solid.css";
import names from "./icons.json";
export function Fa({ name, size = 16 }) {
  return (
    <span
      aria-hidden="true"
      className={"fa-solid fa-" + name + " symbol s" + size}
    />
  );
}
const icon = (name) => (props) => <Fa name={name} {...props} />;
export const Pause = icon("pause"),
  Play = icon("play"),
  ArrowUp = icon("arrow-up"),
  ArrowDown = icon("arrow-down"),
  CheckCircle2 = icon("circle-check"),
  Search = icon("magnifying-glass"),
  MountainSnow = icon("mountain"),
  ArrowRight = icon("arrow-right"),
  ArrowLeft = icon("arrow-left"),
  MessageSquarePlus = icon("comment-dots"),
  LockKeyhole = icon("lock"),
  School = icon("school"),
  Users = icon("users"),
  GraduationCap = icon("graduation-cap"),
  MapPin = icon("location-dot"),
  ClipboardList = icon("clipboard-list"),
  ChevronRight = icon("chevron-right"),
  Newspaper = icon("newspaper"),
  Plus = icon("plus"),
  CalendarDays = icon("calendar-days"),
  Folder = icon("folder"),
  Files = icon("file-lines"),
  Inbox = icon("inbox"),
  LogOut = icon("right-from-bracket"),
  Send = icon("paper-plane"),
  Trash2 = icon("trash-can"),
  ChartColumn = icon("chart-column"),
  Download = icon("download"),
  Table2 = icon("table"),
  Monitor = icon("display"),
  Maximize = icon("expand");
export function Picker({ value, onPick }) {
  const [filter, set] = useState("");
  const [expanded, show] = useState(false);
  return (
    <details className="picker" onToggle={(e) => show(e.currentTarget.open)}>
      <summary>
        {value ? <Fa name={value} /> : <Fa name="icons" />} Question icon ·{" "}
        {value || "None"}
      </summary>
      <input
        type="search"
        placeholder="Search icons"
        aria-label="Search icons"
        value={filter}
        onChange={(e) => set(e.target.value)}
      />
      {expanded && (
        <div className="iconGrid">
          {[
            "",
            ...names.filter((n) =>
              n.includes(filter.toLowerCase().trim().replaceAll(" ", "-")),
            ),
          ].map((n) => (
            <button
              key={n}
              type="button"
              aria-label={n || "No icon"}
              title={n || "No icon"}
              className={value === n ? "" : "outline"}
              onClick={(e) => {
                e.currentTarget.closest("details").open = false;
                onPick(n);
              }}
            >
              {n ? <Fa name={n} /> : "None"}
            </button>
          ))}
        </div>
      )}
    </details>
  );
}
