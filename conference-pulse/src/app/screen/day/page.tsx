"use client";
import Link from "next/link";
import { usePolling } from "@/lib/client";
import type { VoteCounts } from "@/lib/types";
import { VOTE_OPTIONS } from "@/lib/types";

type Row={id:string;tag:string;timeLabel:string;title:string;votes:VoteCounts};
export default function DayBoard(){const {data,error}=usePolling<{results:Row[]}>("/api/results",3500);return <main className="page wide"><header className="header"><div className="eyebrow">AI &amp; Campaigning · The full day</div><h1>All-Day Verdict Board</h1></header>{error&&<p className="error">{error}</p>}{data?.results.map(row=>{const total=Object.values(row.votes).reduce((a,b)=>a+b,0);return <section className="day-row" key={row.id}><div className="day-head"><div><div className="eyebrow">{row.timeLabel} · {row.tag}</div><div className="day-title">{row.title}</div></div><div className="status muted">{total} votes</div></div><div className="swing">{VOTE_OPTIONS.map(o=><span className={o.key} key={o.key} style={{width:`${total?row.votes[o.key]/total*100:100/3}%`}}/>)}</div></section>})}<div className="footer-links"><Link href="/screen">Back to live screen</Link></div></main>}
