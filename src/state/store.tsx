import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import type { ProfileDetails } from "../../shared/profile";
import type { Profile, Prompt, ReportReason } from "../types";

export type Me = {
  id: string;
  email: string;
  role: "member" | "admin";
  name: string;
  age: number;
  town: string;
  prompts: Prompt[];
  interests: string[];
  hasVideo: boolean;
  videoStatus: "none" | "pending" | "approved" | "rejected";
  videoSeconds: number;
  videoUrl: string | null;
  idVerified: boolean;
  idSkipped: boolean;
  member: boolean;
  finishedIntro: boolean;
  isSample: boolean;
  ageMin: number;
  ageMax: number;
  distanceMiles: number;
  dateOfBirth?: string;
  details?: ProfileDetails;
  membershipStatus?: string;
  discoveryPaused?: boolean;
  readReceipts?: boolean;
  showTyping?: boolean;
  mediaOptIn?: boolean;
  selfieStatus?: string;
  voiceUrl?: string | null;
  interestMin?: number | null;
  siteInterestMin?: number;
};

export type ChatMessage = {
  id: string;
  from: "me" | "them";
  text: string;
  at: number;
  caution?: boolean;
  cautionNote?: string;
  kind?: string;
  mediaUrl?: string | null;
  delivery?: "sent" | "read" | null;
  editedAt?: number | null;
  held?: boolean;
  replyTo?: { id: string; text: string } | null;
  reactions?: { emoji: string; mine: boolean }[];
};

export type SparkCard = { profile: Profile; reasons: string[]; distanceLabel: string };

export type SparkState = {
  day: string;
  paused: boolean;
  heldForReplies: boolean;
  waiting: number;
  extraAvailable: number;
  density: { real: number; samples: number; showSamples: boolean };
  people: SparkCard[];
  interestThreshold?: number;
  emptyBecauseThreshold?: boolean;
  blockedByThreshold?: number;
};

export type Thread = {
  id: string;
  profile: Profile;
  messages: ChatMessage[];
  closed: { by: "me" | "them"; text: string; at: number } | null;
  unread: boolean;
  nudge: boolean;
  quietDays: number;
  typing?: boolean;
  mediaOptIn?: { mine: boolean; theirs: boolean; open: boolean };
};

type Store = {
  ready: boolean;
  me: Me | null;
  suspended: boolean;
  suspensionNote: string;
  discover: Profile[];
  spark: SparkState | null;
  threads: Thread[];
  blocks: Profile[];
  signup: (input: { email: string; password: string; name: string; dob: string; town: string; consents: Record<string, boolean> }) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  saveAbout: (prompts: Prompt[], interests: string[]) => Promise<void>;
  uploadVideo: (blob: Blob, seconds: number) => Promise<void>;
  verifyId: () => Promise<void>;
  skipId: () => Promise<void>;
  finishIntro: () => Promise<void>;
  join: () => Promise<void>;
  like: (profileId: string) => Promise<{ matched: boolean; matchId: string | null }>;
  pass: (profileId: string) => Promise<void>;
  undoPass: (profileId: string) => Promise<void>;
  clearPasses: () => Promise<void>;
  link: "live" | "reconnecting" | "offline";
  send: (matchId: string, text: string, replyTo?: string) => Promise<void>;
  editMessage: (matchId: string, messageId: string, text: string) => Promise<void>;
  react: (matchId: string, messageId: string, emoji: string) => Promise<void>;
  sendVoice: (matchId: string, blob: Blob) => Promise<void>;
  sendClip: (matchId: string, blob: Blob) => Promise<void>;
  allowMedia: (matchId: string) => Promise<void>;
  uploadVoice: (blob: Blob, seconds: number) => Promise<void>;
  closeChat: (matchId: string, text: string) => Promise<void>;
  stillKeen: (matchId: string) => Promise<void>;
  markRead: (matchId: string) => Promise<void>;
  loadChat: (matchId: string) => Promise<void>;
  reportPerson: (profileId: string, reason: ReportReason, note: string) => Promise<string>;
  blockPerson: (profileId: string) => Promise<void>;
  unblockPerson: (profileId: string) => Promise<void>;
  savePreferences: (input: { ageMin: number; ageMax: number; distanceMiles: number }) => Promise<void>;
  saveDetails: (details: Partial<ProfileDetails>) => Promise<void>;
  focus: (paused: boolean) => Promise<void>;
  cancelMembership: (reason: string, note?: string) => Promise<void>;
};

const AppContext = createContext<Store | null>(null);

export function Provider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [suspended, setSuspended] = useState(false);
  const [suspensionNote, setSuspensionNote] = useState("");
  const [discover, setDiscover] = useState<Profile[]>([]);
  const [spark, setSpark] = useState<SparkState | null>(null);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [blocks, setBlocks] = useState<Profile[]>([]);
  const [link, setLink] = useState<"live" | "reconnecting" | "offline">("live");
  const refreshRef = useRef<(next?: Me | null) => Promise<void>>(async () => undefined);

  async function refresh(next = me) {
    if (!next?.finishedIntro) {
      setDiscover([]);
      setSpark(null);
      setThreads([]);
      setBlocks([]);
      return;
    }
    const [sparkData, chats, blocked] = await Promise.all([
      api<SparkState>("/api/spark"),
      api<{ chats: Thread[] }>("/api/chats"),
      api<{ people: Profile[] }>("/api/blocks"),
    ]);
    setSpark(sparkData);
    setDiscover(sparkData.people.map((card) => card.profile));
    setThreads(chats.chats);
    setBlocks(blocked.people);
  }
  refreshRef.current = refresh;

  useEffect(() => {
    api<{ me: Me; suspended?: boolean; suspensionNote?: string }>("/api/me")
      .then(async (data) => {
        setMe(data.me);
        setSuspended(Boolean(data.suspended));
        setSuspensionNote(data.suspensionNote ?? "");
        if (data.me.finishedIntro && !data.suspended) await refresh(data.me);
      })
      .catch(() => setMe(null))
      .finally(() => setReady(true));
    // Initial load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!me?.finishedIntro || suspended) return;
    let stopped = false;
    let source: EventSource | null = null;
    let last = "";
    let wait = 1000;
    let timer = 0;
    const open = () => {
      if (stopped) return;
      source = new EventSource("/api/stream");
      source.onopen = () => {
        wait = 1000;
        setLink("live");
      };
      source.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as { rev?: string };
          if (!data.rev || data.rev === last) return;
          const first = last === "";
          last = data.rev;
          if (!first) void refreshRef.current(me);
        } catch {
          // A bad frame should not tear the chat down.
        }
      };
      source.onerror = () => {
        source?.close();
        if (stopped) return;
        setLink(navigator.onLine ? "reconnecting" : "offline");
        timer = window.setTimeout(open, wait);
        wait = Math.min(wait * 2, 12000);
      };
    };
    open();
    return () => {
      stopped = true;
      source?.close();
      window.clearTimeout(timer);
    };
  }, [me?.id, me?.finishedIntro, suspended]);

  async function adopt(data: { me: Me }) {
    setMe(data.me);
    if (data.me.finishedIntro) await refresh(data.me);
  }

  const store: Store = {
    ready,
    me,
    link,
    suspended,
    suspensionNote,
    discover,
    spark,
    threads,
    blocks,
    signup: async (input) => adopt(await api("/api/auth/signup", { method: "POST", body: JSON.stringify(input) })),
    login: async (email, password) => adopt(await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) })),
    logout: async () => {
      await api("/api/auth/logout", { method: "POST" });
      setMe(null);
      setSuspended(false);
      setDiscover([]);
      setSpark(null);
      setThreads([]);
      setBlocks([]);
    },
    refresh: async () => {
      const data = await api<{ me: Me }>("/api/me");
      await adopt(data);
    },
    saveAbout: async (prompts, interests) => adopt(await api("/api/me/profile", { method: "PATCH", body: JSON.stringify({ prompts, interests }) })),
    uploadVideo: async (blob, seconds) => {
      const response = await fetch("/api/me/video", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": blob.type || "video/webm", "x-video-seconds": String(seconds), "x-fireside": "1" },
        body: blob,
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; me?: Me };
      if (!response.ok || !data.me) throw new Error(data.error || "We couldn’t save that intro.");
      await adopt({ me: data.me });
    },
    verifyId: async () => adopt(await api("/api/me/verification", { method: "POST" })),
    skipId: async () => adopt(await api("/api/me/verification/skip", { method: "POST" })),
    finishIntro: async () => adopt(await api("/api/me/finish", { method: "POST" })),
    join: async () => {
      await api("/api/me/membership", { method: "POST" });
      await adopt(await api("/api/me/finish", { method: "POST" }));
    },
    like: async (profileId) => {
      const result = await api<{ matched: boolean; matchId: string | null }>(`/api/discover/${profileId}/like`, { method: "POST" });
      await refresh(me);
      return result;
    },
    pass: async (profileId) => {
      await api(`/api/discover/${profileId}/pass`, { method: "POST" });
      await refresh(me);
    },
    undoPass: async (profileId) => {
      await api(`/api/discover/${profileId}/pass`, { method: "DELETE" });
      await refresh(me);
    },
    clearPasses: async () => {
      await api("/api/passes", { method: "DELETE" });
      await refresh(me);
    },
    send: async (matchId, text, replyTo) => {
      const data = await api<{ chat: Thread }>(`/api/chats/${matchId}/messages`, { method: "POST", body: JSON.stringify({ text, replyTo }) });
      setThreads((current) => current.map((thread) => (thread.id === matchId ? data.chat : thread)));
    },
    editMessage: async (matchId, messageId, text) => {
      const data = await api<{ chat: Thread }>(`/api/chats/${matchId}/messages/${messageId}`, { method: "PATCH", body: JSON.stringify({ text }) });
      setThreads((current) => current.map((thread) => (thread.id === matchId ? data.chat : thread)));
    },
    react: async (matchId, messageId, emoji) => {
      const data = await api<{ chat: Thread }>(`/api/chats/${matchId}/messages/${messageId}/react`, { method: "POST", body: JSON.stringify({ emoji }) });
      setThreads((current) => current.map((thread) => (thread.id === matchId ? data.chat : thread)));
    },
    sendVoice: async (matchId, blob) => {
      const response = await fetch(`/api/chats/${matchId}/voice`, { method: "POST", credentials: "include", headers: { "content-type": blob.type || "audio/webm", "x-fireside": "1" }, body: blob });
      const data = (await response.json()) as { chat?: Thread; error?: string };
      if (!response.ok || !data.chat) throw new Error(data.error || "That voice note didn’t send.");
      setThreads((current) => current.map((thread) => (thread.id === matchId ? data.chat! : thread)));
    },
    sendClip: async (matchId, blob) => {
      const response = await fetch(`/api/chats/${matchId}/media`, { method: "POST", credentials: "include", headers: { "content-type": blob.type || "video/webm", "x-fireside": "1" }, body: blob });
      const data = (await response.json()) as { chat?: Thread; error?: string };
      if (!response.ok || !data.chat) throw new Error(data.error || "That clip didn’t send.");
      setThreads((current) => current.map((thread) => (thread.id === matchId ? data.chat! : thread)));
    },
    allowMedia: async (matchId) => {
      const data = await api<{ chat: Thread }>(`/api/chats/${matchId}/media-opt-in`, { method: "POST" });
      setThreads((current) => current.map((thread) => (thread.id === matchId ? data.chat : thread)));
    },
    uploadVoice: async (blob, seconds) => {
      const response = await fetch("/api/me/voice", { method: "POST", credentials: "include", headers: { "content-type": blob.type || "audio/webm", "x-audio-seconds": String(seconds), "x-fireside": "1" }, body: blob });
      const data = (await response.json()) as { me?: Me; error?: string };
      if (!response.ok || !data.me) throw new Error(data.error || "We couldn’t save that voice intro.");
      await adopt({ me: data.me });
    },
    closeChat: async (matchId, text) => {
      const data = await api<{ chat: Thread }>(`/api/chats/${matchId}/close`, { method: "POST", body: JSON.stringify({ text }) });
      setThreads((current) => current.map((thread) => (thread.id === matchId ? data.chat : thread)));
    },
    stillKeen: async (matchId) => {
      const data = await api<{ chat: Thread }>(`/api/chats/${matchId}/keen`, { method: "POST" });
      setThreads((current) => current.map((thread) => (thread.id === matchId ? data.chat : thread)));
    },
    markRead: async (matchId) => {
      await api(`/api/chats/${matchId}/read`, { method: "POST" });
      setThreads((current) => current.map((thread) => (thread.id === matchId ? { ...thread, unread: false } : thread)));
    },
    loadChat: async (matchId) => {
      const data = await api<{ chat: Thread }>(`/api/chats/${matchId}`);
      setThreads((current) => {
        const rest = current.filter((thread) => thread.id !== matchId);
        return [data.chat, ...rest];
      });
    },
    reportPerson: async (profileId, reason, note) => {
      const data = await api<{ message: string }>(`/api/users/${profileId}/report`, {
        method: "POST",
        body: JSON.stringify({ reason, note }),
      });
      return data.message;
    },
    blockPerson: async (profileId) => {
      await api(`/api/users/${profileId}/block`, { method: "POST" });
      await refresh(me);
    },
    unblockPerson: async (profileId) => {
      await api(`/api/users/${profileId}/block`, { method: "DELETE" });
      await refresh(me);
    },
    savePreferences: async (input) => {
      await adopt(await api("/api/me/profile", { method: "PATCH", body: JSON.stringify(input) }));
    },
    saveDetails: async (details) => {
      await adopt(await api("/api/me/profile", { method: "PATCH", body: JSON.stringify({ details }) }));
    },
    focus: async (paused) => {
      await adopt(await api("/api/me/focus", { method: "POST", body: JSON.stringify({ paused }) }));
      await refresh(me);
    },
    cancelMembership: async (reason, note) => {
      await adopt(await api("/api/me/cancel", { method: "POST", body: JSON.stringify({ reason, note }) }));
    },
  };

  return <AppContext.Provider value={store}>{children}</AppContext.Provider>;
}

export function useApp(): Store {
  const store = useContext(AppContext);
  if (!store) throw new Error("useApp must be used within Provider");
  return store;
}
