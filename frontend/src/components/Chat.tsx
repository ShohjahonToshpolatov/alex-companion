import { LoadingPanel, PanelError } from "./PanelState";
import { ArrowUp, ExternalLink, MessageCircle, ThumbsDown, ThumbsUp } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError } from "../api";
import { formatMoodDelta, type Message } from "../types";

const prompts = ["How’s your day going?", "What have you been listening to?", "Any news on your mind?"];

export function Chat({ messages, onSend, onRetry, onFeedback, statusError, onReload }: {
  messages: Message[] | undefined;
  onSend: (message: string) => Promise<void>;
  onRetry: () => Promise<void>;
  onFeedback: (id: string, value: 1 | -1 | 0) => Promise<void>;
  onReload: () => void;
  statusError: string;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [rating, setRating] = useState<string>();
  const [feedbackError, setFeedbackError] = useState("");
  const [failedSend, setFailedSend] = useState(false);
  const unanswered = messages?.at(-1)?.role === "USER";
  const timeline = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (timeline.current) timeline.current.scrollTop = timeline.current.scrollHeight; }, [messages, sending]);

  async function send(retry: boolean) {
    if (sending || !messages || (!retry && (!draft.trim() || unanswered))) return;
    setSending(true);
    setError("");
    setFailedSend(false);
    try {
      if (retry) await onRetry();
      else {
        await onSend(draft.trim());
        setDraft("");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send message.");
      const saved = cause instanceof ApiError && cause.payload?.messages?.some(
        (entry) => entry.role === "USER" && entry.content === draft.trim(),
      );
      if (!retry && saved) setDraft("");
      if (!retry && !saved) setFailedSend(true);
    } finally {
      setSending(false);
    }
  }

  async function rate(entry: Message, value: 1 | -1) {
    setRating(entry.id);
    setFeedbackError("");
    try {
      await onFeedback(entry.id, entry.feedback === value ? 0 : value);
    } catch (error) {
      setFeedbackError(error instanceof Error ? error.message : "Could not save feedback.");
    } finally {
      setRating(undefined);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(false);
  }

  return <section className="panel chat">
    <header className="panel-header"><div className="flex items-center gap-3"><MessageCircle size={19} /><h2>Conversation</h2></div></header>
    <div className="timeline" ref={timeline} role="log" aria-label="Conversation messages">
      {statusError && <PanelError message={statusError} retry={onReload} />}
      {!messages && !statusError && <LoadingPanel label="Loading conversation" />}
      {messages?.length === 0 && <div className="welcome">
        <div className="avatar avatar-welcome">AM</div>
        <h2>Hey, I’m Alex.</h2>
        <p>How’s your day going? Tell me what’s on your mind.</p>
        <div className="prompts">{prompts.map((prompt) => <button key={prompt} type="button" onClick={() => { setDraft(prompt); input.current?.focus(); }}>{prompt}</button>)}</div>
      </div>}
      {messages?.map((entry) => <div key={entry.id} className={"message " + entry.role.toLowerCase()}>
        <span>{entry.role === "USER" ? "You" : "Alex"}</span><p>{entry.content}</p>
        {entry.role === "ASSISTANT" && entry.moodLabel && entry.moodChange && <span className="mt-2 inline-block rounded-full bg-white/70 px-2 py-0.5">
          Mood: {entry.moodLabel} ({formatMoodDelta(entry.moodChange.delta)})
        </span>}
        {entry.fictionalLife && <span className="mt-2 ml-1 inline-block rounded-full bg-[#e8dfcb] px-2 py-0.5">Alex’s fictional life</span>}
        {Boolean(entry.sources?.length) && <div className="mt-3 rounded-lg border border-[#9db7ce] bg-[#edf5fb] p-2">
          <strong className="text-xs text-[#284b6a]">Real news</strong>
          <ul className="mt-1 grid gap-1">{entry.sources?.map((source) => <li key={source.url}>
            <a href={source.url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-1 rounded-md bg-white px-2 py-1 text-sm text-[#214666] underline">
              <ExternalLink className="mt-0.5 shrink-0" size={13} /> {source.title} · {source.source}
            </a>
          </li>)}</ul>
        </div>}
        {entry.role === "ASSISTANT" && <div className="mt-2 flex gap-1">
          <button type="button" aria-label="Thumbs up" aria-pressed={entry.feedback === 1} disabled={rating !== undefined}
            className={"icon-button " + (entry.feedback === 1 ? "bg-[#304b39] text-white" : "")}
            onClick={() => void rate(entry, 1)}><ThumbsUp size={15} /></button>
          <button type="button" aria-label="Thumbs down" aria-pressed={entry.feedback === -1} disabled={rating !== undefined}
            className={"icon-button " + (entry.feedback === -1 ? "bg-[#304b39] text-white" : "")}
            onClick={() => void rate(entry, -1)}><ThumbsDown size={15} /></button>
        </div>}
      </div>)}
      {sending && <p className="muted typing-indicator" role="status">
        Alex is writing… <span aria-hidden="true"><i /><i /><i /></span>
      </p>}
    </div>
    <form className="composer" onSubmit={submit}>
      {unanswered && !sending && <PanelError
        message={"Reply failed — your message is saved." + (error ? " " + error : "")}
        retry={() => void send(true)} />}
      {(!unanswered && error || feedbackError) && <p className="error" role="alert">{(!unanswered && error) || feedbackError}</p>}
      {(!unanswered && failedSend) && <button type="button" className="nav-button mb-2" disabled={sending || (!unanswered && !draft.trim())}
        onClick={() => void send(Boolean(unanswered))}>Retry</button>}
      <div className="composer-box">
        <textarea ref={input} rows={2} maxLength={4000} placeholder="Write to Alex…" aria-label="Message Alex" value={draft} disabled={sending || !messages} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }} />
        <button className="send" aria-label="Send message" disabled={sending || !messages || unanswered || !draft.trim()}><ArrowUp size={19} /></button>
      </div>
      <p className="composer-note">Alex is a fictional AI companion.</p>
    </form>
  </section>;
}
