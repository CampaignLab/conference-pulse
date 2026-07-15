import { Pool, type PoolClient } from "pg";
import type { Panel, PanelPulse, VoteCounts } from "./types";

declare global { var conferencePulsePool: Pool | undefined; }

function pool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not configured");
  if (!global.conferencePulsePool) global.conferencePulsePool = new Pool({ connectionString, max: 10, ssl: connectionString.includes("localhost") ? false : { rejectUnauthorized: false } });
  return global.conferencePulsePool;
}

const panelColumns = `id, sort_order, tag, time_label, title, chair, comment_prompt, framing_question, speakers, published`;
function toPanel(row: Record<string, unknown>): Panel {
  return { id:String(row.id), sortOrder:Number(row.sort_order), tag:String(row.tag), timeLabel:String(row.time_label), title:String(row.title), chair:String(row.chair), commentPrompt:String(row.comment_prompt), framingQuestion:String(row.framing_question), speakers:row.speakers as Panel["speakers"], published:Boolean(row.published) };
}

export async function listPanels(includeDrafts = false): Promise<Panel[]> {
  const result = await pool().query(`select ${panelColumns} from panels ${includeDrafts ? "" : "where published"} order by sort_order`);
  return result.rows.map(toPanel);
}

export async function getPanel(id: string, includeDrafts = false): Promise<Panel | null> {
  const result = await pool().query(`select ${panelColumns} from panels where id=$1 ${includeDrafts ? "" : "and published"}`, [id]);
  return result.rowCount ? toPanel(result.rows[0]) : null;
}

export async function getPublicState() {
  const [panels, state] = await Promise.all([listPanels(), pool().query("select active_panel_id, ballot_open from event_state where singleton")]);
  return { panels, activePanelId: state.rows[0]?.active_panel_id ?? null, ballotOpen: Boolean(state.rows[0]?.ballot_open) };
}

export async function getPulse(id: string, includeDrafts = false): Promise<PanelPulse | null> {
  const panel = await getPanel(id, includeDrafts);
  if (!panel) return null;
  const [comments, votes, state, summary] = await Promise.all([
    pool().query("select id, body, created_at from comments where panel_id=$1 order by created_at desc limit 80", [id]),
    pool().query("select choice, count(*)::int count from votes where panel_id=$1 group by choice", [id]),
    pool().query("select active_panel_id, ballot_open from event_state where singleton"),
    pool().query("select items, updated_at from summaries where panel_id=$1", [id]),
  ]);
  const counts: VoteCounts = { hype: 0, work: 0, real: 0 };
  for (const row of votes.rows) counts[row.choice as keyof VoteCounts] = Number(row.count);
  return {
    panel,
    comments: comments.rows.map((r) => ({ id:Number(r.id), body:String(r.body), createdAt:new Date(r.created_at).toISOString() })),
    votes: counts,
    ballotOpen: state.rows[0]?.active_panel_id === id && Boolean(state.rows[0]?.ballot_open),
    summary: summary.rowCount ? { items:summary.rows[0].items, updatedAt:new Date(summary.rows[0].updated_at).toISOString() } : null,
  };
}

export async function addComment(panelId: string, deviceHash: string, body: string) {
  const client = await pool().connect();
  try {
    await client.query("begin");
    const panel = await client.query("select 1 from panels where id=$1 and published for share", [panelId]);
    if (!panel.rowCount) return { status: "not_found" as const };
    const allowed = await client.query(
      `insert into comment_rate_limits (device_hash, last_comment_at) values ($1, now())
       on conflict (device_hash) do update set last_comment_at=now()
       where comment_rate_limits.last_comment_at <= now() - interval '10 seconds' returning device_hash`, [deviceHash],
    );
    if (!allowed.rowCount) { await client.query("rollback"); return { status: "limited" as const }; }
    await client.query("insert into comments (panel_id, body) values ($1,$2)", [panelId, body]);
    await client.query("commit");
    return { status: "created" as const };
  } catch (error) { await client.query("rollback"); throw error; } finally { client.release(); }
}

export async function addVote(panelId: string, deviceHash: string, choice: string) {
  try {
    const result = await pool().query(
      `insert into votes (panel_id, device_hash, choice)
       select $1,$2,$3 where exists (
         select 1 from panels p join event_state s on s.singleton
         where p.id=$1 and p.published and s.active_panel_id=$1 and s.ballot_open
       ) returning id`, [panelId, deviceHash, choice],
    );
    return result.rowCount ? "created" : "closed";
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return "duplicate";
    throw error;
  }
}

export async function addFeedback(panelId: string, body: string) {
  const result = await pool().query("insert into feedback (panel_id, body) select $1,$2 where exists (select 1 from panels where id=$1 and published) returning id", [panelId, body]);
  return Boolean(result.rowCount);
}

export async function signup(data: { email:string; interests:string[]; orgRole:string; consentVersion:string }) {
  try {
    await pool().query("insert into signups (email, normalized_email, interests, org_role, consent_text_version) values ($1,$2,$3,$4,$5)", [data.email,data.email.toLowerCase(),JSON.stringify(data.interests),data.orgRole || null,data.consentVersion]);
    return "created";
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return "duplicate";
    throw error;
  }
}

export async function signupCount(): Promise<number> {
  const result = await pool().query("select count(*)::int count from signups");
  return Number(result.rows[0].count);
}

export async function allDayResults() {
  const result = await pool().query(`select p.id,p.tag,p.time_label,p.title,
    count(v.id) filter(where v.choice='hype')::int hype,
    count(v.id) filter(where v.choice='work')::int work,
    count(v.id) filter(where v.choice='real')::int real
    from panels p left join votes v on v.panel_id=p.id where p.published group by p.id order by p.sort_order`);
  return result.rows.map((r) => ({ id:r.id, tag:r.tag, timeLabel:r.time_label, title:r.title, votes:{ hype:Number(r.hype), work:Number(r.work), real:Number(r.real) } }));
}

export async function setLive(panelId: string | null, ballotOpen: boolean) {
  await pool().query("update event_state set active_panel_id=$1, ballot_open=$2, updated_at=now() where singleton", [panelId, ballotOpen]);
  await audit("set_live_state", { panelId, ballotOpen });
}

export async function savePanel(panel: Panel) {
  await pool().query(`update panels set tag=$2,time_label=$3,title=$4,chair=$5,comment_prompt=$6,framing_question=$7,speakers=$8,published=$9,updated_at=now() where id=$1`, [panel.id,panel.tag,panel.timeLabel,panel.title,panel.chair,panel.commentPrompt,panel.framingQuestion,JSON.stringify(panel.speakers),panel.published]);
  await audit("update_panel", { panelId:panel.id, published:panel.published });
}

export async function deleteComment(id: number) {
  const result = await pool().query("delete from comments where id=$1 returning panel_id", [id]);
  if (result.rowCount) await audit("delete_comment", { commentId:id, panelId:result.rows[0].panel_id });
  return Boolean(result.rowCount);
}

export async function adminData() {
  const [state, panels, feedback, signups] = await Promise.all([
    getPublicState(), listPanels(true),
    pool().query("select f.id,f.panel_id,p.tag,f.body,f.created_at from feedback f join panels p on p.id=f.panel_id order by f.created_at desc"),
    pool().query("select id,email,interests,org_role,consent_text_version,consented_at,created_at from signups order by created_at desc"),
  ]);
  return { ...state, panels, feedback:feedback.rows, signups:signups.rows };
}

export async function purgePrivateData(source = "manual") {
  const client = await pool().connect();
  try {
    await client.query("begin");
    const signups = await client.query("delete from signups returning id");
    const feedback = await client.query("delete from feedback returning id");
    await client.query("insert into admin_audit (action,metadata) values ('purge_private_data',$1)", [JSON.stringify({ source, signups:signups.rowCount, feedback:feedback.rowCount })]);
    await client.query("commit");
    return { signups:signups.rowCount ?? 0, feedback:feedback.rowCount ?? 0 };
  } catch (error) { await client.query("rollback"); throw error; } finally { client.release(); }
}

export async function resetEventData() {
  const client = await pool().connect();
  try {
    await client.query("begin");
    await client.query("update event_state set active_panel_id=null, ballot_open=false, updated_at=now() where singleton");
    const summaries = await client.query("delete from summaries returning panel_id");
    await client.query("delete from summary_locks");
    const votes = await client.query("delete from votes returning id");
    const comments = await client.query("delete from comments returning id");
    await client.query("delete from comment_rate_limits");
    const feedback = await client.query("delete from feedback returning id");
    const signups = await client.query("delete from signups returning id");
    const deleted = {
      summaries: summaries.rowCount ?? 0,
      votes: votes.rowCount ?? 0,
      comments: comments.rowCount ?? 0,
      feedback: feedback.rowCount ?? 0,
      signups: signups.rowCount ?? 0,
    };
    await client.query("insert into admin_audit (action,metadata) values ('reset_event_data',$1)", [JSON.stringify(deleted)]);
    await client.query("commit");
    return deleted;
  } catch (error) { await client.query("rollback"); throw error; } finally { client.release(); }
}

export async function retentionPurge() {
  const [signups, feedback] = await Promise.all([
    pool().query("delete from signups where created_at < now() - interval '30 days' returning id"),
    pool().query("delete from feedback where created_at < now() - interval '30 days' returning id"),
  ]);
  await audit("retention_purge", { signups:signups.rowCount, feedback:feedback.rowCount });
  return { signups:signups.rowCount ?? 0, feedback:feedback.rowCount ?? 0 };
}

export async function audit(action: string, metadata: Record<string, unknown> = {}) {
  await pool().query("insert into admin_audit (action,metadata) values ($1,$2)", [action, JSON.stringify(metadata)]);
}

export async function withSummaryLock(panelId: string): Promise<{ panel:Panel; comments:string[]; count:number } | null> {
  const client: PoolClient = await pool().connect();
  try {
    await client.query("begin");
    const locked = await client.query(`insert into summary_locks(panel_id,attempted_at) values($1,now()) on conflict(panel_id) do update set attempted_at=now() where summary_locks.attempted_at < now()-interval '20 seconds' returning panel_id`, [panelId]);
    if (!locked.rowCount) { await client.query("rollback"); return null; }
    const p = await client.query(`select ${panelColumns} from panels where id=$1`, [panelId]);
    const comments = await client.query("select body from comments where panel_id=$1 order by created_at desc limit 80", [panelId]);
    const previous = await client.query("select at_comment_count from summaries where panel_id=$1", [panelId]);
    const total = await client.query("select count(*)::int count from comments where panel_id=$1", [panelId]);
    const count = Number(total.rows[0].count);
    if (count < 3 || count - Number(previous.rows[0]?.at_comment_count ?? 0) < 2) { await client.query("rollback"); return null; }
    await client.query("commit");
    return { panel:toPanel(p.rows[0]), comments:comments.rows.reverse().map(r=>String(r.body)), count };
  } catch (error) { await client.query("rollback"); throw error; } finally { client.release(); }
}

export async function saveSummary(panelId:string, items:string[], count:number) {
  await pool().query(`insert into summaries(panel_id,items,at_comment_count,updated_at) values($1,$2,$3,now()) on conflict(panel_id) do update set items=$2,at_comment_count=$3,updated_at=now()`, [panelId,JSON.stringify(items),count]);
}

export async function dbReady() { await pool().query("select 1"); }
