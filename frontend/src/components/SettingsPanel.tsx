import { useEffect, useState, type FormEvent } from "react";
import { formatMoodDelta, type AdaptationLog, type Settings } from "../types";

function Slider({ label, initial, current, value, min, max, onChange }: {
  label: string;
  initial: number;
  current: number;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return <label className="slider">
    <span>{label}<output>{value.toFixed(2)}</output></span>
    <small className="muted">Initial {initial.toFixed(2)} · Current {current.toFixed(2)}</small>
    <input type="range" min={min} max={max} step={0.05} value={value} onChange={(event) => onChange(Number(event.target.value))} />
  </label>;
}

function describeLog(entry: AdaptationLog) {
  if (entry.signal === "reset") return entry.reason;
  if (entry.field === "reply length") {
    const labels = ["Short", "Medium", "Long"];
    return "Reply length " + labels[entry.before] + " → " + labels[entry.after] + " · " + entry.reason;
  }
  return entry.field + " " + formatMoodDelta(entry.after - entry.before) + " · " + entry.reason;
}

function editableSettings(settings: Settings): Settings {
  const { topicWeights, initiativeLevel, formalityLevel, responseLength } = settings;
  return { topicWeights, initiativeLevel, formalityLevel, responseLength };
}

export function SettingsPanel({ settings, log, logError, onSave, onReset }: {
  settings: Settings;
  log?: AdaptationLog[];
  logError: string;
  onSave: (settings: Settings) => Promise<Settings>;
  onReset: () => Promise<Settings>;
}) {
  const [draft, setDraft] = useState(() => editableSettings(settings));
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => { setDraft(editableSettings(settings)); }, [settings]);

  async function save(action: () => Promise<Settings>, success: string) {
    setSaving(true);
    setStatus("");
    try {
      setDraft(editableSettings(await action()));
      setConfirmReset(false);
      setStatus(success);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not update preferences.");
    } finally {
      setSaving(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void save(() => onSave(draft), "Settings saved.");
  }

  return <form className="settings-form" onSubmit={submit}>
    <fieldset disabled={saving} className="grid gap-4">
      <Slider label="Initiative" initial={0.6} current={settings.initiativeLevel} value={draft.initiativeLevel} min={0.2} max={1}
        onChange={(initiativeLevel) => setDraft({ ...draft, initiativeLevel })} />
      <Slider label="Formality" initial={0.2} current={settings.formalityLevel} value={draft.formalityLevel} min={0} max={0.7}
        onChange={(formalityLevel) => setDraft({ ...draft, formalityLevel })} />
      <p className="muted">Personality limit: formality is capped at 0.70 so Alex keeps a personal voice.</p>
      <label className="grid gap-2">Reply length
        <small className="muted">Initial MEDIUM · Current {settings.responseLength}</small>
        <select value={draft.responseLength} onChange={(event) => setDraft({ ...draft, responseLength: event.target.value as Settings["responseLength"] })}>
          <option value="SHORT">Short</option><option value="MEDIUM">Medium</option><option value="LONG">Long</option>
        </select>
      </label>
      <h3>Topic weights</h3>
      {(Object.keys(draft.topicWeights) as (keyof Settings["topicWeights"])[]).map((topic) => <Slider key={topic} label={topic}
        initial={1} current={settings.topicWeights[topic]} value={draft.topicWeights[topic]} min={0.2} max={2}
        onChange={(value) => setDraft({ ...draft, topicWeights: { ...draft.topicWeights, [topic]: value } })} />)}
      <button className="primary">{saving ? "Working…" : "Save preferences"}</button>
      <button type="button" className="nav-button justify-center" onClick={() => setConfirmReset(true)} disabled={confirmReset}>Reset adaptation</button>
      {confirmReset && <div className="grid gap-2 rounded-lg bg-[#f1e6d5] p-3" role="group" aria-label="Confirm adaptation reset">
        <p>Restore initial preferences? Chat, memories, and mood history will be kept.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="primary" onClick={() => void save(onReset, "Adaptation reset.")}>Confirm reset</button>
          <button type="button" className="nav-button" onClick={() => setConfirmReset(false)}>Cancel</button>
        </div>
      </div>}
    </fieldset>
    {status && <p role="status">{status}</p>}
    <section className="mt-2 border-t border-[#e2ded3] pt-3" aria-label="Adaptation log">
      <h3>Adaptation log</h3>
      {log?.length ? <ul className="mt-2 grid gap-2">{log.map((entry) =>
        <li className="rounded-lg bg-[#ecf1e9] px-3 py-2" key={entry.id}>{describeLog(entry)}</li>
      )}</ul> : <p className="muted mt-2">{logError || (log ? "No adaptations yet." : "Loading adaptation log…")}</p>}
    </section>
  </form>;
}
