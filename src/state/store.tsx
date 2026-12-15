import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";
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
};

export type ChatMessage = { id: string; from: "me" | "them"; text: string; at: number };

export type Thread = {
  id: string;
  profile: Profile;
  messages: ChatMessage[];
  closed: { by: "me" | "them"; text: string; at: number } | null;
  unread: boolean;
  nudge: boolean;
  quietDays: number;
};

type Store = {
  ready: boolean;
  me: Me | null;
  discover: Profile[];
  threads: Thread[];
  blocks: Profile[];
  signup: (input: { email: string; password: string; name: string; age: number; town: string }) => Promise<void>;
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
  send: (matchId: string, text: string) => Promise<void>;
  closeChat: (matchId: string, text: string) => Promise<void>;
  stillKeen: (matchId: string) => Promise<void>;
  markRead: (matchId: string) => Promise<void>;
  loadChat: (matchId: string) => Promise<void>;
  reportPerson: (profileId: string, reason: ReportReason, note: string) => Promise<string>;
  blockPerson: (profileId: string) => Promise<void>;
  unblockPerson: (profileId: string) => Promise<void>;
  savePreferences: (input: { ageMin: number; ageMax: number; distanceMiles: number }) => Promise<void>;
};

const AppContext = createContext<Store | null>(null);

export function Provider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [discover, setDiscover] = useState<Profile[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [blocks, setBlocks] = useState<Profile[]>([]);

  async function refresh(next = me) {
    if (!next?.finishedIntro) {
      setDiscover([]);
      setThreads([]);
      setBlocks([]);
      return;
    }
    const [people, chats, blocked] = await Promise.all([
      api<{ people: Profile[] }>("/api/discover"),
      api<{ chats: Thread[] }>("/api/chats"),
      api<{ people: Profile[] }>("/api/blocks"),
    ]);
    setDiscover(people.people);
    setThreads(chats.chats);
    setBlocks(blocked.people);
  }

  useEffect(() => {
    api<{ me: Me }>("/api/me")
      .then(async (data) => {
        setMe(data.me);
        if (data.me.finishedIntro) await refresh(data.me);
      })
      .catch(() => setMe(null))
      .finally(() => setReady(true));
    // Initial load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function adopt(data: { me: Me }) {
    setMe(data.me);
    if (data.me.finishedIntro) await refresh(data.me);
  }

  const store: Store = {
    ready,
    me,
    discover,
    threads,
    blocks,
    signup: async (input) => adopt(await api("/api/auth/signup", { method: "POST", body: JSON.stringify(input) })),
    login: async (email, password) => adopt(await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) })),
    logout: async () => {
      await api("/api/auth/logout", { method: "POST" });
      setMe(null);
      setDiscover([]);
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
        headers: { "content-type": blob.type || "video/webm", "x-video-seconds": String(seconds) },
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
    send: async (matchId, text) => {
      const data = await api<{ chat: Thread }>(`/api/chats/${matchId}/messages`, { method: "POST", body: JSON.stringify({ text }) });
      setThreads((current) => current.map((thread) => (thread.id === matchId ? data.chat : thread)));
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
  };

  return <AppContext.Provider value={store}>{children}</AppContext.Provider>;
}

export function useApp(): Store {
  const store = useContext(AppContext);
  if (!store) throw new Error("useApp must be used within Provider");
  return store;
}
