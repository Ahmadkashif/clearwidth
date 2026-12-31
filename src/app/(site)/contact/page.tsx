import type { Metadata } from "next";
import { ContactForm } from "@/client/contact";
export const metadata: Metadata = { title: "Contact", description: "Write to Clearwidth." };
export default function Page() {
  return <div className="text narrow"><h1>Contact</h1><p>Ask about the product, a price for many places, or a rule you think we have wrong. For a rule, tell us the question and the section.</p><ContactForm /></div>;
}
