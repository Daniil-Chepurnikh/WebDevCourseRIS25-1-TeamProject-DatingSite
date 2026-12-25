import { useEffect, useId, useState } from "react";
import type { FormEvent } from "react";
import { apiMessage } from "../api";

interface ReportReason {
  value: string;
  label: string;
}

const reasons: ReportReason[] = [
  { value: "spam", label: "Спам" },
  { value: "insult", label: "Оскорбление" },
  { value: "fake", label: "Фейковая анкета" },
  { value: "other", label: "Другое" },
];

const MAX_REASON_LENGTH = 500;

interface ReportDialogProps {
  title: string;
  onCancel: () => void;
  onSubmit: (reason: string) => Promise<void>;
}

export function ReportDialog({ title, onCancel, onSubmit }: ReportDialogProps) {
  const titleId = useId();
  const [choice, setChoice] = useState(reasons[0]?.value ?? "spam");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = reasons.find((reason) => reason.value === choice);
    const reason =
      choice === "other" ? details.trim() : (selected?.label ?? "Другое");
    if (!reason) {
      setError("Опишите причину жалобы");
      return;
    }
    if (reason.length > MAX_REASON_LENGTH) {
      setError("Причина слишком длинная");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSubmit(reason);
    } catch (submitError) {
      setError(apiMessage(submitError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <h2 id={titleId}>{title}</h2>
        <form onSubmit={(event) => void submit(event)}>
          <fieldset className="report-reasons">
            <legend className="field-label">Причина жалобы</legend>
            {reasons.map((reason) => (
              <label key={reason.value} className="report-reason">
                <input
                  type="radio"
                  name="report-reason"
                  value={reason.value}
                  checked={choice === reason.value}
                  onChange={() => setChoice(reason.value)}
                />{" "}
                {reason.label}
              </label>
            ))}
          </fieldset>
          {choice === "other" && (
            <label className="field">
              <span className="field-label">Опишите причину</span>
              <textarea
                rows={3}
                maxLength={MAX_REASON_LENGTH}
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                placeholder="Что именно произошло?"
              />
            </label>
          )}
          {error && (
            <p className="small muted" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button type="button" className="btn btn-light" onClick={onCancel} disabled={busy}>
              Отмена
            </button>
            <button type="submit" className="btn" disabled={busy}>
              {busy ? "Отправляем…" : "Отправить жалобу"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
