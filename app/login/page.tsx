import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AuthForm } from "@/components/auth/AuthForm";
import { safeNext } from "@/lib/auth/safe-next";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; mode?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const session = await auth().catch(() => null);
  if (session?.user?.id) redirect(next);
  return (
    <div className="stagger-rise flex min-h-[60vh] items-center justify-center py-10">
      <AuthForm next={next} initialMode={sp.mode === "up" ? "up" : "in"} />
    </div>
  );
}
