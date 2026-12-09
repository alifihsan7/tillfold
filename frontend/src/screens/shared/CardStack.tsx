"use client";

import { useState, type CSSProperties } from "react";
import { accountRole } from "@/lib/accounts";
import { faceVars, findInstitution } from "@/lib/institutions";
import { AccountMark } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import styles from "./shared.module.css";

export interface StackAccount { name: string; type?: string; balance: number }

const visibleSheets = 3;

// Every account is the same card; only its slot changes, so a swap is a plain slide with nothing to morph.
function Card({ account, amount, slot, front, onPick }: {
  account: StackAccount;
  amount: string;
  slot: number;
  front: boolean;
  onPick: () => void;
}) {
  const institution = findInstitution(account.name, account.type);
  const role = accountRole(account.type);
  const showName = !institution.logo || /\d/.test(account.name);
  return (
    <button type="button" className={styles.card} data-front={front || undefined}
      aria-label={front ? `Kartu ${account.name}, ${institution.kind}` : `Lihat rekening ${account.name}`}
      aria-current={front || undefined} onClick={front ? undefined : onPick}
      style={{ ...faceVars(institution), "--slot": slot, zIndex: slot + 1 } as CSSProperties}>
      <span className={styles.cardHead}>
        {institution.logo ? <img src={institution.logo} alt="" className={styles.faceLogo} /> : <span className={styles.faceName}>{account.name}</span>}
        <span className={styles.cardRole}>{showName && institution.logo ? `${account.name} · ${role}` : role}</span>
        <span className={styles.cardPeek} aria-hidden={front || undefined}>{amount}</span>
      </span>
      <span className={styles.faceMid} aria-hidden="true">
        {institution.kind === "Debit" && (
          <svg width="38" height="28" viewBox="0 0 38 28"><rect x="0.5" y="0.5" width="37" height="27" rx="6" fill="#E9C46A" stroke="#B8923A" /><path d="M0 10h12M0 18h12M26 10h12M26 18h12M12 0v28M26 0v28" stroke="#B8923A" strokeWidth="1.2" /></svg>
        )}
        {(institution.kind === "Debit" || institution.kind === "E-wallet") && <Glyph name="contactless" size={20} style={{ opacity: 0.8 }} />}
      </span>
      <span className={styles.faceBottom} aria-hidden={!front || undefined}>
        <span><small>Saldo</small><span className={styles.faceBalance}>{amount}</span></span>
        <span className={styles.faceKind}>{institution.kind}</span>
      </span>
    </button>
  );
}

export function CardStack({ accounts, front, onFront, show }: {
  accounts: StackAccount[];
  front: string;
  onFront: (name: string) => void;
  show: (value: number) => string;
}) {
  const [open, setOpen] = useState(false);
  const current = accounts.find((account) => account.name === front) ?? accounts[0];
  if (!current) return null;
  const others = accounts.filter((account) => account !== current).sort((a, b) => b.balance - a.balance);
  const behind = others.slice(0, visibleSheets);
  const rest = others.slice(behind.length);
  // Back cards fill the top slots, the front card takes the last one; DOM order stays fixed so React keeps each card.
  const slotOf = new Map([...behind.map((account, index) => [account.name, index] as const), [current.name, behind.length]]);
  const deck = accounts.filter((account) => slotOf.has(account.name));

  return (
    <div className={styles.stack}>
      <div className={styles.deck} style={{ "--slots": behind.length } as CSSProperties}>
        {deck.map((account) => (
          <Card key={account.name} account={account} amount={show(account.balance)} slot={slotOf.get(account.name) ?? 0}
            front={account === current} onPick={() => onFront(account.name)} />
        ))}
      </div>
      {rest.length > 0 && (
        <button type="button" className={styles.more} aria-expanded={open}
          aria-controls="more-accounts" onClick={() => setOpen(!open)}>
          <span className={styles.moreCount} aria-hidden="true">+{rest.length}</span>
          <span className={styles.moreText}><strong>{rest.length} rekening lainnya</strong><small>{open ? "Tutup daftar" : "Lihat semua"}</small></span>
          <span className={styles.moreAmount}>{show(rest.reduce((sum, account) => sum + account.balance, 0))}</span>
        </button>
      )}
      {open && rest.length > 0 && (
        <ul id="more-accounts" aria-label="Rekening lainnya" className={styles.moreList}>
          {rest.map((account) => (
            <li key={account.name}>
              <button type="button" className={styles.moreItem} aria-label={`Lihat rekening ${account.name}`}
                onClick={() => { onFront(account.name); setOpen(false); }}>
                <AccountMark name={account.name} type={account.type} size={32} />
                <span><strong>{account.name}</strong><small>{accountRole(account.type)}</small></span>
                <strong>{show(account.balance)}</strong>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
