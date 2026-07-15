import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = { title:"AI & Campaigning — Conference Pulse", description:"Live pulse for Campaign Lab's AI & Campaigning conference." };

export default function RootLayout({ children }:{ children:React.ReactNode }) {
  return <html lang="en"><body><nav className="top-nav" aria-label="Main navigation"><Link href="/">Home</Link><Link href="/screen">Big Screen</Link><Link href="/join">Join Us</Link></nav>{children}</body></html>;
}
