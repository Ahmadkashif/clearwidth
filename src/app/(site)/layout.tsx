import Link from "next/link";
import type { ReactNode } from "react";
import { Do } from "@/client/account-forms";
import { Menu } from "@/client/menu";
import { pageUser } from "@/server/page";
import { Logo } from "@/ui/logo";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const who = await pageUser();
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="top">
        <Link href="/" aria-label="Clearwidth home"><Logo /></Link>
        <Menu>
          <nav aria-label="Main"><Link href="/how-it-works">How it works</Link><Link href="/method">Method</Link><Link href="/pricing">Pricing</Link><Link href="/help">Help</Link></nav>
          <p className="top-end">{who ? <Link href="/app" className="button">Open my places</Link> : <><Link href="/sign-in">Sign in</Link><Link href="/sign-up" className="button">Create account</Link></>}</p>
        </Menu>
      </header>
      <main id="main">{children}</main>
      <footer className="foot">
        <div><Logo /><p>Clearwidth is not run by any government office, and it does not give legal advice. The town decides what goes in its plan.</p></div>
        <nav aria-label="More"><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
        {!who && <Do path="/api/sample" then="/app">Try the sample town</Do>}
      </footer>
    </>
  );
}
