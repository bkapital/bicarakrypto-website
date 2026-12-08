import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LoaderCircle, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { StudentRecord } from './portalUtils';

type GateDailyRow = {
  day: string;
  balance_usdt: number | string | null;
  deposit_usdt: number | string | null;
  withdraw_usdt: number | string | null;
  volume_spot: number | string | null;
  volume_futures: number | string | null;
  fee_paid: number | string | null;
  traded: boolean | null;
  raw: {
    rowCount?: number;
    transactions?: GateTransaction[];
    private?: {
      capabilities?: Record<string, { ok?: boolean; complete?: boolean; code?: string }>;
      spotTrades?: unknown[];
      futuresTrades?: unknown[];
      deposits?: unknown[];
      withdrawals?: unknown[];
      [key: string]: unknown;
    };
  } | null;
  updated_at: string;
};

type GateTransaction = {
  transaction_time: number | null;
  currency_pair: string;
  source: string;
  amount: string | null;
  amount_asset: string;
  fee: string | null;
  fee_asset: string;
};

type GateAccount = { account_ref: string; status: string; verified: boolean };

interface Props {
  student: StudentRecord;
  onGoToAccount: () => void;
}

export const PortalKitaJournalTab: React.FC<Props> = ({ student, onGoToAccount }) => {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [account, setAccount] = useState<GateAccount | null>(null);
  const [rows, setRows] = useState<GateDailyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [frameReady, setFrameReady] = useState(false);

  const loadGateData = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const { data: found, error: accountError } = await supabase
        .from('platform_accounts')
        .select('account_ref, status, verified')
        .eq('platform', 'gateio')
        .maybeSingle();
      if (accountError) throw accountError;
      const gateAccount = (found as GateAccount | null) ?? null;
      setAccount(gateAccount);
      if (!gateAccount) {
        setRows([]);
        return;
      }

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
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void loadGateData(); }, [loadGateData, student.id]);

  const sendToFrame = useCallback(() => {
    if (!frameReady || !frameRef.current?.contentWindow) return;
    frameRef.current.contentWindow.postMessage({
      type: 'bk-kita:init',
      studentId: student.id,
      accountStatus: account?.status ?? 'not_connected',
      accountVerified: account?.verified ?? false,
      dailyRows: rows,
    }, window.location.origin);
  }, [account, frameReady, rows, student.id]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return;
      if (event.data?.type === 'bk-kita:ready') {
        setFrameReady(true);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => { sendToFrame(); }, [sendToFrame]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/[0.10] bg-[#0B1430] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">Gate data</h2>
          <p className="mt-1 text-xs sm:text-sm text-white/60">
            Data Gate partner dan akaun peribadi diperiksa setiap 5 minit. Data peribadi memerlukan API key read-only; sesetengah medan bergantung pada skop yang dibenarkan.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {account && (
            <span className={`text-xs font-semibold ${account.verified ? 'text-[#5CF2C0]' : 'text-amber-300'}`}>
              {account.verified ? 'Gate UID verified' : `Gate UID ${account.status}`}
            </span>
          )}
          <button type="button" onClick={() => void loadGateData(true)} disabled={loading || refreshing}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm text-white/80 hover:text-white disabled:opacity-50">
            {refreshing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </button>
        </div>
      </div>

      {!loading && !account && (
        <div className="rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-4 text-sm text-white/75">
          Sambungkan UID Gate di <button type="button" onClick={onGoToAccount} className="font-semibold text-[#5CF2C0] underline underline-offset-4">Akaun Saya</button> untuk melihat data partner yang tersedia.
        </div>
      )}
      {error && <p role="alert" className="rounded-xl border border-red-400/25 bg-red-400/[0.06] p-3 text-sm text-red-200">{error}</p>}

      {account && !loading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            ['Days returned', String(rows.length)],
            ['Days with volume', String(rows.filter((r) => r.volume_spot != null || r.volume_futures != null).length)],
            ['Days with fees', String(rows.filter((r) => r.fee_paid != null).length)],
            ['Latest update', rows.length ? new Date(rows[rows.length - 1].updated_at).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' }) : '—'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-white/[0.08] bg-[#0B1430] p-3">
              <div className="text-[10px] uppercase tracking-[0.12em] text-white/45">{label}</div>
              <div className="mt-1 text-sm font-semibold text-white">{value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-white/[0.10] bg-[#060B1E]">
        <iframe ref={frameRef} src="/kita-journal.html" title="KITA Trading Journal" onLoad={() => setFrameReady(true)}
          className="block w-full border-0 bg-[#060B1E]" style={{ minHeight: '900px' }} />
      </div>

      <p className="text-xs leading-relaxed text-white/45">
        Gate partner data is checked every 5 minutes for the current Malaysia day. Click a date to view returned pair, market, amount, and fee records. Gate does not provide buy/sell direction in this feed. Journal entries and settings are saved in this browser.
      </p>
    </div>
  );
};
