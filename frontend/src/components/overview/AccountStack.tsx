"use client";

import { useState, type CSSProperties } from "react";
import { ArrowLeftRight, Check } from "@/components/icons";
import { HiddenAmount } from "@/components/ui/HiddenAmount";
import { findInstitution, initials, type Institution } from "@/lib/institutions";
import styles from "./overview.module.css";

export interface StackAccount {
  id?: number;
  name: string;
  balance: number;
  type?: string;
  role: string;
}

interface AccountStackProps {
  accounts: StackAccount[];
  featuredName?: string;
  hidden: boolean;
  formatRupiah: (value: number) => string;
  onManage: () => void;
  onReconcile: (id: number) => void;
  onTransfer?: (name: string) => void;
}

const visibleSheets = 3;

function faceStyle(institution: Institution, extra?: Record<string, string | number>) {
  return {
    "--card-start": institution.face[0],
    "--card-end": institution.face[1],
    "--card-ink": institution.ink,
    "--logo-filter": institution.ink === "#ffffff" ? "brightness(0) invert(1)" : "brightness(0)",
    ...extra,
  } as CSSProperties;
}

export function AccountStack({
  accounts, featuredName, hidden, formatRupiah, onManage, onReconcile, onTransfer,
}: AccountStackProps) {
  const [selected, setSelected] = useState<string>();
  const [showRest, setShowRest] = useState(false);
  const amount = (value: number) => hidden ? <HiddenAmount /> : formatRupiah(value);

  if (accounts.length === 0) return null;

  const front = accounts.find((account) => account.name === selected)
    ?? accounts.find((account) => account.name === featuredName) ?? accounts[0];
  const others = accounts.filter((account) => account !== front).sort((a, b) => b.balance - a.balance);
  const sheets = others.length > visibleSheets + 1 ? others.slice(0, visibleSheets) : others;
  const rest = others.slice(sheets.length);
  const frontInstitution = findInstitution(front.name, front.type);
  const pick = (name: string) => { setSelected(name); setShowRest(false); };

  return (
    <section className={`${styles.panel} ${styles.wallet} motion-rise`} style={{ "--order": 3 } as CSSProperties}
      aria-labelledby="wallet-title">
      <div className={`${styles.panelHead} ${styles.walletHead}`}>
        <h2 id="wallet-title" className={styles.panelTitle}>
          Rekening kas<span className={styles.count}>{accounts.length} rekening</span>
        </h2>
        <button type="button" className={`${styles.pill} ${styles.pillLight}`} onClick={onManage} aria-label="Kelola rekening">
          Kelola
        </button>
      </div>

      <div className={styles.stack}>
        <div key={front.name} role="group" aria-label={`Rekening ${front.name}`} className={styles.card}
          style={faceStyle(frontInstitution, { zIndex: sheets.length + 2 })}>
          <div className={styles.cardTop}>
            {frontInstitution.logo
              ? <img className={styles.cardLogo} src={frontInstitution.logo} alt={front.name} />
              : <span className={styles.cardName}>{front.name}</span>}
            <span className={styles.cardRole}>
              {front.role}{front.name === featuredName ? " · dasar batas harian" : ""}
            </span>
          </div>
          <div className={styles.cardBottom}>
            <div>
              <small>Saldo</small>
              <span className={styles.cardBalance}>{amount(front.balance)}</span>
            </div>
          </div>
        </div>

        {sheets.map((account, index) => {
          const institution = findInstitution(account.name, account.type);
          return (
            <button key={account.name} type="button" className={styles.sheet} onClick={() => pick(account.name)}
              aria-label={`Lihat rekening ${account.name}`}
              style={faceStyle(institution, { zIndex: sheets.length - index + 1, "--sheet-shade": 0.04 + index * 0.05 })}>
              {institution.logo
                ? <img className={styles.sheetMark} src={institution.logo} alt="" />
                : <span className={styles.sheetMono} aria-hidden="true">{initials(account.name)}</span>}
              <span className={styles.sheetText}>
                {(!institution.logo || /\d/.test(account.name)) && <span className={styles.sheetName}>{account.name}</span>}
                <span className={styles.sheetRole}>{account.role}</span>
              </span>
              <span className={styles.sheetBalance}>{amount(account.balance)}</span>
            </button>
          );
        })}

        {rest.length > 0 && (
          <button type="button" className={styles.more} onClick={() => setShowRest((open) => !open)}
            aria-expanded={showRest} aria-controls="wallet-rest">
            <span className={styles.moreCount}>+{rest.length}</span>
            <span className={styles.sheetText}>
              <span className={styles.sheetName}>{rest.length} rekening lainnya</span>
              <span className={styles.sheetRole}>{showRest ? "Tutup daftar" : "Lihat semua"}</span>
            </span>
            <span className={styles.sheetBalance}>{amount(rest.reduce((sum, account) => sum + account.balance, 0))}</span>
          </button>
        )}
        {showRest && (
          <ul id="wallet-rest" className={styles.restList}>
            {rest.map((account) => (
              <li key={account.name}>
                <button type="button" className={styles.restItem} onClick={() => pick(account.name)}>
                  <span className={styles.sheetText}>
                    <span className={styles.sheetName}>{account.name}</span>
                    <span className={styles.rowMeta}>{account.role}</span>
                  </span>
                  <span className={styles.sheetBalance}>{amount(account.balance)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {front.id !== undefined && (
        <div className={styles.walletActions}>
          <button type="button" className={`${styles.button} ${styles.walletPrimary}`} onClick={() => onReconcile(front.id!)}>
            <Check size={15} aria-hidden="true" /> Cocokkan saldo
          </button>
          {onTransfer && (
            <button type="button" className={`${styles.button} ${styles.walletGhost}`} onClick={() => onTransfer(front.name)}>
              <ArrowLeftRight size={15} aria-hidden="true" /> Transfer
            </button>
          )}
        </div>
      )}
    </section>
  );
}
