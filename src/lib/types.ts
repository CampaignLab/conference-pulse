export type Speaker = { name: string; org: string };

export type Panel = {
  id: string;
  sortOrder: number;
  tag: string;
  timeLabel: string;
  title: string;
  chair: string;
  commentPrompt: string;
  framingQuestion: string;
  speakers: Speaker[];
  published: boolean;
};

export type VoteCounts = { hype: number; work: number; real: number };
export type Summary = { items: string[]; updatedAt: string } | null;

export type PanelPulse = {
  panel: Panel;
  comments: Array<{ id: number; body: string; createdAt: string }>;
  votes: VoteCounts;
  ballotOpen: boolean;
  summary: Summary;
};

export const VOTE_OPTIONS = [
  { key: "hype", label: "Just Hype", short: "Just Hype", emoji: "😅" },
  { key: "work", label: "Could be useful, with work", short: "Could Be, With Work", emoji: "🔧" },
  { key: "real", label: "Already useful & real", short: "Real & Useful", emoji: "✅" },
] as const;

export const INTERESTS = [
  "Volunteering with Campaign Lab",
  "Funding & partnerships",
  "Using our tools",
  "Speaking next time",
  "Just here for the AI",
] as const;

export const CONSENT_VERSION = "2026-07-16-v1";
export const CONSENT_TEXT =
  "Campaign Lab will email you the conference round-up and occasional news about its work. You can unsubscribe at any time.";
