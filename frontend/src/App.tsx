import { BookOpen, Settings2, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { CharacterCard } from "./components/CharacterCard";
import { Chat } from "./components/Chat";
import { MemoryPanel } from "./components/MemoryPanel";
import { LifePanel } from "./components/LifePanel";
import { PanelError, SidebarSection } from "./components/PanelState";
import { MoodBar } from "./components/MoodBar";
import { NewsPanel } from "./components/NewsPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { useResource } from "./hooks/useResource";
import type { ChatResult } from "./types";

export default function App() {
  const profile = useResource(api.character);
  const conversation = useResource(api.chat);
  const mood = useResource(api.mood);
  const arcs = useResource(api.storyArcs);
  const news = useResource(api.news);
  const settings = useResource(api.adaptation);
  const log = useResource(api.adaptationLog);
  const config = useResource(api.config);
  const reloadArcs = arcs.reload;
  useEffect(() => {
    if (mood.data?.state) reloadArcs();
  }, [mood.data?.state, reloadArcs]);

  function refreshSettings() {
    settings.reload();
    log.reload();
  }
  const [panel, setPanel] = useState<"Memory" | "Preferences">("Preferences");
  const modal = useRef<HTMLDialogElement>(null);

  const requestedOpener = useRef(false);
  const historyLoaded = conversation.data !== undefined;
  const setMessages = conversation.setData;
  const reloadMood = useRef(mood.reload);
  reloadMood.current = mood.reload;

  useEffect(() => {
    if (!historyLoaded || requestedOpener.current) return;
    requestedOpener.current = true;
    void api.opener().then(({ opener }) => {
      refreshSettings();
      if (!opener) return;
      setMessages((previous) => {
        const messages = previous ?? [];
        if (messages.some((message) => message.id === opener.id)) return messages;
        return [...messages, opener]
          .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
          .slice(-50);
      });
      reloadMood.current();
    }).catch(() => {});
  }, [historyLoaded, setMessages]);

  function open(next: typeof panel) {
    setPanel(next);
    modal.current?.showModal();
  }

  async function runChat(request: () => Promise<ChatResult>) {
    function merge(result: Partial<ChatResult>) {
      const entries = result.messages;
      if (entries?.length) {
        conversation.setData((previous) => {
          const byId = new Map((previous ?? []).map((message) => [message.id, message]));
          for (const message of entries) byId.set(message.id, message);
          return [...byId.values()].slice(-50);
        });
      }
    }

    try {
      merge(await request());
    } catch (error) {
      if (error instanceof ApiError && error.payload) merge(error.payload);
      conversation.reload();
      throw error;
    } finally {
      mood.reload();
      refreshSettings();
    }
  }

  return <>
    <header className="topbar">
      <div className="wrapper flex flex-wrap items-center justify-between gap-3">
        <div className="brand"><span><Sparkles size={18} /></span> Living Companion</div>
        <nav aria-label="Companion tools" className="flex flex-wrap gap-2">
          <button className="nav-button" onClick={() => open("Memory")}><BookOpen size={16} /> Memory</button>
          <button className="nav-button" onClick={() => open("Preferences")}><Settings2 size={16} /> Preferences</button>
        </nav>
      </div>
    </header>
    <main className="wrapper">
      <div className="page-heading"><h1>Catch up with Alex</h1><p>Keep the conversation going and see what’s new in Alex’s world.</p></div>
      {profile.error && <div className="error setup" role="alert">{profile.error} <button type="button" onClick={() => { profile.reload(); conversation.reload(); mood.reload(); settings.reload(); news.reload(); }}>Retry</button></div>}
      <div className="dashboard">
        <Chat messages={conversation.data} statusError={conversation.error} onReload={conversation.reload}
          onSend={(message) => runChat(() => api.send(message))}
          onRetry={() => runChat(api.retryChat)}
          onFeedback={async (id, value) => {
            const result = await api.feedback(id, value);
            conversation.setData((previous) => previous?.map((entry) =>
              entry.id === id ? { ...entry, feedback: result.feedback } : entry));
            settings.setData(result.settings);
            log.reload();
          }} />
        <aside className="sidebar" aria-label="Alex’s profile and updates">
          <SidebarSection title="Alex Morgan">
            <CharacterCard profile={profile.data} />
          </SidebarSection>
          <SidebarSection title="Alex’s mood">
            <MoodBar mood={mood.data?.state} events={mood.data?.events} error={mood.error}
              retry={mood.reload} explanations={mood.data?.explanations} explanationsError={mood.data?.explanationsError ?? ""} />
          </SidebarSection>
          <SidebarSection title="Alex’s life">
            <LifePanel arcs={arcs.data} error={arcs.error} retry={arcs.reload}
              onAdvance={config.data?.demoTools ? async () => {
                await api.advanceLife();
                mood.reload();
              } : undefined} />
          </SidebarSection>
          <SidebarSection title={news.data?.title || "UK headlines"}>
            <NewsPanel news={news.data} error={news.error} retry={news.reload} />
          </SidebarSection>
        </aside>
      </div>
    </main>
    <dialog ref={modal} aria-labelledby="modal-title">
      <header className="panel-header"><h2 id="modal-title">{panel}</h2><form method="dialog"><button className="icon-button" aria-label="Close dialog"><X size={20} /></button></form></header>
      <div className="dialog-body">{panel === "Memory" ? <MemoryPanel /> : settings.data ? <SettingsPanel settings={settings.data} log={log.data} logError={log.error}
        onSave={async (draft) => {
          const saved = await api.saveAdaptation(draft);
          settings.setData(saved);
          log.reload();
          return saved;
        }} onReset={async () => {
          const saved = await api.resetAdaptation();
          settings.setData(saved);
          log.reload();
          return saved;
        }} /> : settings.error ? <PanelError message={settings.error} retry={settings.reload} /> : <p className="muted">Loading preferences…</p>}</div>
    </dialog>
  </>;
}
