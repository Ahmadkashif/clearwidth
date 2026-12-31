import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { product } from "@config";
import { env } from "@/server/env";
import "./globals.css";

const overpass = localFont({ src: "../../node_modules/@fontsource-variable/overpass/files/overpass-latin-wght-normal.woff2", weight: "100 900", variable: "--overpass", display: "swap" });

// The public address is only known when the server runs.
export const dynamic = "force-dynamic";
const say = "Walk your town's buildings with a phone and a tape measure. Get the ADA transition plan: barriers, fixes, costs, years and a named official.";
export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(env.appUrl),
  title: { default: `${product.name}: your town's ADA transition plan`, template: `%s | ${product.name}` },
  description: say,
  openGraph: { siteName: product.name, type: "website", description: say, images: [{ url: "/share.png", width: 1200, height: 630, alt: "A person in a wheelchair on a ramp, with its slope marked in pink survey paint" }] },
  twitter: { card: "summary_large_image" },
});
export const viewport: Viewport = { themeColor: "#1d2a27" };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={overpass.variable}><body>{children}</body></html>;
}
