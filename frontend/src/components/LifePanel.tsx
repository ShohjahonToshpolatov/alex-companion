import { LoadingPanel, PanelError } from "./PanelState";
import { BookOpen } from "lucide-react";
import { useState } from "react";
import type { StoryArc } from "../types";

export function LifePanel({ arcs, error, retry, onAdvance }: {
  arcs?: StoryArc[];
  error: string;
  retry: () => void;
  onAdvance?: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  async function advance() {
    setBusy(true);
    setActionError("");
    try {
      await onAdvance?.();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not advance Alex’s life.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="panel side-panel">
    <h2><BookOpen size={17} /> Alex’s life</h2>
    {error && <PanelError message={error} retry={retry} />}
    {!arcs && !error && <LoadingPanel label="Loading story arcs" />}
    {arcs?.length === 0 && <p className="muted">No story arcs yet.</p>}
    <ul className="grid gap-3">
      {arcs?.map((arc) => <li key={arc.id} className="grid gap-1 border-t border-[#e2ded3] pt-2">
        <div className="flex justify-between gap-2 text-sm">
          <strong>{arc.title}</strong><span>{arc.stage}/{arc.total}</span>
        </div>
        <progress className="h-1.5 w-full accent-[#304b39]" value={arc.stage} max={arc.total} aria-label={arc.title + " progress"} />
        <p className="muted">{arc.description ?? arc.summary}</p>
        {arc.status === "ARC_RESOLVED" && <span className="text-xs font-medium">Resolved</span>}
      </li>)}
    </ul>
    {onAdvance && <button type="button" className="nav-button mt-3" onClick={() => void advance()} disabled={busy}>
      {busy ? "Advancing…" : "Next moment in Alex’s life"}
    </button>}
    {actionError && <PanelError message={actionError} retry={() => void advance()} />}
  </section>;
}
