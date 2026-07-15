"use client";

import { GearSix } from "@phosphor-icons/react";
import Link from "next/link";

export function MainNav() {
  return (
    <nav className="top-nav" aria-label="Main navigation">
      <Link href="/">Home</Link>
      <Link href="/screen">Big Screen</Link>
      <Link href="/join">Join Us</Link>
      <Link className="admin-nav" href="/admin" aria-label="Organiser settings" title="Organiser settings">
        <GearSix aria-hidden="true" size={17} weight="bold" />
      </Link>
    </nav>
  );
}
