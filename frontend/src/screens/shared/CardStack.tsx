"use client";

import { useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { accountRole } from "@/lib/accounts";
import { faceVars, findInstitution, initials } from "@/lib/institutions";
import { AccountMark } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import styles from "./shared.module.css";

export interface StackAccount { name: string; type?: string; balance: number }

const visibleSheets = 3;

function CardFace({ account, amount }: { account: StackAccount; amount: string }) {
  const institution = findInstitution(account.name, account.type);
  const role = accountRole(account.type);
  const showName = !institution.logo || /\d/.test(account.name);
  return (
    <div role="group" aria-label={`Kartu ${account.name}, ${institution.kind}`} className={styles.face}
      data-card={account.name} style={faceVars(institution) as CSSProperties}>
      <div className={styles.faceTop}>
        {institution.logo ? <img src={institution.logo} alt={account.name} className={styles.faceLogo} /> : <span className={styles.faceName}>{account.name}</span>}
        <span className={styles.faceSub}>{showName && institution.logo ? `${account.name} · ${role}` : role}</span>
      </div>
      <div className={styles.faceMid} aria-hidden="true">
        {institution.kind === "Debit" && (
          <svg width="38" height="28" viewBox="0 0 38 28"><rect x="0.5" y="0.5" width="37" height="27" rx="6" fill="#E9C46A" stroke="#B8923A" /><path d="M0 10h12M0 18h12M26 10h12M26 18h12M12 0v28M26 0v28" stroke="#B8923A" strokeWidth="1.2" /></svg>
        )}
        {(institution.kind === "Debit" || institution.kind === "E-wallet") && <Glyph name="contactless" size={20} style={{ opacity: 0.8 }} />}
      </div>
      <div className={styles.faceBottom}>
        <div><small>Saldo</small><span className={styles.faceBalance}>{amount}</span></div>
        <span className={styles.faceKind}>{institution.kind}</span>
      </div>
    </div>
  );
}

export function CardStack({ accounts, front, onFront, show }: {
  accounts: StackAccount[];
  front: string;
  onFront: (name: string) => void;
  show: (value: number) => string;
}) {
  const [open, setOpen] = useState(false);
  const stack = useRef<HTMLDivElement>(null);
  const current = accounts.find((account) => account.name === front) ?? accounts[0];
  if (!current) return null;
  const others = accounts.filter((account) => account !== current).sort((a, b) => b.balance - a.balance);
  const sheets = others.length > visibleSheets ? others.slice(0, visibleSheets) : others;
  const rest = others.slice(sheets.length);

  // FLIP: measure every card, swap, then play each one back from where it was.
  const bringToFront = (name: string, alongside?: () => void) => {
    const root = stack.current;
    if (!root || typeof root.animate !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onFront(name);
      alongside?.();
      return;
    }
    const cards = () => Array.from(root.querySelectorAll<HTMLElement>("[data-card]"));
    const before = new Map(cards().map((card) => [card.dataset.card, card.getBoundingClientRect()]));
    const previous = current.name;
    flushSync(() => { onFront(name); alongside?.(); });
    for (const card of cards()) {
      const from = before.get(card.dataset.card);
      if (!from) continue;
      const to = card.getBoundingClientRect();
      const dx = from.left - to.left, dy = from.top - to.top;
      if (card.dataset.card === name) {
        // Slide the card out from under the stack, lift it, then drop it on top.
        const hidden = Math.max(0, to.height - from.height);
        card.animate([
          { transform: `translate(${dx}px, ${dy}px)`, clipPath: `inset(${hidden}px 0 0 0 round 18px)`, boxShadow: "0 2px 6px rgb(14 15 12 / 0.1)" },
          { transform: `translate(${dx + to.width * 0.28}px, ${dy * 0.55}px) rotate(5deg)`, clipPath: "inset(0 round 18px)", offset: 0.38 },
          { transform: "translate(0, -14px) rotate(-1deg) scale(1.02)", boxShadow: "0 22px 40px rgb(14 15 12 / 0.28)", offset: 0.75 },
          { transform: "none", clipPath: "inset(0 round 18px)", boxShadow: "0 10px 22px rgb(14 15 12 / 0.18)" },
        ], { duration: 680, easing: "cubic-bezier(0.33, 1, 0.68, 1)" });
      } else if (card.dataset.card === previous) {
        // The old front card sinks back into the stack once the new one has cleared it.
        card.animate([
          { transform: `translateY(${from.bottom - to.bottom}px)`, opacity: 0.5 },
          { transform: "none", opacity: 1 },
        ], { duration: 420, delay: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" });
      } else if (dx || dy) {
        card.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
          { duration: 420, delay: 120, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" });
      }
    }
  };

  return (
    <div ref={stack} className={styles.stack}>
      <CardFace account={current} amount={show(current.balance)} />
      {sheets.map((account, index) => {
        const institution = findInstitution(account.name, account.type);
        const showName = !institution.logo || /\d/.test(account.name);
        return (
          <button key={account.name} type="button" className={styles.sheet} aria-label={`Lihat rekening ${account.name}`}
            data-card={account.name} style={{ ...faceVars(institution), zIndex: 4 - index, "--shade": 0.04 + index * 0.05 } as CSSProperties}
            onClick={() => bringToFront(account.name)}>
            {institution.logo ? <img src={institution.logo} alt="" className={styles.sheetLogo} /> : <span className={styles.sheetMono} aria-hidden="true">{initials(account.name)}</span>}
            <span className={styles.sheetText}>
              {showName && <strong>{account.name}</strong>}
              <small>{accountRole(account.type)}</small>
            </span>
            <span className={styles.sheetAmount}>{show(account.balance)}</span>
          </button>
        );
      })}
      {rest.length > 0 && (
        <button type="button" data-card="" className={`${styles.sheet} ${styles.more}`} style={{ zIndex: 1 }} aria-expanded={open}
          aria-controls="more-accounts" onClick={() => setOpen(!open)}>
          <span className={styles.moreCount} aria-hidden="true">+{rest.length}</span>
          <span className={styles.sheetText}><strong>{rest.length} rekening lainnya</strong><small>{open ? "Tutup daftar" : "Lihat semua"}</small></span>
          <span className={styles.sheetAmount}>{show(rest.reduce((sum, account) => sum + account.balance, 0))}</span>
        </button>
      )}
      {open && rest.length > 0 && (
        <ul id="more-accounts" aria-label="Rekening lainnya" className={styles.moreList} style={{ marginTop: 12 }}>
          {rest.map((account) => (
            <li key={account.name}>
              <button type="button" data-card={account.name} className={styles.moreItem} aria-label={`Lihat rekening ${account.name}`}
                onClick={() => bringToFront(account.name, () => setOpen(false))}>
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
