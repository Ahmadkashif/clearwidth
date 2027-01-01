import Link from "next/link";
import type { ReactNode } from "react";
import { Do } from "@/client/account-forms";
import { Menu } from "@/client/menu";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
import { dayOf } from "@/server/zone";
import { Logo } from "@/ui/logo";
import { sayDay } from "@/ui/mark";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const ws = await pageWorkspace();
  const { state, trialEndsAt, billing } = standing(ws.id);
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="top app-top">
        <Link href="/app" aria-label="Clearwidth, your places"><Logo /></Link>
        <Menu>
          <nav aria-label="Main"><Link href="/app">Places</Link><Link href="/app/barriers">Barriers</Link><Link href="/app/plan">Plan</Link><Link href="/app/prices">Prices</Link><Link href="/app/history">History</Link><Link href="/app/settings">Town</Link>{!ws.sample && <Link href="/app/account">Account</Link>}</nav>
          <div className="top-end"><span>{ws.name}</span>{!ws.sample && <Do path="/api/auth/sign-out" then="/">Sign out</Do>}</div>
        </Menu>
      </header>
      {state === "sample" && <p role="note" className="strip">This is sample data for a made-up town. It is deleted after 24 hours. <Link href="/sign-up">Create an account for your own town</Link></p>}
      {state === "trial" && billing && <p role="note" className="strip">Free trial until {sayDay(dayOf(ws, trialEndsAt))}. <Link href="/app/settings#plan">See plans</Link></p>}
      {state === "ended" && <p role="note" className="strip">Your free trial has ended. You can read and export everything. <Link href="/app/settings#plan">Choose a plan to make changes</Link></p>}
      <main id="main" className="work">{children}</main>
    </>
  );
}
