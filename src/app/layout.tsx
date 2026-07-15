import type { Metadata } from "next";
import { MainNav } from "@/components/main-nav";
import "./globals.css";

export const metadata: Metadata = { title:"AI & Campaigning — Conference Pulse", description:"Live pulse for Campaign Lab's AI & Campaigning conference." };

export default function RootLayout({ children }:{ children:React.ReactNode }) {
  return <html lang="en"><body><MainNav />{children}</body></html>;
}
