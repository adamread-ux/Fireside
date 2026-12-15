const typing = new Map<string, number>();

export function markTyping(matchId: string, userId: string) {
  typing.set(`${matchId}:${userId}`, Date.now());
}

export function typingNow(matchId: string, userId: string): boolean {
  const at = typing.get(`${matchId}:${userId}`) ?? 0;
  return Date.now() - at < 4_000;
}
