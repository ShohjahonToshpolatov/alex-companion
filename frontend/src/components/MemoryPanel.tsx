import { LoadingPanel, PanelError } from "./PanelState";
import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api } from "../api";
import { useResource } from "../hooks/useResource";

export function MemoryPanel() {
  const memories = useResource(api.memories);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function change(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
      memories.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update memories.");
    } finally {
      setBusy(false);
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim() || busy) return;
    void change(async () => {
      await api.addMemory(draft.trim());
      setDraft("");
    });
  }

  return <div className="memory-panel">
    <form onSubmit={add} className="flex flex-wrap gap-2">
      <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1000} aria-label="New memory" placeholder="Something for Alex to remember…" className="flex-1" disabled={busy} />
      <button className="primary" disabled={busy || !draft.trim()}>Add memory</button>
    </form>
    {error && <p className="error" role="alert">{error}</p>}
    {memories.error && <PanelError message={memories.error} retry={memories.reload} />}
    {!memories.data && !memories.error && <LoadingPanel label="Loading memories" />}
    {memories.data?.length === 0 && <p className="muted">No memories saved yet.</p>}
    <ul>{memories.data?.map((memory) => <li key={memory.id}>
      <div><p>{memory.content}</p><small>{memory.type.toLowerCase().replaceAll("_", " ")} · importance {memory.importance}/5</small></div>
      <button type="button" disabled={busy} className="icon-button" aria-label={"Delete memory: " + memory.content} onClick={() => void change(() => api.removeMemory(memory.id))}><Trash2 size={16} /></button>
    </li>)}</ul>
  </div>;
}
