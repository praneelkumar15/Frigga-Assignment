import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Send,
  Plus,
  Search,
  CalendarDays,
  BriefcaseBusiness,
  MessagesSquare,
  Trophy,
  Clock3,
  Pencil,
  ArrowDownWideNarrow,
} from "lucide-react";
import "@fontsource-variable/inter";
import { stages, active } from "../shared/stages";
import { request } from "./api";
import Editor from "./Editor";
import "./style.css";

const dateKey = (date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
function due(job, today) {
  return active(job.stage) && job.followUp && job.followUp <= today;
}
function FollowUp({ job, today }) {
  if (!active(job.stage) || !job.followUp) return "—";
  const date = new Date(job.followUp + "T12:00:00");
  const label = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: today.startsWith(job.followUp.slice(0, 4)) ? undefined : "numeric",
  });
  return (
    <span className={due(job, today) ? "due" : ""}>
      <CalendarDays />
      {job.followUp === today ? "Today" : label}
    </span>
  );
}
function App() {
  const [jobs, setJobs] = useState([]);
  const [status, setStatus] = useState("loading");
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("All");
  const [sort, setSort] = useState("Recently updated");
  const [editor, setEditor] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const today = dateKey(now);
  async function load() {
    setStatus("loading");
    try {
      setJobs(await request());
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }
  useEffect(() => {
    load();
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  function reset() {
    setStage("All");
    setQuery("");
    setSort("Recently updated");
  }
  function change(result, id) {
    const remaining = jobs.filter((job) => job._id !== id);
    setJobs(result ? [result, ...remaining] : remaining);
    if (result) reset();
    setEditor(null);
  }
  const matches = (job, filter) =>
    filter === "All" ||
    (filter === "Due" ? due(job, today) : filter === job.stage);
  const visible = jobs.filter(
    (job) =>
      matches(job, stage) &&
      [job.company, job.role, job.location].some((value) =>
        value.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  const deadline = (job) => (active(job.stage) && job.followUp) || "9999-99-99";
  if (sort === "Follow-up date")
    visible.sort((a, b) => deadline(a).localeCompare(deadline(b)));
  if (sort === "Company")
    visible.sort((a, b) => a.company.localeCompare(b.company));
  const metrics = [
    ["All", "Applications", BriefcaseBusiness],
    ["Interview", "Interviews", MessagesSquare],
    ["Offer", "Offers", Trophy],
    ["Due", "Follow-ups due", Clock3],
  ];
  return (
    <>
      <header>
        <div className="wrap row">
          <strong>
            <i>
              <Send />
            </i>
            Applyline
          </strong>
          <span>
            <CalendarDays />
            {now.toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </span>
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <small>CAREER WORKSPACE</small>
          <h1>Job tracker</h1>
          <button
            className="primary"
            disabled={status !== "ready"}
            onClick={() => setEditor({})}
          >
            <Plus /> Add application
          </button>
          <svg className="flight" viewBox="0 0 540 180" aria-hidden="true">
            <path
              d="M0 146C86 190 243 106 185 61C135 23 94 155 238 124Q300 112 351 66"
              stroke="#61ada5"
              strokeWidth="2.5"
              strokeDasharray="6 8"
              fill="none"
            />
            <g transform="translate(340 10) rotate(9 80 70)">
              <path fill="#80dcca" d="M0 52L158 0 97 127 65 81 43 104 40 71Z" />
              <path fill="#eefdf8" d="M0 52L158 0 40 71Z" />
              <path fill="#38aa99" d="M40 71L158 0 56 81 43 104Z" />
              <path fill="#106259" d="M43 104L56 81 72 83Z" />
              <path fill="#aff3dc" d="M56 81L158 0 97 127Z" />
            </g>
          </svg>
        </section>
        <section className="metrics">
          {metrics.map(([key, label, Icon]) => (
            <button
              key={key}
              aria-pressed={stage === key}
              onClick={() => {
                setStage(stage === key ? "All" : key);
                setQuery("");
              }}
            >
              <i className={key}>
                <Icon />
              </i>
              <div>
                {label}
                <b>
                  {status === "ready"
                    ? jobs.filter((job) => matches(job, key)).length
                    : "–"}
                </b>
              </div>
            </button>
          ))}
        </section>
        <section className="panel">
          <div className="toolbar">
            <h2>Applications</h2>
            <div className="search">
              <Search />
              <input
                type="search"
                aria-label="Search applications"
                placeholder="Search company or role"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter stage"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              <option value="All">All stages</option>
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
              <option value="Due">Follow-ups due</option>
            </select>
            <div className="sort">
              <ArrowDownWideNarrow />
              <select
                aria-label="Sort applications"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                {["Recently updated", "Follow-up date", "Company"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          {status === "loading" ? (
            <p>Loading applications…</p>
          ) : status === "error" ? (
            <p role="alert">
              Couldn’t load applications. <button onClick={load}>Retry</button>
            </p>
          ) : !visible.length ? (
            <p>
              {jobs.length
                ? "No matching applications."
                : "Add your first application to start tracking."}{" "}
              {jobs.length > 0 && (
                <button onClick={reset}>Clear filters</button>
              )}
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  {["Company & role", "Location", "Stage", "Follow-up", ""].map(
                    (s) => (
                      <th key={s}>{s}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {visible.map((job) => (
                  <tr key={job._id}>
                    <td>
                      <div className="identity">
                        <i
                          className={
                            "logo tone" + (job.company.charCodeAt(0) % 5)
                          }
                        >
                          {Array.from(job.company)[0].toUpperCase()}
                        </i>
                        <div>
                          <b>{job.company}</b>
                          {job.role}
                        </div>
                      </div>
                    </td>
                    <td>{job.location || "—"}</td>
                    <td>
                      <span className={"badge " + job.stage}>{job.stage}</span>
                    </td>
                    <td>
                      <FollowUp job={job} today={today} />
                    </td>
                    <td>
                      <button
                        aria-label={"Edit " + job.company + " " + job.role}
                        onClick={() => setEditor(job)}
                      >
                        <Pencil />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
      {editor && (
        <Editor
          item={editor}
          onClose={() => setEditor(null)}
          onChange={change}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
