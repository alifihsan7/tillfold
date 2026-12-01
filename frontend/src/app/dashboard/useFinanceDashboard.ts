"use client";

import { useLatest } from "@/lib/useLatest";
import { useTransactionHighlights } from "@/lib/useTransactionHighlights";
import { getTelegramWebApp } from "@/lib/telegramLaunch";
import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Transaction } from "@/components/TransactionTable";
import { CashFlowRange } from "@/lib/dailyCashFlow";
import { SubscriptionItem, SubscriptionsData } from "@/components/SubscriptionsView";
import { GoalItem } from "@/components/EditGoalModal";
import type { CategoryItem } from "@/lib/categories";
import { AccountItem } from "@/components/AccountGrid";
import { SelectOption } from "@/components/ui/CustomSelect";
import { PeriodOption } from "@/components/PeriodSelector";
import { SearchResult } from "@/components/GlobalSearchModal";
import {
  authFetch,
  SESSION_EXPIRED_EVENT,
  getAuthToken,
  setStoredUser,
  setAuthToken,
  UserProfile,
  PocketsSummaryResponse,
  syncGoogleSheets,
  sheetsSyncMessage,
} from "@/lib/api";
import { DashboardLoadError, loadDashboardData } from "@/lib/dashboardData";
import { getCategoryColorDef } from "@/lib/categoryColors";
import {
  MonthlySummary,
  TX_ACCOUNT_OPTIONS,
  TX_CATEGORY_OPTIONS,
  NAV_SLUGS,
  SLUG_TO_NAV,
} from "./dashboardModel";

export function useFinanceDashboard() {
  const [activeNav, setActiveNav] = useState<string>("Ringkasan");
  const [planSubTab, setPlanSubTab] = useState<"target" | "tagihan">("target");
  const [settingsSubTab, setSettingsSubTab] = useState<"rekening" | "kantong" | "kategori" | "profil">("rekening");
  const [profileModalTab, setProfileModalTab] = useState<"profile" | "telegram" | "sheets">("profile");
  const [isSyncingSheets, setIsSyncingSheets] = useState(false);
  const [copiedSettingsEmail, setCopiedSettingsEmail] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [hideOverviewBalances, setHideOverviewBalances] = useState(false);
  const [sidebarMotion, setSidebarMotion] = useState(false);
  useEffect(() => {
    setSidebarCollapsed(localStorage.getItem("ai7_sidebar_collapsed") === "true");
  }, []);
  const toggleSidebar = () => {
    setSidebarMotion(true);
    setSidebarCollapsed((collapsed) => {
      const next = !collapsed;
      localStorage.setItem("ai7_sidebar_collapsed", String(next));
      return next;
    });
  };
  const mainContentRef = useRef<HTMLElement>(null);
  const dashboardRequestRef = useRef(0);
  const dashboardBusyRef = useRef(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState("");
  const [isPaycheckModalOpen, setIsPaycheckModalOpen] = useState(false);
  const [isPayrollSettingsOpen, setIsPayrollSettingsOpen] = useState(false);
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [walletTransferSource, setWalletTransferSource] = useState<string>();
  const [walletReconcileId, setWalletReconcileId] = useState<number>();
  const [isAddAccountModalOpen, setIsAddAccountModalOpen] = useState(false);
  const [accountToEdit, setAccountToEdit] = useState<AccountItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  }, []);

  const handleSyncSheets = useCallback(async () => {
    if (isSyncingSheets) return;
    setIsSyncingSheets(true);
    try {
      const res = await syncGoogleSheets();
      showToast(sheetsSyncMessage(res));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyinkronkan data ke Google Sheets.");
    } finally {
      setIsSyncingSheets(false);
    }
  }, [isSyncingSheets, showToast]);

  const handleCopySettingsEmail = useCallback(async () => {
    try {
      await navigator.clipboard.writeText("tillfold@tillfold.iam.gserviceaccount.com");
      setCopiedSettingsEmail(true);
      setTimeout(() => setCopiedSettingsEmail(false), 2000);
    } catch {
      showToast("Salin manual: tillfold@tillfold.iam.gserviceaccount.com");
    }
  }, [showToast]);

  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isUtilitiesMenuOpen, setIsUtilitiesMenuOpen] = useState(false);
  const utilitiesMenuRef = useRef<HTMLDivElement>(null);
  const [customAccounts, setCustomAccounts] = useState<AccountItem[]>([]);
  const activeAccounts = useMemo(() => customAccounts.filter((account) => !account.is_archived), [customAccounts]);
  const availableAccountNames = useMemo(() => {
    if (customAccounts.length > 0) {
      return customAccounts.filter((account) => !account.is_archived).map((a) => a.name);
    }
    return ["Rekening Utama", "Uang Tunai (Cash)", "Tabungan"];
  }, [customAccounts]);
  const [loading, setLoading] = useState(true);

  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodOption>({
    id: "cycle_current",
    type: "cycle",
    label: "Memuat Siklus...",
    start: "",
    end: "",
    is_current: true,
  });
  const [activePaycheckSession, setActivePaycheckSession] = useState<{
    id: number;
    total_amount: number;
    date: string;
    status: string;
    completed_steps: number;
    total_steps: number;
    progress_percentage: number;
  } | null>(null);
  const [subToDelete, setSubToDelete] = useState<number | null>(null);
  const [txToDelete, setTxToDelete] = useState<Transaction | null>(null);
  const [deleteTxError, setDeleteTxError] = useState("");
  const [txToEdit, setTxToEdit] = useState<Transaction | null>(null);
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [isAddGoalModalOpen, setIsAddGoalModalOpen] = useState(false);
  const [goalToEdit, setGoalToEdit] = useState<GoalItem | null>(null);
  const [goalToDelete, setGoalToDelete] = useState<number | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [categories, setCategories] = useState<CategoryItem[]>([]);

  const dynamicTxCategoryOptions: SelectOption[] = useMemo(() => {
    if (categories.length > 0) {
      return categories.map((c) => {
        const colorDef = getCategoryColorDef(c.color);
        return {
          value: c.name,
          label: `${c.name} (${c.type === "expense" ? "Pengeluaran" : "Pemasukan"})`,
          color: colorDef.dotClass,
        };
      });
    }
    return TX_CATEGORY_OPTIONS;
  }, [categories]);

  const [subName, setSubName] = useState("");
  const [subAmount, setSubAmount] = useState("");
  const [subCategory, setSubCategory] = useState("Lainnya");
  const [subAccount, setSubAccount] = useState("");
  const [subBillingType, setSubBillingType] = useState<"fixed_day" | "exact_date" | "yearly">("fixed_day");
  const [subBillingDay, setSubBillingDay] = useState("1");
  const [subExactDueDate, setSubExactDueDate] = useState("");
  const [subNotes, setSubNotes] = useState("");
  const [subToEdit, setSubToEdit] = useState<SubscriptionItem | null>(null);

  const billAccountOptions = useMemo(() => {
    const options = activeAccounts.map(({ name }) => ({ value: name, label: name }));
    if (subToEdit?.account && !options.some((option) => option.value === subToEdit.account)) {
      options.push({ value: subToEdit.account, label: `${subToEdit.account} (arsip)` });
    }
    return options;
  }, [activeAccounts, subToEdit?.account]);

  useEffect(() => {
    setSubAccount((previous) =>
      billAccountOptions.some((account) => account.value === previous) ? previous : activeAccounts[0]?.name || ""
    );
  }, [activeAccounts, billAccountOptions]);

  // Follow the URL hash, including browser Back/Forward.
  useEffect(() => {
    const handleHashSync = () => {
      const rawHash = window.location.hash;
      const cleanHash = rawHash.replace(/^#\/?/, "").replace(/\/+$/, "").toLowerCase();

      if (
        cleanHash === "subscriptions" ||
        cleanHash === "langganan" ||
        cleanHash === "tagihan" ||
        cleanHash === "plan/tagihan" ||
        cleanHash === "rencana/tagihan" ||
        cleanHash === "plan/subscriptions"
      ) {
        setActiveNav("Rencana");
        setPlanSubTab("tagihan");
        return;
      }
      if (
        cleanHash === "goals" ||
        cleanHash === "target-finansial" ||
        cleanHash === "target-tabungan" ||
        cleanHash === "target" ||
        cleanHash === "plan/target" ||
        cleanHash === "rencana/target" ||
        cleanHash === "plan/goals"
      ) {
        setActiveNav("Rencana");
        setPlanSubTab("target");
        return;
      }
      if (
        cleanHash === "categories" ||
        cleanHash === "kategori" ||
        cleanHash === "settings/categories" ||
        cleanHash === "pengaturan/kategori" ||
        cleanHash === "settings/kategori" ||
        cleanHash === "pengaturan/categories"
      ) {
        setActiveNav("Pengaturan");
        setSettingsSubTab("kategori");
        return;
      }
      if (
        cleanHash === "accounts" ||
        cleanHash === "rekening" ||
        cleanHash === "akun" ||
        cleanHash === "settings/accounts" ||
        cleanHash === "pengaturan/rekening" ||
        cleanHash === "settings/rekening" ||
        cleanHash === "pengaturan/accounts"
      ) {
        setActiveNav("Pengaturan");
        setSettingsSubTab("rekening");
        return;
      }
      if (
        cleanHash === "pockets" ||
        cleanHash === "kantong" ||
        cleanHash === "settings/pockets" ||
        cleanHash === "pengaturan/kantong" ||
        cleanHash === "settings/kantong" ||
        cleanHash === "pengaturan/pockets"
      ) {
        setActiveNav("Pengaturan");
        setSettingsSubTab("kantong");
        return;
      }
      if (
        cleanHash === "profile" ||
        cleanHash === "profil" ||
        cleanHash === "preferences" ||
        cleanHash === "preferensi" ||
        cleanHash === "settings/profile" ||
        cleanHash === "pengaturan/profil" ||
        cleanHash === "settings/preferences" ||
        cleanHash === "pengaturan/preferensi"
      ) {
        setActiveNav("Pengaturan");
        setSettingsSubTab("profil");
        return;
      }
      if (cleanHash === "settings" || cleanHash === "pengaturan") {
        setActiveNav("Pengaturan");
        setSettingsSubTab("rekening");
        return;
      }
      if (cleanHash === "plan" || cleanHash === "rencana") {
        setActiveNav("Rencana");
        setPlanSubTab("target");
        return;
      }

      const matched = SLUG_TO_NAV[rawHash] || SLUG_TO_NAV[cleanHash] || SLUG_TO_NAV["#" + cleanHash] || SLUG_TO_NAV["#/" + cleanHash];
      if (matched) {
        setActiveNav(matched);
      } else if (!rawHash || rawHash === "#" || rawHash === "#/") {
        window.location.hash = "#/overview";
      }
    };

    handleHashSync();
    window.addEventListener("hashchange", handleHashSync);
    return () => window.removeEventListener("hashchange", handleHashSync);
  }, []);

  // Update URL hash and auto-scroll viewport when activeNav changes.
  // Skip the first run: on mount the hash is the source of truth, and the
  // listener above has only just scheduled the matching activeNav. Writing
  // here would send every deep link and refresh back to #/overview.
  const hashWriteReadyRef = useRef(false);
  useEffect(() => {
    if (!hashWriteReadyRef.current) {
      hashWriteReadyRef.current = true;
      return;
    }
    const rawHash = window.location.hash;
    const cleanHash = rawHash.replace(/^#\/?/, "").replace(/\/+$/, "").toLowerCase();
    const currentNav = SLUG_TO_NAV[rawHash] || SLUG_TO_NAV[cleanHash] || SLUG_TO_NAV["#" + cleanHash] || SLUG_TO_NAV["#/" + cleanHash];

    // Only overwrite hash if navigating to a different main section, so subtab URLs are retained
    if (currentNav !== activeNav) {
      const targetHash = NAV_SLUGS[activeNav];
      if (targetHash && window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
    mainContentRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [activeNav]);

  const navigateView = (name: string) => {
    if (name === activeNav) mainContentRef.current?.scrollTo({ top: 0 });
    setActiveNav(name);
    const slug = NAV_SLUGS[name];
    if (slug && window.location.hash !== slug) window.location.hash = slug;
  };

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const { newIds: newTransactionIds, observe: observeTransactions } = useTransactionHighlights();
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [summary, setSummary] = useState<MonthlySummary>({
    month: "",
    income: 0,
    expense: 0,
    net: 0,
    savings_rate: 0,
    total_balance: 0,
    accounts: [],
    categories: [],
  });

  const [subsData, setSubsData] = useState<SubscriptionsData>({
    total_monthly_commitment: 0,
    active_count: 0,
    upcoming_this_week: 0,
    items: [],
  });

  const [reportFilter, setReportFilter] = useState<CashFlowRange | null>(null);
  useEffect(() => { if (activeNav !== "Transaksi") setReportFilter(null); }, [activeNav]);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const activeSessionTokenRef = useRef<string | null>(null);
  const sessionSyncRef = useRef(0);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isOnboardingModalOpen, setIsOnboardingModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [pocketsRefreshSignal, setPocketsRefreshSignal] = useState(0);
  const [loansRefreshSignal, setLoansRefreshSignal] = useState(0);
  const [pocketsData, setPocketsData] = useState<PocketsSummaryResponse | null>(null);

  const resetFinancialState = useCallback(() => {
    dashboardRequestRef.current += 1;
    dashboardBusyRef.current = false;
    setReportFilter(null);
    setTransactions([]); setCategories([]); setCustomAccounts([]); setGoals([]);
    setSummary({ month: "", income: 0, expense: 0, net: 0, savings_rate: 0, total_balance: 0, accounts: [], categories: [] });
    setSubsData({ total_monthly_commitment: 0, active_count: 0, upcoming_this_week: 0, items: [] });
    setActivePaycheckSession(null); setPocketsData(null);
    setSelectedPeriod({ id: "cycle_current", type: "cycle", label: "Siklus aktif", start: "", end: "", is_current: true });
    observeTransactions([], "guest");
    setOverviewError(null); setLoading(false); setToastMessage(null);
    setIsModalOpen(false); setIsGlobalSearchOpen(false); setGlobalSearchQuery(""); setIsPaycheckModalOpen(false); setIsPayrollSettingsOpen(false);
    setIsSubModalOpen(false); setIsTransferModalOpen(false); setWalletTransferSource(undefined); setWalletReconcileId(undefined);
    setIsAddAccountModalOpen(false); setAccountToEdit(null); setSubToDelete(null); setSubToEdit(null);
    setTxToDelete(null); setTxToEdit(null); setDeleteTxError(""); setDeleteLoading(false);
    setIsAddGoalModalOpen(false); setGoalToEdit(null); setGoalToDelete(null);
    setIsBackupModalOpen(false); setIsOnboardingModalOpen(false); setIsProfileModalOpen(false);
    setIsUtilitiesMenuOpen(false); setIsMobileDrawerOpen(false);
    setSubName(""); setSubAmount(""); setSubCategory("Lainnya"); setSubAccount(""); setSubNotes("");
    setSubBillingType("fixed_day"); setSubBillingDay("1"); setSubExactDueDate("");
  }, [observeTransactions]);

  const endSession = useCallback(() => {
    sessionSyncRef.current += 1;
    activeSessionTokenRef.current = null;
    setAuthNotice(null);
    setAuthToken(null); setStoredUser(null); setCurrentUser(null);
    resetFinancialState(); setIsAuthModalOpen(true);
  }, [resetFinancialState]);

  useEffect(() => {
    window.addEventListener(SESSION_EXPIRED_EVENT, endSession);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, endSession);
  }, [endSession]);

  const synchronizeSession = useCallback(async () => {
    const revision = ++sessionSyncRef.current;
    const token = getAuthToken();
    activeSessionTokenRef.current = null;
    setCurrentUser(null);
    resetFinancialState();
    setIsAuthModalOpen(false);
    setAuthNotice(null);
    if (!token) { setIsAuthModalOpen(true); return; }
    setLoading(true);
    try {
      const response = await authFetch("/api/v1/auth/me");
      const user = response.ok ? await response.json() : null;
      if (revision !== sessionSyncRef.current || getAuthToken() !== token) return;
      if (!user) { endSession(); return; }
      activeSessionTokenRef.current = token;
      setCurrentUser(user);
      setIsOnboardingModalOpen(!user.is_onboarded);
    } catch {
      if (revision === sessionSyncRef.current && getAuthToken() === token) endSession();
    } finally {
      if (revision === sessionSyncRef.current) setLoading(false);
    }
  }, [endSession, resetFinancialState]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== localStorage) return;
      if (event.key === null || event.key === "ai7_token" || event.key === "ai7_user") void synchronizeSession();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [synchronizeSession]);

  const pocketsCount = (pocketsData?.pockets ?? pocketsData?.items)?.length ?? 0;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (utilitiesMenuRef.current && !utilitiesMenuRef.current.contains(event.target as Node)) {
        setIsUtilitiesMenuOpen(false);
      }
    };
    if (isUtilitiesMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isUtilitiesMenuOpen]);

  // Mobile drawer keyboard accessibility & scroll lock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isMobileDrawerOpen) {
        setIsMobileDrawerOpen(false);
      }
    };
    if (isMobileDrawerOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMobileDrawerOpen]);

  useEffect(() => {
    const initUser = async () => {
      const revision = sessionSyncRef.current;
      try {
        const tg = await getTelegramWebApp();
        if (revision !== sessionSyncRef.current) return;
        if (tg) {
          try {
            tg.ready();
            tg.expand();
          } catch (e) {
            console.warn("Telegram WebApp init warning:", e);
          }

          // Jika ada initData valid dari Telegram WebApp, autentikasi otomatis
          if (tg.initData && tg.initData.length > 0) {
            try {
              const tgRes = await fetch("/api/v1/auth/telegram-webapp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ init_data: tg.initData }),
              });
              if (tgRes.ok) {
                const authData = await tgRes.json();
                if (revision !== sessionSyncRef.current) return;
                activeSessionTokenRef.current = authData.access_token;
                setAuthToken(authData.access_token);
                setStoredUser(authData.user);
                setCurrentUser(authData.user);
                setIsAuthModalOpen(false);
                if (!authData.user.is_onboarded) {
                  setIsOnboardingModalOpen(true);
                }
                setLoading(false);
                return;
              }
            } catch (err) {
              console.error("Gagal auto-login Telegram WebApp:", err);
            }
          }
        }

        const token = getAuthToken();
        if (!token) {
          setCurrentUser(null);
          setStoredUser(null);
          setIsAuthModalOpen(true);
          setLoading(false);
          return;
        }

        const res = await authFetch("/api/v1/auth/me");
        if (revision !== sessionSyncRef.current || getAuthToken() !== token) return;
        if (res.ok) {
          const u = await res.json();
          if (revision !== sessionSyncRef.current || getAuthToken() !== token) return;
          activeSessionTokenRef.current = token;
          setCurrentUser(u);
          setStoredUser(u);
          if (!u.is_onboarded) {
            setIsOnboardingModalOpen(true);
          }
        } else {
          // Token tidak valid atau kedaluwarsa
          setAuthToken(null);
          setStoredUser(null);
          setCurrentUser(null);
          setIsAuthModalOpen(true);
        }
      } catch {
        if (revision !== sessionSyncRef.current) return;
        setAuthToken(null);
        setStoredUser(null);
        setCurrentUser(null);
        setIsAuthModalOpen(true);
      } finally {
        if (revision === sessionSyncRef.current) setLoading(false);
      }
    };
    initUser();
  }, []);

  const fetchDashboard = async (background = false) => {
    if (background && dashboardBusyRef.current) return;
    dashboardBusyRef.current = true;
    const requestId = ++dashboardRequestRef.current;
    if (!background) setOverviewError(null);
    const token = getAuthToken();
    if (token && token !== activeSessionTokenRef.current) {
      void synchronizeSession(); return;
    }
    if (!token || !currentUser?.is_onboarded) {
      setTransactions([]);
      setCategories([]);
      setSummary({
        month: "",
        income: 0,
        expense: 0,
        net: 0,
        savings_rate: 0,
        total_balance: 0,
        accounts: [],
        categories: [],
      });
      setSubsData({
        total_monthly_commitment: 0,
        active_count: 0,
        upcoming_this_week: 0,
        items: [],
      });
      setCustomAccounts([]);
      setGoals([]);
      setActivePaycheckSession(null);
      setLoading(false);
      dashboardBusyRef.current = false;
      return;
    }

    try {
      if (!background) setLoading(true);

      const data = await loadDashboardData(authFetch, selectedPeriod);
      if (requestId !== dashboardRequestRef.current || getAuthToken() !== token) return;
      setOverviewError(null);
      if (Array.isArray(data.transactions)) {
        observeTransactions(data.transactions, JSON.stringify([currentUser?.id, selectedPeriod.id, selectedPeriod.start, selectedPeriod.end]));
        setTransactions(data.transactions);
      }
      if (data.summary) {
        setSummary(data.summary);
        if (!selectedPeriod.start && data.summary.start_date) {
          setSelectedPeriod({
            id: `cycle_${data.summary.start_date}`,
            type: data.summary.period_type || "cycle",
            label: data.summary.period_label || "Siklus aktif",
            start: data.summary.start_date,
            end: data.summary.end_date,
            is_current: true,
          });
        }
      }

      if (data.subscriptions) setSubsData(data.subscriptions);
      if (Array.isArray(data.accounts)) setCustomAccounts(data.accounts);
      if (Array.isArray(data.goals)) setGoals(data.goals);
      setActivePaycheckSession(data.session?.id && data.session.status === "in_progress" ? data.session : null);
      if (Array.isArray(data.categories)) setCategories(data.categories);

      // Refresh account pockets after any ledger-affecting fetch.
      setPocketsRefreshSignal((prev) => prev + 1);
    } catch (err) {
      if (requestId !== dashboardRequestRef.current || getAuthToken() !== token) return;
      if (err instanceof DashboardLoadError && err.status === 401) { endSession(); return; }
      if (!background) setOverviewError(err instanceof Error ? err.message : "Koneksi terputus. Coba muat ulang ringkasan.");
      console.error("Fetch error:", err);
    } finally {
      if (requestId === dashboardRequestRef.current) { setLoading(false); dashboardBusyRef.current = false; }
    }
  };

  const fetchData = () => {
    fetchDashboard();
    setLoansRefreshSignal((s) => s + 1);
  };

  const fetchDataRef = useLatest(fetchData);
  useEffect(() => {
    if (currentUser?.is_onboarded) {
      fetchDataRef.current();
    }
  }, [selectedPeriod, currentUser, fetchDataRef]);

  const externalRefreshRef = useRef(() => {});
  externalRefreshRef.current = () => { if (currentUser?.is_onboarded) void fetchDashboard(true); };
  useEffect(() => {
    if (!currentUser?.is_onboarded) return;
    const refresh = () => { if (document.visibilityState === "visible") externalRefreshRef.current(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const interval = window.setInterval(refresh, 30000);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.clearInterval(interval);
    };
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    const openSearch = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k" || event.repeat ||
        target?.closest("input, textarea, select, [contenteditable=true]") || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      setIsUtilitiesMenuOpen(false);
      setIsGlobalSearchOpen(true);
    };
    window.addEventListener("keydown", openSearch);
    return () => window.removeEventListener("keydown", openSearch);
  }, [currentUser]);

  const chooseSearchResult = (result: SearchResult) => {
    setIsGlobalSearchOpen(false);
    if (result.kind === "transaction") {
      if (result.data.is_internal_loan_transfer) {
        setActiveNav("Anggaran");
        window.location.hash = "#/budget";
        return;
      }
      setActiveNav("Transaksi"); window.location.hash = "#/transactions"; setTxToEdit(result.data);
    } else if (result.kind === "account") {
      setActiveNav("Pengaturan"); setSettingsSubTab("rekening"); window.location.hash = "#/accounts"; setAccountToEdit(result.data);
    } else if (result.kind === "bill") {
      setActiveNav("Rencana"); setPlanSubTab("tagihan"); window.location.hash = "#/tagihan"; setSubToEdit(result.data);
    } else {
      setActiveNav("Rencana"); setPlanSubTab("target"); window.location.hash = "#/plan"; setGoalToEdit(result.data);
    }
  };

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const availableAccountOptions = useMemo(() => {
    if (activeAccounts.length > 0) {
      return activeAccounts.map((ca) => ({
        value: ca.name,
        label: ca.name,
      }));
    }
    return TX_ACCOUNT_OPTIONS.map(({ value }) => ({ value, label: value }));
  }, [activeAccounts]);

  const allAccountTabs = useMemo(() => {
    const tabs = [{ id: "all", label: "Semua" }];
    if (customAccounts.length > 0) {
      customAccounts.forEach((ca) => {
        tabs.push({ id: ca.name, label: ca.is_archived ? `${ca.name} (arsip)` : ca.name });
      });
    } else {
      TX_ACCOUNT_OPTIONS.forEach((opt) => {
        tabs.push({ id: opt.value, label: opt.value });
      });
    }
    return tabs;
  }, [customAccounts]);

  const pocketAccountName = (summary.safe_to_spend?.pocket_account || "").toLowerCase();
  const overviewAccount = activeAccounts.find((account) => account.name.toLowerCase() === pocketAccountName)
    ?? activeAccounts.find((account) => account.type === "operasional")
    ?? activeAccounts[0];
  const overviewPockets = (pocketsData?.pockets ?? pocketsData?.items ?? []).filter((pocket) => {
    const accountId = pocket.account_id ?? pocketsData?.account_id;
    const accountName = pocket.account_name ?? pocketsData?.account_name;
    return pocket.is_active && overviewAccount !== undefined && (
      accountId != null ? accountId === overviewAccount.id : accountName === overviewAccount.name
    );
  });

  const { totalInvestasiReal, investasiLabels, totalDaruratReal, daruratLabels, totalTabunganReal, tabunganLabels } = useMemo(() => {
    const balanceMap: Record<string, number> = {};
    (summary.accounts || []).forEach((acc) => {
      balanceMap[acc.account.toLowerCase()] = acc.balance;
    });

    const getBalance = (ca: AccountItem) => {
      const key = ca.name.toLowerCase();
      if (key in balanceMap) return balanceMap[key];
      return ca.current_balance ?? ca.initial_balance ?? 0;
    };

    const inv = customAccounts.filter((a) => (a.type || "").toLowerCase() === "investasi");
    const dar = customAccounts.filter((a) => (a.type || "").toLowerCase() === "darurat");
    const tab = customAccounts.filter((a) => (a.type || "").toLowerCase() === "tabungan");

    return {
      totalInvestasiReal: inv.reduce((sum, a) => sum + getBalance(a), 0),
      investasiLabels: inv.map((a) => a.name).join(", "),
      totalDaruratReal: dar.reduce((sum, a) => sum + getBalance(a), 0),
      daruratLabels: dar.map((a) => a.name).join(", "),
      totalTabunganReal: tab.reduce((sum, a) => sum + getBalance(a), 0),
      tabunganLabels: tab.map((a) => a.name).join(", "),
    };
  }, [summary.accounts, customAccounts]);

  const handleCreateSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseInt(subAmount.replace(/\D/g, ""), 10);
    const day = parseInt(subBillingDay, 10);
    if (!numAmount || !subName.trim() || !billAccountOptions.some(({ value }) => value === subAccount)) return;
    if (subBillingType === "fixed_day" && !day) return;
    if (subBillingType !== "fixed_day" && !subExactDueDate) return;

    setIsSubModalOpen(false);
    setSubName("");
    setSubAmount("");
    setSubNotes("");
    setSubBillingType("fixed_day");
    setSubExactDueDate("");

    try {
      const payload: Record<string, unknown> = {
        name: subName.trim(),
        amount: numAmount,
        category: subCategory,
        account: subAccount,
        billing_type: subBillingType === "yearly" ? "fixed_day" : subBillingType,
        billing_cycle: subBillingType === "yearly" ? "yearly" : "monthly",
        notes: subNotes.trim() || undefined,
      };

      if (subBillingType !== "fixed_day") {
        payload.exact_due_date = subExactDueDate;
        const parsed = new Date(subExactDueDate);
        if (!isNaN(parsed.getUTCDate())) {
          payload.billing_day = parsed.getUTCDate();
        }
      } else {
        payload.billing_day = day;
      }

      await authFetch("/api/v1/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      fetchData();
    } catch (err) {
      console.error("Subscription Create Error:", err);
    }
  };

  const handleDeleteSubscription = (id: number) => {
    setSubToDelete(id);
  };

  const handleConfirmDeleteSubscription = async () => {
    if (!subToDelete) return;
    try {
      setDeleteLoading(true);
      await authFetch(`/api/v1/subscriptions/${subToDelete}`, { method: "DELETE" });
      await fetchData();
      setSubToDelete(null);
    } catch (err) {
      console.error("Delete subscription error:", err);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleAccountEditSuccess = (updatedAcc?: AccountItem) => {
    if (updatedAcc) {
      setCustomAccounts((prev) =>
        prev.map((acc) => (acc.id === updatedAcc.id ? { ...acc, ...updatedAcc } : acc))
      );
    }
    fetchData();
    showToast(`Rekening ${updatedAcc?.name ? `"${updatedAcc.name}"` : ""} berhasil diperbarui!`);
    setAccountToEdit(null);
  };

  const handleConfirmDeleteTransaction = async () => {
    if (!txToDelete) return;
    setDeleteTxError("");
    try {
      setDeleteLoading(true);
      const response = await authFetch(`/api/v1/transactions/${txToDelete.id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(typeof data?.detail === "string" ? data.detail : "Transaksi gagal dihapus.");
      }
      if (selectedPeriod.type === "cycle" && selectedPeriod.start === txToDelete.date &&
          txToDelete.type === "income" && txToDelete.category === "Gaji") {
        setSelectedPeriod({ id: "cycle_current", type: "cycle", start: "", end: "", label: "Siklus aktif" });
      } else {
        await fetchData();
      }
      setTxToDelete(null);
    } catch (err) {
      setDeleteTxError(err instanceof Error ? err.message : "Transaksi gagal dihapus.");
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleConfirmDeleteGoal = async () => {
    if (!goalToDelete) return;
    try {
      setDeleteLoading(true);
      await authFetch(`/api/v1/goals/${goalToDelete}`, { method: "DELETE" });
      await fetchData();
      setGoalToDelete(null);
    } catch (err) {
      console.error("Delete goal error:", err);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleToggleSubscription = async (sub: SubscriptionItem) => {
    try {
      await authFetch(`/api/v1/subscriptions/${sub.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !sub.is_active }),
      });
      fetchData();
    } catch (err) {
      console.error("Toggle subscription error:", err);
    }
  };

  return {
    activeNav,
    setActiveNav,
    planSubTab,
    setPlanSubTab,
    settingsSubTab,
    setSettingsSubTab,
    profileModalTab,
    setProfileModalTab,
    isSyncingSheets,
    copiedSettingsEmail,
    sidebarCollapsed,
    hideOverviewBalances,
    setHideOverviewBalances,
    sidebarMotion,
    toggleSidebar,
    mainContentRef,
    isModalOpen,
    setIsModalOpen,
    isGlobalSearchOpen,
    setIsGlobalSearchOpen,
    globalSearchQuery,
    setGlobalSearchQuery,
    isPaycheckModalOpen,
    setIsPaycheckModalOpen,
    isPayrollSettingsOpen,
    setIsPayrollSettingsOpen,
    isSubModalOpen,
    setIsSubModalOpen,
    isTransferModalOpen,
    setIsTransferModalOpen,
    walletTransferSource,
    setWalletTransferSource,
    walletReconcileId,
    setWalletReconcileId,
    isAddAccountModalOpen,
    setIsAddAccountModalOpen,
    accountToEdit,
    setAccountToEdit,
    toastMessage,
    setToastMessage,
    showToast,
    handleSyncSheets,
    handleCopySettingsEmail,
    isMobileDrawerOpen,
    setIsMobileDrawerOpen,
    isUtilitiesMenuOpen,
    setIsUtilitiesMenuOpen,
    utilitiesMenuRef,
    customAccounts,
    activeAccounts,
    availableAccountNames,
    loading,
    isBackupModalOpen,
    setIsBackupModalOpen,
    selectedPeriod,
    setSelectedPeriod,
    activePaycheckSession,
    subToDelete,
    setSubToDelete,
    txToDelete,
    setTxToDelete,
    deleteTxError,
    setDeleteTxError,
    txToEdit,
    setTxToEdit,
    goals,
    isAddGoalModalOpen,
    setIsAddGoalModalOpen,
    goalToEdit,
    setGoalToEdit,
    goalToDelete,
    setGoalToDelete,
    deleteLoading,
    categories,
    dynamicTxCategoryOptions,
    subName,
    setSubName,
    subAmount,
    setSubAmount,
    subCategory,
    setSubCategory,
    subAccount,
    setSubAccount,
    subBillingType,
    setSubBillingType,
    subBillingDay,
    setSubBillingDay,
    subExactDueDate,
    setSubExactDueDate,
    subNotes,
    setSubNotes,
    subToEdit,
    setSubToEdit,
    billAccountOptions,
    navigateView,
    transactions,
    newTransactionIds,
    overviewError,
    summary,
    subsData,
    reportFilter,
    setReportFilter,
    currentUser,
    setCurrentUser,
    activeSessionTokenRef,
    sessionSyncRef,
    authNotice,
    setAuthNotice,
    isAuthModalOpen,
    setIsAuthModalOpen,
    isOnboardingModalOpen,
    setIsOnboardingModalOpen,
    isProfileModalOpen,
    setIsProfileModalOpen,
    pocketsRefreshSignal,
    setPocketsRefreshSignal,
    loansRefreshSignal,
    setLoansRefreshSignal,
    pocketsData,
    setPocketsData,
    resetFinancialState,
    endSession,
    pocketsCount,
    fetchData,
    chooseSearchResult,
    formatRupiah,
    availableAccountOptions,
    allAccountTabs,
    overviewAccount,
    overviewPockets,
    totalInvestasiReal,
    investasiLabels,
    totalDaruratReal,
    daruratLabels,
    totalTabunganReal,
    tabunganLabels,
    handleCreateSubscription,
    handleDeleteSubscription,
    handleConfirmDeleteSubscription,
    handleAccountEditSuccess,
    handleConfirmDeleteTransaction,
    handleConfirmDeleteGoal,
    handleToggleSubscription,
  };
}

export type Dashboard = ReturnType<typeof useFinanceDashboard>;
