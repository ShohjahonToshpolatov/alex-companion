import { useEffect, useState, type ReactNode } from "react";

export function SidebarSection({ title, children }: { title: string; children: ReactNode }) {
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 760px)").matches);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const resize = () => setMobile(media.matches);
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);

  return <details key={mobile ? "mobile" : "desktop"} className="sidebar-section" open={!mobile}>
    <summary>{title}</summary>
    {children}
  </details>;
}

export function LoadingPanel({ label }: { label: string }) {
  return <div className="panel-skeleton" role="status" aria-label={label}>
    <span aria-hidden="true" /><span aria-hidden="true" /><span aria-hidden="true" />
  </div>;
}

export function PanelError({ message, retry }: { message: string; retry: () => void }) {
  return <div className="panel-error" role="alert">
    <p>{message}</p><button type="button" className="nav-button" onClick={retry}>Retry</button>
  </div>;
}
