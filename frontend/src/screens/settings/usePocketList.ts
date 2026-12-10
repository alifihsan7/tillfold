"use client";

import { useEffect, useState } from "react";
import { getAuthToken, getPockets, type PocketItem } from "@/lib/api";
import { summarizePocketCash } from "@/lib/pocketCashSummary";

export interface AccountPockets { free: PocketItem | undefined; freeBalance: number; pockets: PocketItem[] }

export const pocketBalance = (pocket: PocketItem) => pocket.balance ?? pocket.remaining_amount ?? 0;

// The tab counts and the open tab both read pockets; one request per refresh serves both.
let shared: { key: string; request: Promise<PocketItem[]> } | null = null;

function loadPockets(refreshSignal: number) {
  const key = `${getAuthToken() ?? ""}:${refreshSignal}`;
  if (shared?.key !== key) {
    const request = getPockets().then((data) => data.pockets ?? data.items ?? []);
    request.catch(() => { if (shared?.request === request) shared = null; });
    shared = { key, request };
  }
  return shared.request;
}

export function usePocketList(refreshSignal: number) {
  const [pockets, setPockets] = useState<PocketItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let live = true;
    loadPockets(refreshSignal)
      .then((items) => { if (live) { setPockets(items); setLoaded(true); } })
      .catch(() => undefined);
    return () => { live = false; };
  }, [refreshSignal]);

  const byAccount = (accountId?: number): AccountPockets => {
    const { freePocket, freeBalance, allocatedPockets } = summarizePocketCash(pockets.filter((pocket) => pocket.account_id === accountId));
    return { free: freePocket, freeBalance, pockets: allocatedPockets };
  };

  return { pockets, loaded, byAccount };
}
