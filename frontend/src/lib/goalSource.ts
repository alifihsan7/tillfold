"use client";

import { useEffect, useState } from "react";
import { getPockets, type PocketItem } from "./api";
import { summarizePocketCash } from "./pocketCashSummary";

export interface GoalSource {
  pocket_id: number | null;
  linked_account: string | null;
}

const pocketPrefix = "pocket:";
const accountPrefix = "account:";

export function goalSourceValue(source?: Partial<GoalSource> | null): string {
  if (source?.pocket_id) return `${pocketPrefix}${source.pocket_id}`;
  if (source?.linked_account) return `${accountPrefix}${source.linked_account}`;
  return "";
}

export function goalSourcePayload(value: string): GoalSource {
  if (value.startsWith(pocketPrefix)) return { pocket_id: Number(value.slice(pocketPrefix.length)), linked_account: null };
  if (value.startsWith(accountPrefix)) return { pocket_id: null, linked_account: value.slice(accountPrefix.length) };
  return { pocket_id: null, linked_account: null };
}

export function useGoalSourceOptions(accountNames: string[], accounts: { id?: number; name: string }[], open: boolean) {
  const [pockets, setPockets] = useState<(PocketItem & { owner: string })[]>([]);
  const accountKey = accounts.map((account) => account.id).join(",");

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const owned = accounts.filter((account): account is { id: number; name: string } => typeof account.id === "number");
    Promise.allSettled(owned.map(async (account) => {
      const data = await getPockets(account.id, undefined, undefined, controller.signal);
      return summarizePocketCash(data.pockets ?? data.items ?? []).allocatedPockets.map((pocket) => ({ ...pocket, owner: account.name }));
    })).then((results) => {
      if (!controller.signal.aborted) setPockets(results.flatMap((result) => result.status === "fulfilled" ? result.value : []));
    });
    return () => controller.abort();
    // accountKey stands in for the accounts array, which is rebuilt on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, accountKey]);

  return [
    { value: "", label: "Manual", description: "Progres kamu isi sendiri" },
    ...pockets.map((pocket) => ({
      value: `${pocketPrefix}${pocket.id}`,
      label: `Kantong ${pocket.name}`,
      description: `Ikut saldo kantong di ${pocket.owner}`,
    })),
    ...accountNames.map((name) => ({
      value: `${accountPrefix}${name}`,
      label: `Rekening ${name}`,
      description: `Ikut saldo rekening ${name}`,
    })),
  ];
}
