import { LoadingPanel, PanelError } from "./PanelState";
import { Activity } from "lucide-react";
import { formatMoodDelta, type LifeEvent, type Mood, type MoodExplanation } from "../types";

export function MoodBar({ mood, events, error, retry, explanations, explanationsError }: {
  mood?: Mood; events?: LifeEvent[]; error: string; retry: () => void; explanations?: MoodExplanation[]; explanationsError: string; }) {
  return <section className="panel side-panel">
    <h2><Activity size={17} /> Alex’s mood</h2>
    {error && <PanelError message={error} retry={retry} />}
    {mood ? <>
      <div className="mood-label"><strong>{mood.label}</strong><span>{mood.value.toFixed(2)}</span></div>
      <div className="mood-track" role="meter" aria-label="Mood" aria-valuemin={-1} aria-valuemax={1} aria-valuenow={mood.value}><span style={{ left: ((mood.value + 1) * 50) + "%" }} /></div>
      <p className="muted">{mood.reason}</p>
      <div className="metrics"><span>Energy <strong>{Math.round(mood.energy * 100)}%</strong></span><span>Openness <strong>{Math.round(mood.openness * 100)}%</strong></span></div>
      <details open>
        <summary>Recent mood changes</summary>
        {explanationsError ? <PanelError message={explanationsError} retry={retry} /> : explanations?.length ? <ul>{explanations.map((change, index) => <li key={change.createdAt + index} className="flex justify-between gap-2">
          <span>{change.reason}</span><strong>{change.initial ? "Initial mood" : formatMoodDelta(change.delta)}</strong>
        </li>)}</ul> : <p className="muted mt-2">No mood changes yet.</p>}
      </details>
      {events?.length ? <details><summary>Recent life events</summary><ul>{events.map((event) => <li key={event.id}><strong>{event.title}</strong><br />{event.description}</li>)}</ul></details> : null}
    </> : !error && <LoadingPanel label="Loading mood" />}
  </section>;
}
