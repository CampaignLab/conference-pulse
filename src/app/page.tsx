"use client";
import Link from "next/link";
import { usePolling } from "@/lib/client";
import type { Panel } from "@/lib/types";

type State = { panels:Panel[]; activePanelId:string|null; ballotOpen:boolean };
export default function Home() {
  const {data,error} = usePolling<State>("/api/state",3500);
  const active = data?.panels.find(p=>p.id===data.activePanelId);
  return <main className="page"><header className="header"><div className="eyebrow">16 July 2026 · Newspeak House, London</div><h1>AI &amp; Campaigning</h1><p className="sub">Tap a panel to add your comment, see live takes, and vote.</p></header>
    {active && <Link className="live-banner" href={`/panel/${active.id}`}><span className="eyebrow" style={{color:"inherit"}}>● Live now{data?.ballotOpen ? " · voting open" : ""}</span><strong>{active.title}</strong></Link>}
    {error && <p className="error" role="alert">{error}</p>}
    {!data && !error && <p className="status muted">Loading today’s schedule…</p>}
    <div className="schedule">{data?.panels.map(panel=><Link key={panel.id} className={`panel-row ${panel.id===data.activePanelId?"live":""}`} href={`/panel/${panel.id}`}><div className="time">{panel.timeLabel}</div><div><div className="panel-row-title">{panel.title}</div><div className="panel-row-tag">{panel.tag}{panel.id===data.activePanelId?" · LIVE NOW":""}</div></div></Link>)}</div>
  </main>;
}
