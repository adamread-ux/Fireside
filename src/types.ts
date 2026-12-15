export type Prompt = {
  question: string;
  answer: string;
};

export type Motif =
  | "arch"
  | "cup"
  | "river"
  | "leaf"
  | "wave"
  | "book"
  | "trees"
  | "shell"
  | "pencil"
  | "wheel";

export type Profile = {
  id: string;
  name: string;
  age: number;
  town: string;
  prompts: Prompt[];
  interests: string[];
  likesYou: boolean;
  opener: string;
  intro: { at: number; text: string }[];
  visual: { from: string; to: string };
  motif: Motif;
  idVerified: boolean;
  videoUrl?: string | null;
  isSample?: boolean;
  intention?: string;
  pace?: string;
  hasChildren?: string;
  activityLabel?: string;
  distanceLabel?: string;
  story?: string;
};

export type ReportReason = "fake" | "impersonation" | "inappropriate" | "harassment" | "underage" | "scam" | "other";

export type ReportStatus = "open" | "dismissed" | "suspended";

export type Report = {
  id: string;
  profileId: string;
  reason: ReportReason;
  note: string;
  at: number;
  status: ReportStatus;
};

export type Me = {
  name: string;
  age: number;
  town: string;
  prompts: Prompt[];
  interests: string[];
  hasVideo: boolean;
  videoSeconds: number;
  member: boolean;
  finishedIntro: boolean;
  idVerified: boolean;
};

export type Decision = "like" | "pass";

export type ChatMessage = {
  id: string;
  from: "me" | "them";
  text: string;
  at: number;
};

export type Thread = {
  profileId: string;
  messages: ChatMessage[];
  closed?: { by: "me" | "them"; text: string; at: number };
  unread?: boolean;
};
