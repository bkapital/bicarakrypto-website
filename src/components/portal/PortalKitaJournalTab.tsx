import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, KeyRound, LoaderCircle, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { StudentRecord } from './portalUtils';
import type { PortalLanguage } from './portalLanguage';

type GateDailyRow = {
  day: string;
  balance_usdt: number | string | null;
  deposit_usdt: number | string | null;
  withdraw_usdt: number | string | null;
  volume_spot: number | string | null;
  volume_futures: number | string | null;
  fee_paid: number | string | null;
  traded: boolean | null;
  raw: { rowCount?: number; transactions?: GateTransaction[]; private?: Record<string, unknown> } | null;
  updated_at: string;
};
type GateTransaction = { transaction_time: number | null; currency_pair: string; source: string; amount: string | null; amount_asset: string; fee: string | null; fee_asset: string };
type GateAccount = { account_ref: string; status: string; verified: boolean };
type Journal = { id: string; name: string; market: 'spot' | 'futures'; exchange?: 'gate' | 'bybit'; createdAt: string };
type GateKeyStatus = { connected?: boolean; gateUid?: string | null };
type BybitKeyStatus = { connected?: boolean; bybitUid?: string | null };

interface Props { student: StudentRecord; language: PortalLanguage; onGoToAccount: () => void }

const journalStorageKey = (studentId: string) => `bkp.journals.${studentId}`;
const journalDataKey = (studentId: string, journalId: string) =>
  journalId === 'legacy' ? `kitaJournal.v2.${studentId}` : `kitaJournal.v2.${studentId}.${journalId}`;

function withTimeout<T>(request: PromiseLike<T>, milliseconds: number): Promise<T> {
  let timer: number;
  return Promise.race([
    Promise.resolve(request),
    new Promise<T>((_, reject) => {
      timer = window.setTimeout(() => reject(new Error('Request timed out')), milliseconds);
    }),
  ]).finally(() => window.clearTimeout(timer));
}

function readJournals(studentId: string): Journal[] {
  try {
    const saved = JSON.parse(localStorage.getItem(journalStorageKey(studentId)) || 'null');
    if (Array.isArray(saved)) return saved.filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string');
    // Keep the existing KITA pilot journal reachable when moving to named journals.
    const legacy = JSON.parse(localStorage.getItem(`kitaJournal.v2.${studentId}`) || 'null');
    if (legacy) {
      const migrated: Journal[] = [{
        id: 'legacy',
        name: String(legacy.settings?.alias || 'Journal sedia ada'),
        market: legacy.settings?.account === 'futures' ? 'futures' : 'spot',
        createdAt: new Date().toISOString(),
      }];
      localStorage.setItem(journalStorageKey(studentId), JSON.stringify(migrated));
      return migrated;
    }
  } catch { /* use an empty list if browser storage is unavailable or malformed */ }
  return [];
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function summarizeJournalPerformance(state: unknown, market: Journal['market'], dailyRows: GateDailyRow[], activityAvailable: boolean) {
  const journal = state && typeof state === 'object' ? state as Record<string, any> : {};
  const settings = journal.settings || {};
  const weekly = settings.style === 'Swing trader';
  const entries = journal.entries?.[weekly ? 'weekly' : 'daily'] || {};
  const start = typeof settings.start === 'string' ? new Date(`${settings.start}T00:00:00Z`) : null;
  const today = new Date().toISOString().slice(0, 10);
  const summarizeWindow = (periodDays: 7 | 30) => {
    const cutoff = new Date();
    cutoff.setUTCDate(cutoff.getUTCDate() - (periodDays - 1));
    const cutoffDay = cutoff.toISOString().slice(0, 10);
    let opening = Number.isFinite(Number(settings.bal0)) ? Number(settings.bal0) : null;
    let pnlTotal = 0;
    let pnlPeriods = 0;
    let pnlBaseUsdt: number | null = null;
    if (start && Number.isFinite(start.getTime())) {
      for (let index = 0; index < 400; index += 1) {
        const day = new Date(start);
        day.setUTCDate(day.getUTCDate() + index * (weekly ? 7 : 1));
        const key = day.toISOString().slice(0, 10);
        if (key > today) break;
        const entry = entries[key] || {};
        const close = Number(entry.close);
        if (entry.close != null && entry.close !== '' && Number.isFinite(close) && opening != null) {
          const pnl = close - opening - (Number(entry.in) || 0) + (Number(entry.out) || 0);
          if (key >= cutoffDay) {
            if (pnlBaseUsdt == null) pnlBaseUsdt = opening;
            pnlTotal += pnl;
            pnlPeriods += 1;
          }
          opening = close;
        } else {
          opening = null;
        }
      }
    }
    let volumeUsdt = 0;
    let tradeCount = 0;
    let activeDays = 0;
    let lastTradeDay: string | null = null;
    for (const row of dailyRows) {
      if (row.day < cutoffDay) continue;
      const privateData = row.raw?.private || {};
      const futures = market === 'futures';
      const rawVolume = futures ? privateData.volumeFuturesUsdt : privateData.volumeSpotUsdt;
      const volume = Number(rawVolume ?? (futures ? row.volume_futures : row.volume_spot) ?? 0);
      if (Number.isFinite(volume) && volume > 0) volumeUsdt += volume;
      const fills = futures ? privateData.futuresTrades : privateData.spotTrades;
      const fillCount = Array.isArray(fills) ? fills.length : 0;
      const active = fillCount > 0 || row.traded === true || (Number.isFinite(volume) && volume > 0);
      if (active) {
        activeDays += 1;
        tradeCount += fillCount || 1;
        if (!lastTradeDay || row.day > lastTradeDay) lastTradeDay = row.day;
      }
    }
    return { periodDays, activityAvailable, volumeUsdt, tradeCount, activeDays, lastTradeDay, pnlUsdt: pnlPeriods ? pnlTotal : null, pnlBaseUsdt, pnlPeriods };
  };
  return { periods: { 7: summarizeWindow(7), 30: summarizeWindow(30) } };
}

export const PortalKitaJournalTab: React.FC<Props> = ({ student, language, onGoToAccount }) => {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const snapshotTimerRef = useRef<number | null>(null);
  const [journals, setJournals] = useState<Journal[]>(() => readJournals(student.id));
  const [activeId, setActiveId] = useState<string | null>(() => readJournals(student.id)[0]?.id ?? null);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMarket, setNewMarket] = useState<Journal['market']>('spot');
  const [newExchange, setNewExchange] = useState<NonNullable<Journal['exchange']>>('gate');
  const [account, setAccount] = useState<GateAccount | null>(null);
  const [gateKeyStatus, setGateKeyStatus] = useState<GateKeyStatus | null>(null);
  const [keyStatusUnavailable, setKeyStatusUnavailable] = useState(false);
  const [accountChecked, setAccountChecked] = useState(false);
  const [accountStatusUnavailable, setAccountStatusUnavailable] = useState(false);
  const [bybitAccount, setBybitAccount] = useState<GateAccount | null>(null);
  const [bybitKeyStatus, setBybitKeyStatus] = useState<BybitKeyStatus | null>(null);
  const [bybitAccountChecked, setBybitAccountChecked] = useState(false);
  const [bybitAccountUnavailable, setBybitAccountUnavailable] = useState(false);
  const [bybitKeyStatusUnavailable, setBybitKeyStatusUnavailable] = useState(false);
  const [rows, setRows] = useState<GateDailyRow[]>([]);
  const [bybitRows, setBybitRows] = useState<GateDailyRow[]>([]);
  const [bybitLoading, setBybitLoading] = useState(false);
  const [bybitError, setBybitError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [frameReady, setFrameReady] = useState(false);
  const [frameHeight, setFrameHeight] = useState(320);
  const [snapshotSyncMessage, setSnapshotSyncMessage] = useState('');

  const activeJournal = useMemo(() => journals.find((item) => item.id === activeId) ?? null, [journals, activeId]);
  const isBybitJournal = activeJournal?.exchange === 'bybit';
  const shouldLoadBybitData = isBybitJournal || (showCreate && newExchange === 'bybit');
  const keyConnected = gateKeyStatus
    ? Boolean(gateKeyStatus.connected && (!gateKeyStatus.gateUid || !account?.account_ref || gateKeyStatus.gateUid === account.account_ref))
    : null;
  const bybitKeyConnected = bybitKeyStatus
    ? Boolean(bybitKeyStatus.connected && (!bybitKeyStatus.bybitUid || !bybitAccount?.account_ref || bybitKeyStatus.bybitUid === bybitAccount.account_ref))
    : null;
  const syncSnapshots = useCallback(async (snapshots: Array<Record<string, unknown>>) => {
    if (!snapshots.length) return;
    try {
      const { error: syncError } = await supabase.from('student_journal_snapshots').upsert(snapshots, { onConflict: 'student_id,journal_id' });
      setSnapshotSyncMessage(syncError ? 'Jurnal belum dapat disegerakkan untuk paparan admin.' : 'Jurnal disegerakkan untuk paparan admin.');
    } catch {
      setSnapshotSyncMessage('Jurnal belum dapat disegerakkan untuk paparan admin.');
    }
  }, []);

  // Sync every journal saved in this student's browser when they open the tab.
  // This also imports older journals that have not been opened since snapshots
  // were introduced, instead of syncing only the currently selected journal.
  useEffect(() => {
    const snapshots = journals.flatMap((journal) => {
      try {
        const state = JSON.parse(localStorage.getItem(journalDataKey(student.id, journal.id)) || 'null');
        if (!state || typeof state !== 'object' || Array.isArray(state)) return [];
        const isBybit = journal.exchange === 'bybit';
        const exchangeRows = isBybit ? bybitRows : rows;
        const activityAvailable = isBybit ? Boolean(bybitAccount && bybitKeyConnected && !bybitError) : Boolean(account && keyConnected && !error);
        return [{
          student_id: student.id,
          journal_id: journal.id,
          journal_name: journal.name,
          exchange: journal.exchange ?? 'gate',
          market: journal.market,
          data: summarizeJournalPerformance(state, journal.market, exchangeRows, activityAvailable),
        }];
      } catch {
        return [];
      }
    });
    void syncSnapshots(snapshots);
  }, [account, bybitAccount, bybitError, bybitKeyConnected, bybitRows, error, journals, keyConnected, rows, student.id, syncSnapshots]);
  const gateBalance = (market: Journal['market']) => {
    const field = market === 'futures' ? 'balanceFuturesUsdt' : 'balanceSpotUsdt';
    for (const row of [...rows].reverse()) {
      const rawValue = row.raw?.private?.[field];
      const value = rawValue == null || rawValue === '' ? NaN : Number(rawValue);
      if (Number.isFinite(value) && value > 0) {
        return { value, day: row.day, at: String(row.raw?.private?.balanceAt || row.updated_at || '') };
      }
    }
    return null;
  };
  const bybitBalance = (market: Journal['market']) => {
    const field = market === 'futures' ? 'balanceFuturesUsdt' : 'balanceSpotUsdt';
    for (const row of [...bybitRows].reverse()) {
      const rawValue = row.raw?.private?.[field];
      const value = rawValue == null || rawValue === '' ? NaN : Number(rawValue);
      if (Number.isFinite(value) && value >= 0) {
        return { value, day: row.day };
      }
    }
    return null;
  };

  const loadGateData = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true); else setLoading(true);
    // Keep the last known status visible during a manual refresh. This avoids
    // showing a green verified chip with a stale “checking” label.
    if (!manual) {
      setAccountChecked(false);
      setAccountStatusUnavailable(false);
      setKeyStatusUnavailable(false);
    }
    setError(null);
    // Resolve the status request independently from daily data. Previously
    // the UID query could clear a shared watchdog while this request was still
    // pending, leaving the API badge stuck on “checking”.
    void withTimeout(
      Promise.resolve().then(() => supabase.functions.invoke('gate-key', { body: { action: 'status' } })),
      5000,
    ).then(({ data, error: keyError }) => {
      const keyStatus = data as GateKeyStatus | null;
      setKeyStatusUnavailable(Boolean(keyError || !keyStatus));
      setGateKeyStatus(keyError ? null : keyStatus);
    }).catch(() => {
      setKeyStatusUnavailable(true);
      setGateKeyStatus(null);
    });
    try {
      let found: unknown;
      try {
        const result = await withTimeout(supabase.from('platform_accounts')
          .select('account_ref, status, verified')
          .eq('student_id', student.id)
          .eq('platform', 'gateio')
          .maybeSingle(), 8000);
        if (result.error) throw result.error;
        found = result.data;
      } catch (accountLookupError) {
        setAccount(null);
        setAccountStatusUnavailable(true);
        setAccountChecked(true);
        throw accountLookupError;
      }
      const gateAccount = (found as GateAccount | null) ?? null;
      setAccount(gateAccount);
      setAccountStatusUnavailable(false);
      setAccountChecked(true);
      if (!gateAccount) { setRows([]); return; }

      const { data: daily, error: dailyError } = await supabase
        .from('exchange_daily')
        .select('day, balance_usdt, deposit_usdt, withdraw_usdt, volume_spot, volume_futures, fee_paid, traded, raw, updated_at')
        .eq('platform', 'gateio')
        .eq('account_ref', gateAccount.account_ref)
        .order('day', { ascending: true })
        .limit(400);
      if (dailyError) throw dailyError;
      setRows((daily || []) as GateDailyRow[]);
    } catch {
      setError('Data Gate belum dapat dimuatkan. Sila cuba semula sebentar lagi.');
      setRows([]);
    } finally {
      setAccountChecked(true);
      setLoading(false);
      setRefreshing(false);
    }
  }, [student.id]);

  useEffect(() => { void loadGateData(); }, [loadGateData, student.id]);

  useEffect(() => {
    let cancelled = false;
    setBybitAccountChecked(false);
    setBybitAccountUnavailable(false);
    setBybitKeyStatusUnavailable(false);
    void withTimeout(supabase.from('platform_accounts')
      .select('account_ref, status, verified')
      .eq('student_id', student.id)
      .eq('platform', 'bybit')
      .maybeSingle(), 8000).then(({ data, error: lookupError }) => {
      if (cancelled) return;
      if (lookupError) throw lookupError;
      setBybitAccount((data as GateAccount | null) ?? null);
      setBybitAccountUnavailable(false);
    }).catch(() => {
      if (!cancelled) { setBybitAccount(null); setBybitAccountUnavailable(true); }
    }).finally(() => { if (!cancelled) setBybitAccountChecked(true); });
    void withTimeout(Promise.resolve().then(() => supabase.functions.invoke('bybit-key', { body: { action: 'status' } })), 5000)
      .then(({ data, error: statusError }) => {
        if (cancelled) return;
        setBybitKeyStatusUnavailable(Boolean(statusError || !data));
        setBybitKeyStatus(statusError ? null : data as BybitKeyStatus | null);
      }).catch(() => {
        if (!cancelled) { setBybitKeyStatusUnavailable(true); setBybitKeyStatus(null); }
      });
    return () => { cancelled = true; };
  }, [student.id]);

  useEffect(() => {
    if (!shouldLoadBybitData) return;
    let cancelled = false;
    setBybitLoading(true);
    setBybitError(null);
    void supabase.functions.invoke('bybit-sync', { body: { action: 'sync' } }).then(async ({ data, error: syncError }) => {
      if (cancelled) return;
      if (syncError || !data || !Array.isArray(data.dailyRows)) {
        let message = data?.error || syncError?.message;
        const response = (syncError as (typeof syncError & { context?: Response }) | null)?.context;
        if (response) {
          const body = await response.clone().json().catch(() => null);
          message = body?.error || message;
        }
        setBybitError(message || 'Data Bybit belum dapat dimuatkan.');
        setBybitRows([]);
        return;
      }
      setBybitRows(data.dailyRows as GateDailyRow[]);
    }).catch((syncError: unknown) => {
      if (!cancelled) { setBybitError(syncError instanceof Error ? syncError.message : 'Data Bybit belum dapat dimuatkan.'); setBybitRows([]); }
    }).finally(() => { if (!cancelled) setBybitLoading(false); });
    return () => { cancelled = true; };
  }, [shouldLoadBybitData, activeId, student.id]);

  const sendToFrame = useCallback(() => {
    if (!frameRef.current?.contentWindow || !activeJournal) return;
    const balanceField = activeJournal.market === 'futures' ? 'balanceFuturesUsdt' : 'balanceSpotUsdt';
    const journalRows = activeJournal.exchange === 'bybit' ? bybitRows : rows;
    const latestBalanceRow = [...journalRows].reverse().find((row) => {
      const value = row.raw?.private?.[balanceField];
      return value != null && value !== '' && Number.isFinite(Number(value)) && Number(value) > 0;
    });
    const initialBalance = latestBalanceRow ? Number(latestBalanceRow.raw?.private?.[balanceField]) : null;
    frameRef.current.contentWindow.postMessage({
      type: 'bk-kita:init', studentId: student.id, journalId: activeJournal.id,
      journalName: activeJournal.name, marketType: activeJournal.market,
      language,
      initialBalance,
      accountStatus: account?.status ?? 'not_connected', accountVerified: account?.verified ?? false, dailyRows: activeJournal.exchange === 'bybit' ? bybitRows : rows,
    }, window.location.origin);
  }, [account, activeJournal, bybitRows, frameReady, language, rows, student.id]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return;
      if (event.data?.type === 'bk-kita:ready') {
        setFrameReady(true);
        sendToFrame();
      } else if (event.data?.type === 'bk-kita:resize') {
        const height = Number(event.data.height);
        if (Number.isFinite(height)) setFrameHeight(Math.min(12000, Math.max(280, Math.ceil(height))));
      } else if (event.data?.type === 'bk-kita:journal-state' && activeJournal && event.data.state && typeof event.data.state === 'object') {
        if (snapshotTimerRef.current !== null) window.clearTimeout(snapshotTimerRef.current);
        const journalState = event.data.state as Record<string, unknown>;
        snapshotTimerRef.current = window.setTimeout(() => {
          void syncSnapshots([{
            student_id: student.id,
            journal_id: activeJournal.id,
            journal_name: activeJournal.name,
            exchange: activeJournal.exchange ?? 'gate',
            market: activeJournal.market,
            data: summarizeJournalPerformance(journalState, activeJournal.market, activeJournal.exchange === 'bybit' ? bybitRows : rows, activeJournal.exchange === 'bybit' ? Boolean(bybitAccount && bybitKeyConnected && !bybitError) : Boolean(account && keyConnected && !error)),
          }]);
        }, 900);
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (snapshotTimerRef.current !== null) window.clearTimeout(snapshotTimerRef.current);
    };
  }, [account, activeJournal, bybitAccount, bybitError, bybitKeyConnected, bybitRows, error, keyConnected, rows, sendToFrame, student.id, syncSnapshots]);
  useEffect(() => { sendToFrame(); }, [sendToFrame]);
  useEffect(() => { setFrameReady(false); }, [activeId]);

  const persistJournals = (next: Journal[]) => {
    setJournals(next);
    try { localStorage.setItem(journalStorageKey(student.id), JSON.stringify(next)); } catch { setError('Jurnal tidak dapat disimpan dalam storan pelayar ini.'); }
  };

  const createJournal = (event: React.FormEvent) => {
    event.preventDefault();
    if (newExchange === 'gate' && (!account?.verified || !keyConnected)) return;
    const name = newName.trim();
    if (!name || (newExchange === 'gate' && !gateBalance(newMarket))) return;
    const journal: Journal = { id: makeId(), name, market: newMarket, exchange: newExchange, createdAt: new Date().toISOString() };
    persistJournals([...journals, journal]);
    setFrameReady(false);
    setActiveId(journal.id);
    setShowCreate(false);
    setNewName('');
    setNewExchange('gate');
  };

  const deleteJournal = (journal: Journal) => {
    const prompt = language === 'ms'
      ? `Padam jurnal “${journal.name}” dan datanya daripada pelayar ini?`
      : `Delete journal “${journal.name}” and its data from this browser?`;
    if (!window.confirm(prompt)) return;
    try { localStorage.removeItem(journalDataKey(student.id, journal.id)); } catch { /* ignore storage errors */ }
    const next = journals.filter((item) => item.id !== journal.id);
    persistJournals(next);
    if (activeId === journal.id) setActiveId(next[0]?.id ?? null);
  };

  const selectedBybitBalance = bybitBalance(newMarket);
  const bybitAccountReady = Boolean(bybitAccount?.verified && bybitKeyConnected);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-white/[0.10] bg-[#0B1430] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.13em] text-[#5CF2C0]">KITA · Jurnal</p>
            <h2 className="mt-1 text-lg font-bold text-white">Jurnal Dagangan</h2>
            <p className="mt-1 max-w-2xl text-sm text-white/55">Pilih jurnal mengikut bursa dan pasaran untuk melihat rekod dagangan anda.</p>
          </div>
          <button type="button" onClick={() => void loadGateData(true)} disabled={loading || refreshing} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm text-white/80 hover:text-white disabled:opacity-50">
            {refreshing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Segar semula
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${accountChecked && account?.verified ? 'border-[#5CF2C0]/30 bg-[#5CF2C0]/10 text-[#5CF2C0]' : 'border-white/10 bg-white/[0.04] text-white/60'}`}>{!accountChecked ? 'Menyemak UID Gate…' : accountStatusUnavailable ? 'Status UID Gate tidak dapat disemak' : account?.verified ? 'UID Gate disahkan' : 'UID Gate belum disahkan'}</span>
          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${keyConnected ? 'border-[#5CF2C0]/30 bg-[#5CF2C0]/10 text-[#5CF2C0]' : 'border-white/10 bg-white/[0.04] text-white/60'}`}>{keyConnected === null ? keyStatusUnavailable ? 'Status API Gate tidak dapat disemak' : 'Menyemak sambungan API Gate…' : keyConnected ? 'API Gate disambungkan' : 'API Gate belum disambungkan'}</span>
          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${bybitAccountChecked && bybitAccount?.verified ? 'border-[#5CF2C0]/30 bg-[#5CF2C0]/10 text-[#5CF2C0]' : 'border-white/10 bg-white/[0.04] text-white/60'}`}>{!bybitAccountChecked ? 'Menyemak UID Bybit…' : bybitAccountUnavailable ? 'Status UID Bybit tidak dapat disemak' : bybitAccount?.verified ? 'UID Bybit disahkan' : 'UID Bybit belum disahkan'}</span>
          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${bybitKeyConnected ? 'border-[#5CF2C0]/30 bg-[#5CF2C0]/10 text-[#5CF2C0]' : 'border-white/10 bg-white/[0.04] text-white/60'}`}>{bybitKeyConnected === null ? bybitKeyStatusUnavailable ? 'Status API Bybit tidak dapat disemak' : 'Menyemak sambungan API Bybit…' : bybitKeyConnected ? 'API Bybit disambungkan' : 'API Bybit belum disambungkan'}</span>
          {(!account?.verified || !keyConnected || !bybitAccount?.verified || !bybitKeyConnected) && <button type="button" onClick={onGoToAccount} className="inline-flex items-center gap-1 text-xs font-semibold text-[#5CF2C0] hover:underline">Sediakan bursa di Akaun Saya <ArrowUpRight className="h-3.5 w-3.5" /></button>}
        </div>
      </section>

      {error && <p role="alert" className="rounded-xl border border-red-400/25 bg-red-400/[0.06] p-3 text-sm text-red-200">{error}</p>}
      {snapshotSyncMessage && <p role="status" className={`rounded-xl border p-3 text-sm ${snapshotSyncMessage.includes('belum') ? 'border-amber-300/20 bg-amber-300/[0.06] text-amber-100' : 'border-[#5CF2C0]/20 bg-[#5CF2C0]/[0.06] text-[#5CF2C0]'}`}>{snapshotSyncMessage}</p>}

      {journals.length > 0 && (
        <section className="rounded-2xl border border-white/[0.10] bg-[#0B1430] p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
          <h3 className="shrink-0 text-sm font-bold text-white">Jurnal anda <span className="ml-1 text-xs font-medium text-white/45">{journals.length}</span></h3>
            <div className="flex min-w-0 flex-1 basis-full items-center gap-2 sm:basis-0">
            <BookOpen className="h-4 w-4 shrink-0 text-[#5CF2C0]" />
            <select value={activeId ?? ''} onChange={(event) => { setFrameReady(false); setActiveId(event.target.value); }} aria-label="Pilih jurnal" className="min-h-11 min-w-0 flex-1 rounded-lg border border-white/[0.10] bg-[#060B1E] px-3 text-sm font-semibold text-white focus:border-[#5CF2C0]/50 focus:outline-none">
              {(['gate', 'bybit'] as const).map((exchange) => {
                const exchangeJournals = journals.filter((journal) => (journal.exchange ?? 'gate') === exchange);
                return exchangeJournals.length ? <optgroup key={exchange} label={exchange === 'gate' ? 'Gate' : 'Bybit'}>{exchangeJournals.map((journal) => <option key={journal.id} value={journal.id}>{journal.name} · {journal.market === 'spot' ? 'Spot' : 'USDT Perpetual'}</option>)}</optgroup> : null;
              })}
            </select>
            {activeJournal && <details className="relative shrink-0">
              <summary aria-label={`Tindakan untuk ${activeJournal.name}`} title="Tindakan jurnal" className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-lg text-lg leading-none text-white/50 hover:bg-white/[0.08] hover:text-white">···</summary>
              <div className="absolute right-0 top-11 z-20 w-36 rounded-lg border border-white/[0.12] bg-[#111C39] p-1 shadow-xl"><button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); deleteJournal(activeJournal); }} className="flex min-h-9 w-full items-center gap-2 rounded-md px-2 text-left text-xs font-medium text-red-200 hover:bg-red-400/10"><Trash2 className="h-3.5 w-3.5" /> Padam jurnal</button></div>
            </details>}
            <button type="button" onClick={() => setShowCreate(true)} className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg bg-[#5CF2C0] px-3 text-sm font-semibold text-[#060B1E] hover:brightness-105"><Plus className="h-4 w-4" /> <span className="hidden md:inline">Cipta jurnal</span><span className="md:hidden">Cipta</span></button>
            </div>
          </div>
        </section>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false); }}>
          <form onSubmit={createJournal} className="w-full max-w-lg space-y-4 rounded-t-2xl border border-white/[0.12] bg-[#0B1430] p-5 shadow-2xl sm:rounded-2xl sm:p-6">
            <div><p className="text-xs font-semibold uppercase tracking-[0.13em] text-[#5CF2C0]">Jurnal baharu</p><h3 className="mt-1 text-xl font-bold text-white">Cipta Jurnal Dagangan</h3><p className="mt-1 text-sm text-white/55">Tetapkan nama dan jenis pasaran untuk jurnal ini.</p></div>
            <label className="block space-y-1.5"><span className="text-xs font-semibold text-white/75">Nama jurnal</span><input autoFocus required maxLength={40} value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Contoh: Spot utama" className="min-h-11 w-full rounded-lg border border-white/[0.12] bg-[#060B1E] px-3 text-sm text-white placeholder-white/35 focus:border-[#5CF2C0] focus:outline-none" /></label>
            <label className="block space-y-1.5"><span className="text-xs font-semibold text-white/75">Bursa</span><select value={newExchange} onChange={(event) => setNewExchange(event.target.value as NonNullable<Journal['exchange']>)} className="min-h-11 w-full rounded-lg border border-white/[0.12] bg-[#060B1E] px-3 text-sm text-white focus:border-[#5CF2C0] focus:outline-none"><option value="gate">Gate</option><option value="bybit">Bybit</option></select></label>
            <label className="block space-y-1.5"><span className="text-xs font-semibold text-white/75">Pasaran</span><select value={newMarket} onChange={(event) => setNewMarket(event.target.value as Journal['market'])} className="min-h-11 w-full rounded-lg border border-white/[0.12] bg-[#060B1E] px-3 text-sm text-white focus:border-[#5CF2C0] focus:outline-none"><option value="spot">Spot</option><option value="futures">Futures · USDT Perpetual</option></select></label>
            {newExchange === 'gate' && (!account?.verified || !keyConnected) && <div className="rounded-lg border border-amber-300/20 bg-amber-300/[0.06] p-3 text-xs leading-relaxed text-amber-100">Sahkan UID Gate dan sambungkan API baca sahaja di <button type="button" onClick={() => { setShowCreate(false); onGoToAccount(); }} className="font-bold underline underline-offset-2">Akaun Saya</button> sebelum mencipta jurnal.</div>}
            {newExchange === 'gate' && account?.verified && keyConnected && !gateBalance(newMarket) && <div className="rounded-lg border border-amber-300/20 bg-amber-300/[0.06] p-3 text-xs leading-relaxed text-amber-100">Baki Gate untuk {newMarket === 'spot' ? 'Spot' : 'Futures'} belum tersedia. Pastikan kebenaran baca sahaja untuk pasaran ini aktif, kemudian tekan Segar semula dan tunggu penyegerakan Gate seterusnya. Baki permulaan diambil daripada rekod baki Gate terakhir.</div>}
            {newExchange === 'gate' && gateBalance(newMarket) && <p className="text-xs text-white/50">Baki permulaan Gate ({newMarket === 'spot' ? 'Spot' : 'Futures'}): <strong className="text-white/80">{gateBalance(newMarket)!.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 })} USDT</strong> · rekod baki {gateBalance(newMarket)!.day}</p>}
            {newExchange === 'bybit' && bybitLoading && <p className="text-xs text-white/55">{language === 'ms' ? 'Memuatkan baki Bybit…' : 'Loading Bybit balance…'}</p>}
            {newExchange === 'bybit' && !bybitLoading && (!bybitAccountChecked || (bybitKeyStatus === null && !bybitKeyStatusUnavailable)) && <p className="text-xs text-white/55">{language === 'ms' ? 'Menyemak sambungan Bybit…' : 'Checking Bybit connection…'}</p>}
            {newExchange === 'bybit' && !bybitLoading && bybitAccountChecked && bybitKeyStatus !== null && !bybitAccountReady && <div className="rounded-lg border border-amber-300/20 bg-amber-300/[0.06] p-3 text-xs leading-relaxed text-amber-100">{language === 'ms' ? <>Sahkan UID Bybit dan sambungkan API baca sahaja di <button type="button" onClick={() => { setShowCreate(false); onGoToAccount(); }} className="font-bold underline underline-offset-2">Akaun Saya</button> untuk memuatkan baki. Anda masih boleh mencipta jurnal dan mengisi baki secara manual.</> : <>Verify your Bybit UID and connect a read-only API in <button type="button" onClick={() => { setShowCreate(false); onGoToAccount(); }} className="font-bold underline underline-offset-2">My Account</button> to load the balance. You can still create the journal and enter the balance manually.</>}</div>}
            {newExchange === 'bybit' && !bybitLoading && bybitAccountReady && bybitError && <p role="alert" className="text-xs text-amber-100">{language === 'ms' ? 'Baki Bybit belum dapat dimuatkan. Semak API baca sahaja dan cuba lagi.' : 'Could not load the Bybit balance. Check the read-only API and try again.'}</p>}
            {newExchange === 'bybit' && !bybitLoading && bybitAccountReady && !bybitError && selectedBybitBalance && <p className="text-xs text-white/50">{language === 'ms' ? 'Baki permulaan Bybit' : 'Bybit starting balance'} ({newMarket === 'spot' ? 'Spot' : 'Futures'} · Unified): <strong className="text-white/80">{selectedBybitBalance.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 })} USDT</strong> · {language === 'ms' ? 'rekod baki' : 'balance record'} {selectedBybitBalance.day}</p>}
            {newExchange === 'bybit' && !bybitLoading && bybitAccountReady && !bybitError && !selectedBybitBalance && <p className="text-xs text-amber-100">{language === 'ms' ? 'Baki Bybit belum tersedia untuk dimuatkan. Anda boleh isi baki secara manual.' : 'Bybit balance is not available yet. You can enter it manually.'}</p>}
            <div className="flex justify-end gap-2 pt-1"><button type="button" onClick={() => setShowCreate(false)} className="min-h-10 rounded-lg border border-white/10 px-4 text-sm text-white/70 hover:text-white">Batal</button><button type="submit" disabled={!newName.trim() || (newExchange === 'gate' && (!account?.verified || !keyConnected || !gateBalance(newMarket)))} className="min-h-10 rounded-lg bg-[#5CF2C0] px-4 text-sm font-semibold text-[#060B1E] disabled:cursor-not-allowed disabled:opacity-40">Cipta jurnal</button></div>
          </form>
        </div>
      )}

      {journals.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-white/[0.16] bg-[#0B1430]/70 px-5 py-12 text-center sm:py-16">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#5CF2C0]/20 bg-[#5CF2C0]/[0.08] text-[#5CF2C0]"><BookOpen className="h-5 w-5" /></div>
          <h3 className="mt-4 text-lg font-bold text-white">Belum ada Jurnal Dagangan</h3>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-white/55">Cipta jurnal untuk mula merekod aktiviti dagangan anda. Pilih Gate atau Bybit, kemudian pilih Spot atau Futures.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3"><button type="button" onClick={onGoToAccount} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/15 px-4 text-sm font-semibold text-white hover:border-[#5CF2C0]/40 hover:text-[#5CF2C0]"><KeyRound className="h-4 w-4" /> Buka Akaun Saya</button><button type="button" onClick={() => setShowCreate(true)} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#5CF2C0] px-4 text-sm font-semibold text-[#060B1E] hover:brightness-105"><Plus className="h-4 w-4" /> Cipta jurnal</button></div>
        </section>
      ) : activeJournal && (activeJournal.exchange ?? 'gate') === 'bybit' ? (
        <>
          {bybitLoading ? <div className="flex min-h-24 items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0B1430] text-sm text-white/55"><LoaderCircle className="h-4 w-4 animate-spin" /> Memuatkan data Bybit…</div> : null}
          {bybitError && <p role="alert" className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-4 text-sm text-amber-100">{bybitError}</p>}
          {!bybitLoading && !bybitError && <div className="overflow-hidden rounded-2xl border border-white/[0.10] bg-[#060B1E]"><iframe key={activeJournal.id} ref={frameRef} src="/kita-journal.html" title={activeJournal.name} onLoad={() => { setFrameReady(true); sendToFrame(); }} className="block w-full border-0 bg-[#060B1E]" style={{ height: `${frameHeight}px` }} /></div>}
        </>
      ) : activeJournal ? (
        <>
          {loading && !isBybitJournal ? <div className="flex min-h-24 items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0B1430] text-sm text-white/55"><LoaderCircle className="h-4 w-4 animate-spin" /> Memuatkan data Gate…</div> : null}
          <div className={`overflow-hidden rounded-2xl border border-white/[0.10] bg-[#060B1E] ${loading ? 'hidden' : ''}`}>
            <iframe key={activeJournal.id} ref={frameRef} src="/kita-journal.html" title={activeJournal.name} onLoad={() => { setFrameReady(true); sendToFrame(); }} className="block w-full border-0 bg-[#060B1E]" style={{ height: `${frameHeight}px` }} />
          </div>
          <p className="text-xs leading-relaxed text-white/45">Data Gate disegarkan setiap 5 minit. Rekod jurnal disimpan pada peranti ini dan disegerakkan untuk paparan admin. Namakan jurnal untuk membezakan pasaran atau gaya dagangan anda.</p>
        </>
      ) : null}
    </div>
  );
};
