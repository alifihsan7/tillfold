"use client";

import type { Dashboard } from "@/app/dashboard/useFinanceDashboard";
import { slideActive } from "@/lib/motion";
import { Button } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { AccountsTab } from "./AccountsTab";
import { CategoriesTab } from "./CategoriesTab";
import { PocketsTab } from "./PocketsTab";
import { ProfileTab } from "./ProfileTab";
import { usePocketList } from "./usePocketList";
import styles from "./settings.module.css";

type Tab = Dashboard["settingsSubTab"];

const tabHash: Record<Tab, string> = { rekening: "#/settings", kantong: "#/pockets", kategori: "#/categories", profil: "#/profile" };

// The tab bar sits in the top bar on wide screens and above the page on phones, where the title row is too narrow.
export function SettingsTabs({ dash, placement = "bar" }: { dash: Dashboard; placement?: "bar" | "page" }) {
  const { settingsSubTab, setSettingsSubTab, activeAccounts, categories, pocketsRefreshSignal, dataReady } = dash;
  const { pockets, loaded: pocketsLoaded } = usePocketList(pocketsRefreshSignal);
  const activeIds = new Set(activeAccounts.map((account) => account.id));
  const pocketCount = pockets.filter((pocket) => activeIds.has(pocket.account_id ?? undefined) && !pocket.uses_unallocated_cash).length;
  // null keeps the count's space while it loads, so the tabs never widen and wrap; Profil has no count.
  const tabs: { value: Tab; label: string; count?: number | null }[] = [
    { value: "rekening", label: "Rekening", count: dataReady ? activeAccounts.length : null },
    { value: "kantong", label: "Kantong", count: dataReady && pocketsLoaded ? pocketCount : null },
    { value: "kategori", label: "Kategori", count: dataReady ? categories.length : null },
    { value: "profil", label: "Profil" },
  ];
  const pick = (tab: Tab, button: HTMLElement) => slideActive(button, (el) => el.getAttribute("aria-selected") === "true", () => { setSettingsSubTab(tab); window.location.hash = tabHash[tab]; });

  return (
    <div role="tablist" aria-label="Pengaturan" className={styles.tabs} data-placement={placement}>
      {tabs.map((tab) => (
        <button key={tab.value} type="button" role="tab" id={`settings-${placement}-tab-${tab.value}`} aria-selected={settingsSubTab === tab.value}
          aria-controls="settings-panel" onClick={(event) => pick(tab.value, event.currentTarget)}>
          {tab.label}{tab.count !== undefined && <span data-pending={tab.count === null || undefined}>{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SettingsActions({ dash, className }: { dash: Dashboard; className?: string }) {
  const { settingsSubTab, setIsTransferModalOpen, setIsAddAccountModalOpen, setIsAddCategoryOpen } = dash;
  if (settingsSubTab === "rekening") {
    return <>
      <Button variant="white" size="md" aria-label="Transfer antar rekening" title="Transfer antar rekening" className={className} onClick={() => setIsTransferModalOpen(true)}>
        <Glyph name="move" size={16} weight={2.2} /><span>Transfer antar rekening</span>
      </Button>
      <Button variant="ink" size="md" aria-label="Tambah rekening" title="Tambah rekening" className={className} onClick={() => setIsAddAccountModalOpen(true)}>
        <Glyph name="plus" size={16} weight={2.4} /><span>Tambah rekening</span>
      </Button>
    </>;
  }
  if (settingsSubTab === "kategori") {
    return (
      <Button variant="ink" size="md" aria-label="Tambah kategori" title="Tambah kategori" className={className} onClick={() => setIsAddCategoryOpen(true)}>
        <Glyph name="plus" size={16} weight={2.4} /><span>Tambah kategori</span>
      </Button>
    );
  }
  return null;
}

export function Settings({ dash }: { dash: Dashboard }) {
  const { settingsSubTab, pocketsRefreshSignal, setPocketsRefreshSignal } = dash;
  const { pockets, loaded: pocketsLoaded, byAccount } = usePocketList(pocketsRefreshSignal);

  return <>
    <SettingsTabs dash={dash} placement="page" />
    <div id="settings-panel" role="tabpanel" aria-label="Pengaturan" className={styles.page}>
      {settingsSubTab === "rekening" && <AccountsTab dash={dash} pocketsOf={byAccount} pocketsLoaded={pocketsLoaded} />}
      {settingsSubTab === "kantong" && <PocketsTab dash={dash} pocketsOf={byAccount} loaded={pocketsLoaded} onChanged={() => setPocketsRefreshSignal((value) => value + 1)} />}
      {settingsSubTab === "kategori" && <CategoriesTab dash={dash} pockets={pockets} />}
      {settingsSubTab === "profil" && <ProfileTab dash={dash} />}
    </div>
  </>;
}
