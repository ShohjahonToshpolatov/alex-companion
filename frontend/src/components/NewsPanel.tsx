import { LoadingPanel, PanelError } from "./PanelState";
import { ArrowUpRight, Newspaper } from "lucide-react";
import type { News } from "../types";

export function NewsPanel({ news, error, retry }: { news?: News; error: string; retry: () => void }) {
  return <section className="panel side-panel">
    <h2><Newspaper size={17} /> {news?.title || "UK headlines"}</h2>
    {error && <PanelError message={error} retry={retry} />}
    {!news && !error && <LoadingPanel label="Loading headlines" />}
    {news?.status === "unconfigured" && <p className="muted">Add a NewsAPI key in the backend to see headlines.</p>}
    {news?.status === "unavailable" && <PanelError message="Headlines are temporarily unavailable." retry={retry} />}
    {news?.status === "cached" && <PanelError message="The live feed is unavailable. Showing cached headlines." retry={retry} />}
    {news?.status === "live" && !news.articles.length && <p className="muted">No headlines right now.</p>}
    {news?.articles.length ? <ul className="headlines">{news.articles.map((article, index) => <li key={article.url + index}>
      <a href={article.url} target="_blank" rel="noreferrer">{article.title}<ArrowUpRight size={15} /></a><span>{article.source.name}</span>
    </li>)}</ul> : null}
  </section>;
}
