import { handlers } from "@/lib/auth";

// Prisma + Argon2 require the Node runtime — never edge (plan §2b).
export const runtime = "nodejs";

export const { GET, POST } = handlers;
