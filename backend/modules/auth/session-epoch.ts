import { getDb } from "@/lib/db";

export const SESSION_EPOCH_CLAIM = "__epoch";

export async function getSessionEpoch(userId: string): Promise<number> {
  const db = getDb();
  const row = await db.user.findUnique({ where: { id: userId }, select: { sessionEpoch: true } });
  return row?.sessionEpoch ?? 0;
}

export async function bumpSessionEpoch(userId: string): Promise<number> {
  const db = getDb();
  const updated = await db.user.update({
    where: { id: userId },
    data: { sessionEpoch: { increment: 1 } },
    select: { sessionEpoch: true },
  });
  return updated.sessionEpoch;
}

export async function markSessionEpoch(userId: string): Promise<number> {
  return getSessionEpoch(userId);
}
