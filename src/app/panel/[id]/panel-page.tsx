"use client";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { api, deviceId, usePolling } from "@/lib/client";
import type { PanelPulse, VoteCounts } from "@/lib/types";
import { VOTE_OPTIONS } from "@/lib/types";

function Results({votes}:{votes:VoteCounts}) { const total=Object.values(votes).reduce((a,b)=>a+b,0); return <div className="results">{VOTE_OPTIONS.map(o=>{const pct=total?Math.round(votes[o.key]/total*100):0;return <div className="result-row" key={o.key}><span>{o.emoji} {o.short}</span><span className="track"><span className={`fill ${o.key}`} style={{width:`${pct}%`}}/></span><span className="pct">{pct}%</span></div>})}</div>; }

export default function PanelPage({id}:{id:string}) {
  const {data,error,reload}=usePolling<PanelPulse>(`/api/panels/${id}`,3500);
  const [comment,setComment]=useState(""); const [feedback,setFeedback]=useState(""); const [status,setStatus]=useState(""); const [busy,setBusy]=useState(false); const [voted,setVoted]=useState(false);
  useEffect(()=>setVoted(localStorage.getItem(`conference-pulse-voted-${id}`)==="yes"),[id]);
  async function submit(path:string,body:unknown,success:string,clear:()=>void){setBusy(true);setStatus("");try{await api(path,{method:"POST",body:JSON.stringify(body)});clear();setStatus(success);await reload();}catch(e){setStatus(e instanceof Error?e.message:"Please try again.");}finally{setBusy(false)}}
  async function vote(choice:string){await submit("/api/votes",{panelId:id,deviceId:deviceId(),choice},"Thanks — logged!",()=>{localStorage.setItem(`conference-pulse-voted-${id}`,"yes");setVoted(true)});}
  if(error&&!data)return <main className="page"><Link className="back" href="/">← All panels</Link><p className="error">{error}</p></main>;
  if(!data)return <main className="page"><p className="status muted">Loading panel…</p></main>;
  const p=data.panel;
  return <main className="page"><Link className="back" href="/">← All panels</Link><div className="time">{p.timeLabel} · {p.tag}</div><h1 className="panel-title">{p.title}</h1><div className="speakers">{p.speakers.length?p.speakers.map(s=><div className="speaker" key={s.name}><b>{s.name}</b> <span>{s.org}</span></div>):<div className="speaker"><span>Speakers TBC</span></div>}</div><div className="chair">Chair: {p.chair}</div><div className="framing">{p.framingQuestion}</div>
    <section className="card"><span className="label">Comment cloud</span><div className="prompt">{p.commentPrompt}</div><form className="input-row" onSubmit={(e:FormEvent)=>{e.preventDefault();submit("/api/comments",{panelId:id,deviceId:deviceId(),body:comment},"Added to the room.",()=>setComment(""));}}><label className="muted" style={{position:"absolute",left:"-9999px"}} htmlFor="comment">Comment</label><input id="comment" className="field" maxLength={140} value={comment} onChange={e=>setComment(e.target.value)} placeholder="Type your comment…" required/><button className="btn" disabled={busy}>Add</button></form><div className="hint">Anonymous. Shows up on the big screen live.</div><div className="takes">{data.summary?.items.map(x=><div className="take" key={x}>{x}</div>)??<div className="hint"><i>Live takes will appear here once comments come in.</i></div>}</div></section>
    <section className="card"><span className="label">Verdict</span><div className="prompt">How does this one land?</div>{voted?<><p className="success">Thanks — logged!</p><Results votes={data.votes}/></>:data.ballotOpen?<div className="vote-buttons">{VOTE_OPTIONS.map(o=><button className="vote" key={o.key} onClick={()=>vote(o.key)} disabled={busy}>{o.emoji} {o.label}</button>)}</div>:<p className="hint">Voting opens in the final minute. Your chair will let you know.</p>}</section>
    <section className="card"><label className="label" htmlFor="feedback">Feedback for this panel</label><div className="hint">Optional — goes to the organisers, not shown publicly.</div><textarea id="feedback" className="field" maxLength={2000} value={feedback} onChange={e=>setFeedback(e.target.value)} placeholder="Anything for the speakers or organisers?"/><button className="btn ghost" style={{marginTop:8}} disabled={busy||!feedback.trim()} onClick={()=>submit("/api/feedback",{panelId:id,body:feedback},"Sent — thank you.",()=>setFeedback(""))}>Send feedback</button></section>
    {status&&<p className={status.includes("Thanks")||status.includes("Added")||status.includes("Sent")?"success":"error"} role="status">{status}</p>}
  </main>;
}
