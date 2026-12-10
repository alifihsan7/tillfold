"use client";

import { useEffect, useState } from "react";
import { getPockets, type PocketItem } from "@/lib/api";
import { summarizePocketCash } from "@/lib/pocketCashSummary";

export interface AccountPockets { free: PocketItem | undefined; freeBalance: number; pockets: PocketItem[] }

export const pocketBalance = (pocket: PocketItem) => pocket.balance ?? pocket.remaining_amount ?? 0;

export function usePocketList(refreshSignal: number) {
  const [pockets, setPockets] = useState<PocketItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    getPockets(undefined, undefined, undefined, request.signal)
      .then((data) => { setPockets(data.pockets ?? data.items ?? []); setLoaded(true); })
      .catch(() => undefined);
    return () => request.abort();
  }, [refreshSignal]);

  const byAccount = (accountId?: number): AccountPockets => {
    const { freePocket, freeBalance, allocatedPockets } = summarizePocketCash(pockets.filter((pocket) => pocket.account_id === accountId));
    return { free: freePocket, freeBalance, pockets: allocatedPockets };
  };

  return { pockets, loaded, byAccount };
}
