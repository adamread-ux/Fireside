import { cautionCopy } from "../shared/safety.ts";
import { all, get } from "./db.ts";
import { blockedEither, loadProfile, matchBetween, toPublic, type ProfileRow } from "./people.ts";
import { typingNow } from "./presence.ts";

const SILENCE_MS = 3 * 24 * 60 * 60 * 1000;

type MessageRow = {
  id: string;
  sender_id: string;
  body: string;
  created_at: number;
  reply_to: string | null;
  edited_at: number | null;
  kind: string;
  media_path: string | null;
  held: number;
  caution: number;
  caution_kinds: string;
};

export function loadMatch(userId: string, matchId: string | undefined) {
  if (!matchId) return undefined;
  const match = get<{ id: string; user_a: string; user_b: string; created_at: number }>("SELECT * FROM matches WHERE id = ?", matchId);
  if (!match || (match.user_a !== userId && match.user_b !== userId)) return undefined;
  return match;
}

export function chatsFor(userId: string) {
  const matches = all<{ id: string }>(
    "SELECT id FROM matches WHERE user_a = ? OR user_b = ? ORDER BY created_at DESC",
    userId,
    userId,
  );
  return matches.map((match) => chatFor(userId, match.id)).filter((chat) => chat != null);
}

export function chatFor(userId: string, matchId: string) {
  const match = loadMatch(userId, matchId);
  if (!match) return null;
  const otherId = match.user_a === userId ? match.user_b : match.user_a;
  const other = loadProfile(otherId);
  if (!other) return null;
  if (blockedEither(userId, otherId) || other.suspended_at) return null;
  const messages = all<MessageRow>(
    "SELECT id, sender_id, body, created_at, reply_to, edited_at, kind, media_path, held, caution, caution_kinds FROM messages WHERE match_id = ? ORDER BY created_at ASC",
    match.id,
  );
  const ids = messages.map((message) => message.id);
  const reactions = ids.length
    ? all<{ message_id: string; user_id: string; emoji: string }>(
        `SELECT message_id, user_id, emoji FROM reactions WHERE message_id IN (${ids.map(() => "?").join(",")})`,
        ...ids,
      )
    : [];
  const closed = get<{ closed_by: string; note: string; created_at: number }>("SELECT * FROM chat_closures WHERE match_id = ?", match.id);
  const read = get<{ read_at: number }>("SELECT read_at FROM reads WHERE user_id = ? AND match_id = ?", userId, match.id);
  const theirRead = get<{ read_at: number }>("SELECT read_at FROM reads WHERE user_id = ? AND match_id = ?", otherId, match.id);
  const me = loadProfile(userId);
  const last = messages[messages.length - 1];
  const nudge = Boolean(last && !closed && last.sender_id !== userId && Date.now() - last.created_at >= SILENCE_MS);
  const unread = Boolean(last && last.sender_id !== userId && (!read || read.read_at < last.created_at));
  const byId = new Map(messages.map((message) => [message.id, message]));
  return {
    id: match.id,
    profile: toPublic(other, userId, { matched: true }),
    messages: messages.map((message) => serializeMessage(message, userId, other, theirRead?.read_at ?? 0, byId, reactions)),
    closed: closed ? { by: closed.closed_by === userId ? "me" : "them", text: closed.note, at: closed.created_at } : null,
    unread,
    nudge,
    quietDays: last ? Math.floor((Date.now() - last.created_at) / (24 * 60 * 60 * 1000)) : 0,
    typing: Boolean(me && other.show_typing !== 0 && typingNow(match.id, otherId)),
    mediaOptIn: mediaState(match.id, userId, otherId),
    readyToMeet: otherDetailsPace(other) === "meet_soon",
  };
}

function otherDetailsPace(other: ProfileRow): string {
  try {
    return (JSON.parse(other.details || "{}") as { pace?: string }).pace ?? "";
  } catch {
    return "";
  }
}

function mediaState(matchId: string, userId: string, otherId: string) {
  const mine = Boolean(get("SELECT 1 AS ok FROM media_optins WHERE match_id = ? AND user_id = ?", matchId, userId));
  const theirs = Boolean(get("SELECT 1 AS ok FROM media_optins WHERE match_id = ? AND user_id = ?", matchId, otherId));
  return { mine, theirs, open: mine && theirs };
}

function serializeMessage(
  message: MessageRow,
  userId: string,
  other: ProfileRow,
  theirReadAt: number,
  byId: Map<string, MessageRow>,
  reactions: { message_id: string; user_id: string; emoji: string }[],
) {
  const mine = message.sender_id === userId;
  const held = message.held === 1 && !mine;
  const reply = message.reply_to ? byId.get(message.reply_to) : undefined;
  const kinds = message.caution_kinds ? message.caution_kinds.split(",").filter(Boolean) : [];
  const receipt = mine && other.read_receipts === 1 && theirReadAt >= message.created_at;
  return {
    id: message.id,
    from: mine ? "me" : "them",
    text: held ? "" : message.body,
    at: message.created_at,
    kind: message.kind || "text",
    editedAt: message.edited_at,
    held,
    mediaUrl: !held && message.media_path ? `/api/message-media/${message.id}` : null,
    caution: message.caution === 1 && !mine,
    cautionNote: message.caution === 1 && !mine ? cautionCopy(kinds) : "",
    delivery: mine ? (receipt ? "read" : "sent") : null,
    replyTo: reply
      ? { id: reply.id, text: reply.body.slice(0, 80), from: reply.sender_id === userId ? "me" : "them" }
      : null,
    reactions: reactions
      .filter((reaction) => reaction.message_id === message.id)
      .map((reaction) => ({ emoji: reaction.emoji, mine: reaction.user_id === userId })),
  };
}

export function waitingOnYou(userId: string): number {
  return chatsFor(userId).filter((chat) => !chat.closed && chat.messages.length > 0 && chat.messages[chat.messages.length - 1]?.from === "them").length;
}

export function findMatchBetween(a: string, b: string) {
  return matchBetween(a, b);
}
