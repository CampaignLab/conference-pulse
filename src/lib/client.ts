"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export function deviceId(): string {
  const key = "conference-pulse-device";
  let value = localStorage.getItem(key);
  if (!value) { value = crypto.randomUUID(); localStorage.setItem(key, value); }
  return value;
}

export async function api<T>(url:string, init?:RequestInit):Promise<T> {
  const response = await fetch(url, { ...init, headers:{ "Content-Type":"application/json", ...init?.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data;
}

export function usePolling<T>(url:string, interval:number) {
  const [data,setData] = useState<T|null>(null);
  const [error,setError] = useState("");
  const failures = useRef(0);
  const load = useCallback(async () => {
    try { setData(await api<T>(url)); setError(""); failures.current=0; }
    catch (e) { setError(e instanceof Error ? e.message : "Live updates unavailable"); failures.current++; }
  },[url]);
  useEffect(() => { let timer:ReturnType<typeof setTimeout>; let active=true; const poll=async()=>{ await load(); if(active) timer=setTimeout(poll, Math.min(interval*2**failures.current, 30_000)); }; poll(); return()=>{active=false;clearTimeout(timer);}; },[load,interval]);
  return { data,error,reload:load };
}
