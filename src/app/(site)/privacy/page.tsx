import type { Metadata } from "next";
import Link from "next/link";
// DRAFT: needs a lawyer's review before launch. See STATUS.md.
export const metadata: Metadata = { title: "Privacy", description: "What Clearwidth stores, why, and how to delete it." };
export default function Page() {
  return (
    <div className="text">
      <h1>Privacy</h1><p>Last changed December 31, 2026.</p>
      <h2>What we store</h2>
      <ul><li><strong>Your account:</strong> name, email address and a scrambled password.</li><li><strong>Your town&apos;s work:</strong> places, measurements, notes, photos, prices, plans, and a record of who changed what.</li><li><strong>Public comments:</strong> what people write on your draft, and their name if they give one.</li><li><strong>Safety records:</strong> sign-in sessions with internet address and browser type, and short-lived counts that stop abuse.</li><li><strong>Messages</strong> sent through the contact form.</li></ul>
      <h2>Photos</h2><p>Photos are made smaller on your device before they are sent, and that removes the record of where they were taken. Please keep people out of them. They are never shown on the public link.</p>
      <h2>If you comment on a town&apos;s plan</h2><p>Your comment and your name, if you give it, go to that town. The town may print them in the plan, and its records may be open to the public by law. Ask the town to change or remove them.</p>
      <h2>What we use it for</h2><p>To make your plan, keep your account safe, send the emails you ask for and answer you. We don&apos;t sell it, show ads, or use it for others.</p>
      <h2>Who else handles it</h2><p>The company that hosts our server, the one that sends our email, and, when you pay, Stripe, which handles your card. Card numbers never reach our server.</p>
      <h2>Cookies and your device</h2><p>One cookie keeps you signed in. Answers and photos that wait for a signal are kept in your browser until they are sent. There are no tracking cookies and no outside analytics.</p>
      <h2>How long we keep it</h2><p>Until you delete it. A sample town is deleted after 24 hours. Backups are replaced over time.</p>
      <h2>Your choices</h2><p>You can download or delete a place, a workspace or your account yourself. For anything else, <Link href="/contact">write to us</Link>.</p>
    </div>
  );
}
