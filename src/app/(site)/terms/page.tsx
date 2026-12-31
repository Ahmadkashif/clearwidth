import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export const metadata: Metadata = { title: "Terms", description: "The terms for using Clearwidth." };
export default function Page() {
  return (
    <div className="text">
      <h1>Terms</h1><p>Last changed December 31, 2026.</p>
      <h2>What you get</h2><p>Clearwidth helps you survey places, compare measurements with public federal Standards, and write a transition plan. You may use it for the town or agency you work for or advise.</p>
      <h2>What it is not</h2><p>It is not legal advice, an inspection, or a certificate that a place is accessible. It does not cover every rule, and it does not cover state or local codes. The town checks its measurements and decides what goes in its plan.</p>
      <h2>Costs</h2><p>Planning prices come from other towns&apos; public plans. They are not offers or bids.</p>
      <h2>Your content</h2><p>What you enter stays yours. You give us permission to store and show it so that the service works. Don&apos;t upload things you have no right to use.</p>
      <h2>Fair use</h2><p>Don&apos;t try to reach other people&apos;s data, overload the service, or use it to harass anyone.</p>
      <h2>Paying and stopping</h2><p>The trial lasts {product.trialDays} days and needs no card. Paid plans are charged each month until you cancel, and work until the end of the month you paid for. You can export everything at any time.</p>
      <h2>If something goes wrong</h2><p>We work to keep the service correct and running, but we can&apos;t promise that it never fails. As far as the law allows, we are not responsible for losses beyond what you paid us in the last 12 months.</p>
      <p>Questions? <Link href="/contact">Write to us</Link>.</p>
    </div>
  );
}
