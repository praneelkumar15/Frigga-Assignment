import React, { useEffect, useRef, useState } from "react";
import { Trash2, X } from "lucide-react";
import { stages } from "../shared/stages";
import { request } from "./api";

export default function Editor({ item, onClose, onChange }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (!deleting && (!data.company.trim() || !data.role.trim()))
      return setError("Enter both a company and a role.");
    setBusy(true);
    try {
      const result = await request(
        deleting ? "DELETE" : item._id ? "PUT" : "POST",
        item._id,
        deleting ? undefined : data,
      );
      onChange(result, item._id);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit}>
        <div className="row">
          <h2 id="title">
            {deleting
              ? "Delete application?"
              : item._id
                ? "Edit application"
                : "Add application"}
          </h2>
          <button
            type="button"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
          >
            <X />
          </button>
        </div>
        {deleting && (
          <p>
            This will permanently remove {item.role} at {item.company}.
          </p>
        )}
        <fieldset hidden={deleting} disabled={busy || deleting}>
          {["company", "role", "location"].map((field) => (
            <label key={field}>
              {field[0].toUpperCase() + field.slice(1)}
              {field === "location" ? " (optional)" : " *"}
              <input
                name={field}
                maxLength={100}
                defaultValue={item[field]}
                required={field !== "location"}
              />
            </label>
          ))}
          <div className="pair">
            <label>
              Stage
              <select name="stage" defaultValue={item.stage || "Applied"}>
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Follow-up date
              <input type="date" name="followUp" defaultValue={item.followUp} />
            </label>
          </div>
          <label>
            Notes
            <textarea
              name="notes"
              maxLength={1500}
              defaultValue={item.notes}
              rows={3}
            />
          </label>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <footer>
          {item._id && !deleting && (
            <button
              className="danger"
              type="button"
              disabled={busy}
              onClick={() => {
                setError("");
                setDeleting(true);
              }}
            >
              <Trash2 /> Delete
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (deleting) {
                setDeleting(false);
                setError("");
              } else onClose();
            }}
          >
            Cancel
          </button>
          <button disabled={busy} className={deleting ? "red" : "primary"}>
            {busy
              ? "Working…"
              : deleting
                ? "Confirm delete"
                : item._id
                  ? "Save changes"
                  : "Add application"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
