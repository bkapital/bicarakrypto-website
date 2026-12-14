import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronDown, FileVideo, LogOut, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { PortalLanguage } from './portalLanguage';
import { PortalLanguageToggle } from './portalLanguage';
import { PortalContentTab } from './PortalContentTab';
import type { StudentRecord } from './portalUtils';

type JournalPerformanceWindow = {
  periodDays: number;
  activityAvailable: boolean;
  volumeUsdt: number;
  tradeCount: number;
  activeDays: number;
  lastTradeDay: string | null;
  pnlUsdt: number | null;
  pnlBaseUsdt: number | null;
  pnlPeriods: number;
};
type JournalPerformance = { periods?: Partial<Record<7 | 30, JournalPerformanceWindow>> } & Partial<JournalPerformanceWindow>;
type JournalSnapshot = {
  student_id: string;
  student_name: string;
  student_email: string;
  journal_id: string;
  journal_name: string;
  exchange: string;
  market: string;
  data: JournalPerformance;
  updated_at: string;
};
type StudentAccount = { id: string; full_name: string | null; email: string | null };
type ExchangeUidRecord = { student_id: string; platform: string; uid: string };
type StudentPerformance = StudentAccount & {
  journalCount: number;
  hasMetrics: boolean;
  isTrading: boolean;
  activityComplete: boolean;
  volumeUsdt: number;
  tradeCount: number;
  activeDays: number;
  lastTradeDay: string | null;
  pnlUsdt: number | null;
  pnlPercent: number | null;
  updatedAt: string | null;
  exchangeUids: { gate: string[]; bybit: string[] };
};

const ADMIN_STUDENT: StudentRecord = {
  id: 'admin', full_name: 'Pentadbir', email: 'bicarakapital2026@gmail.com',
  has_cab: true, has_kita: true, status: 'active', nickname: null, leaderboard_opt_in: false,
};

export const PortalAdminDashboard: React.FC<{
  rootRef: React.Ref<HTMLElement>;
  language: PortalLanguage;
  onLanguageChange: (language: PortalLanguage) => void;
  onSignOut: () => void;
}> = ({ rootRef, language, onLanguageChange, onSignOut }) => {
  const [tab, setTab] = useState<'content' | 'journals'>('content');
  const [snapshots, setSnapshots] = useState<JournalSnapshot[]>([]);
  const [students, setStudents] = useState<StudentAccount[]>([]);
  const [exchangeUidRows, setExchangeUidRows] = useState<ExchangeUidRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'activity' | 'volume' | 'pnl_desc' | 'pnl_asc'>('activity');
  const [periodDays, setPeriodDays] = useState<7 | 30>(30);

  const loadSnapshots = useCallback(async () => {
    setLoading(true);
    setError('');
    const [{ data, error: queryError }, { data: studentData, error: studentError }, { data: uidData, error: uidError }] = await Promise.all([
      supabase.rpc('admin_list_student_journals'),
      supabase.from('students').select('id,full_name,email').eq('has_kita', true).order('full_name'),
      supabase.rpc('admin_list_student_exchange_uids'),
    ]);
    if (queryError || studentError || uidError) {
      setError('Data jurnal belum tersedia. Pastikan migrasi pentadbir jurnal telah digunakan.');
      setSnapshots([]);
      setStudents([]);
      setExchangeUidRows([]);
    } else {
      setSnapshots((data || []) as JournalSnapshot[]);
      setStudents((studentData || []) as StudentAccount[]);
      setExchangeUidRows((uidData || []) as ExchangeUidRecord[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadSnapshots(); }, [loadSnapshots]);

  const visibleStudents = useMemo(() => {
    type StreamMetrics = { volumeUsdt: number; tradeCount: number; activeDays: number; lastTradeDay: string | null };
    type Accumulator = { student: StudentAccount; journalCount: number; hasMetrics: boolean; streams: Map<string, StreamMetrics>; pnlUsdt: number; pnlBaseUsdt: number; pnlAvailable: boolean; pnlBaseAvailable: boolean; updatedAt: string | null; totalStreams: number; availableStreams: number; exchangeUids: { gate: Set<string>; bybit: Set<string> } };
    const grouped = new Map<string, Accumulator>();
    students.forEach((student) => grouped.set(student.id, { student, journalCount: 0, hasMetrics: false, streams: new Map(), pnlUsdt: 0, pnlBaseUsdt: 0, pnlAvailable: false, pnlBaseAvailable: false, updatedAt: null, totalStreams: 0, availableStreams: 0, exchangeUids: { gate: new Set(), bybit: new Set() } }));
    snapshots.forEach((snapshot) => {
      const acc = grouped.get(snapshot.student_id);
      if (!acc) return;
      acc.journalCount += 1;
      if (!acc.updatedAt || snapshot.updated_at > acc.updatedAt) acc.updatedAt = snapshot.updated_at;
      const metrics = snapshot.data?.periods?.[periodDays]
        ?? (periodDays === 30 && snapshot.data?.periodDays === 30 ? snapshot.data as JournalPerformanceWindow : null);
      if (!metrics) return;
      acc.hasMetrics = true;
      const stream = `${snapshot.exchange}:${snapshot.market}`;
      acc.totalStreams += 1;
      if (metrics.activityAvailable) acc.availableStreams += 1;
      const previous = acc.streams.get(stream) || { volumeUsdt: 0, tradeCount: 0, activeDays: 0, lastTradeDay: null };
      acc.streams.set(stream, {
        volumeUsdt: Math.max(previous.volumeUsdt, Number(metrics.volumeUsdt) || 0),
        tradeCount: Math.max(previous.tradeCount, Number(metrics.tradeCount) || 0),
        activeDays: Math.max(previous.activeDays, Number(metrics.activeDays) || 0),
        lastTradeDay: !previous.lastTradeDay || (metrics.lastTradeDay && metrics.lastTradeDay > previous.lastTradeDay) ? metrics.lastTradeDay : previous.lastTradeDay,
      });
      if (metrics.pnlUsdt != null && Number.isFinite(Number(metrics.pnlUsdt)) && metrics.pnlPeriods > 0) {
        acc.pnlUsdt += Number(metrics.pnlUsdt);
        acc.pnlAvailable = true;
      }
      if (metrics.pnlBaseUsdt != null && Number.isFinite(Number(metrics.pnlBaseUsdt)) && Number(metrics.pnlBaseUsdt) > 0 && metrics.pnlPeriods > 0) {
        acc.pnlBaseUsdt += Number(metrics.pnlBaseUsdt);
        acc.pnlBaseAvailable = true;
      }
    });
    exchangeUidRows.forEach((row) => {
      const acc = grouped.get(row.student_id);
      const exchange = row.platform === 'gateio' || row.platform === 'gate' ? 'gate' : row.platform === 'bybit' ? 'bybit' : null;
      if (acc && exchange && row.uid) acc.exchangeUids[exchange].add(row.uid);
    });
    const needle = search.trim().toLocaleLowerCase();
    return [...grouped.values()].map(({ student, journalCount, hasMetrics, streams, pnlUsdt, pnlBaseUsdt, pnlAvailable, pnlBaseAvailable, updatedAt, totalStreams, availableStreams, exchangeUids }): StudentPerformance => {
      const values = [...streams.values()];
      const volumeUsdt = values.reduce((sum, item) => sum + item.volumeUsdt, 0);
      const tradeCount = values.reduce((sum, item) => sum + item.tradeCount, 0);
      const activeDays = values.reduce((best, item) => Math.max(best, item.activeDays), 0);
      const lastTradeDay = values.map((item) => item.lastTradeDay).filter((day): day is string => Boolean(day)).sort().at(-1) || null;
      return { ...student, journalCount, hasMetrics, isTrading: tradeCount > 0 || volumeUsdt > 0, activityComplete: totalStreams > 0 && totalStreams === availableStreams, volumeUsdt, tradeCount, activeDays, lastTradeDay, pnlUsdt: pnlAvailable ? pnlUsdt : null, pnlPercent: pnlAvailable && pnlBaseAvailable ? (pnlUsdt / pnlBaseUsdt) * 100 : null, updatedAt, exchangeUids: { gate: [...exchangeUids.gate], bybit: [...exchangeUids.bybit] } };
    }).filter((student) => `${student.full_name || ''} ${student.email || ''}`.toLocaleLowerCase().includes(needle))
      .sort((a, b) => {
        if (sortBy === 'volume') return b.volumeUsdt - a.volumeUsdt || (a.full_name || '').localeCompare(b.full_name || '');
        if (sortBy === 'pnl_desc') return (b.pnlUsdt ?? -Infinity) - (a.pnlUsdt ?? -Infinity);
        if (sortBy === 'pnl_asc') return (a.pnlUsdt ?? Infinity) - (b.pnlUsdt ?? Infinity);
        return Number(b.isTrading) - Number(a.isTrading) || b.volumeUsdt - a.volumeUsdt || (a.full_name || '').localeCompare(b.full_name || '');
      });
  }, [exchangeUidRows, periodDays, search, snapshots, sortBy, students]);

  return (
    <section id="portal-page-root" ref={rootRef} className="py-8 sm:py-12 pb-24">
      <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-white/[0.08] bg-[#0B1430] p-5 sm:p-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#5CF2C0]"><ShieldCheck className="h-4 w-4" />Portal pentadbir</div>
            <h1 className="mt-2 text-xl font-bold text-white sm:text-2xl">Bicara Krypto · Admin</h1>
            <p className="mt-1 text-sm text-white/55">Log masuk sebagai bicarakapital2026@gmail.com</p>
          </div>
          <div className="flex items-center gap-2"><div data-portal-language-toggle><PortalLanguageToggle language={language} onChange={onLanguageChange} /></div><button type="button" onClick={onSignOut} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/10 px-3 text-sm text-white/70 hover:text-white"><LogOut className="h-4 w-4" /><span>Log keluar</span></button></div>
        </header>

        <nav className="flex gap-2 border-b border-white/[0.08]" aria-label="Bahagian pentadbir">
          <button type="button" onClick={() => setTab('content')} className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold ${tab === 'content' ? 'border-[#5CF2C0] text-[#5CF2C0]' : 'border-transparent text-white/60'}`}><FileVideo className="h-4 w-4" />Kandungan</button>
          <button type="button" onClick={() => setTab('journals')} className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold ${tab === 'journals' ? 'border-[#5CF2C0] text-[#5CF2C0]' : 'border-transparent text-white/60'}`}><BookOpen className="h-4 w-4" />{language === 'en' ? 'Student performance' : 'Prestasi pelajar'}</button>
        </nav>

        {tab === 'content' ? <PortalContentTab student={ADMIN_STUDENT} /> : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-lg font-bold text-white">{language === 'en' ? 'Student performance' : 'Prestasi pelajar'} <span className="ml-1 text-sm font-medium text-white/45">{students.length}</span></h2><p className="mt-1 text-sm text-white/55">{language === 'en' ? `Trading activity, volume and journal PnL for the last ${periodDays} days.` : `Aktiviti dagangan, volum dan PnL jurnal untuk ${periodDays} hari terakhir.`}</p></div>
              <button type="button" onClick={() => void loadSnapshots()} disabled={loading} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/10 px-3 text-sm text-white/75 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />{language === 'en' ? 'Refresh' : 'Segar semula'}</button>
            </div>
            <div className="flex flex-col gap-2 lg:flex-row">
              <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border border-white/10 bg-[#0B1430] px-3"><Search className="h-4 w-4 text-white/45" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={language === 'en' ? 'Search students…' : 'Cari pelajar…'} className="w-full bg-transparent text-sm text-white outline-none placeholder:text-white/40" /></label>
              <div role="group" aria-label={language === 'en' ? 'Performance period' : 'Tempoh prestasi'} className="inline-flex min-h-11 shrink-0 rounded-lg border border-white/10 bg-[#0B1430] p-1">
                {([7, 30] as const).map((days) => <button key={days} type="button" aria-pressed={periodDays === days} onClick={() => setPeriodDays(days)} className={`rounded-md px-3 text-sm font-semibold transition-colors ${periodDays === days ? 'bg-[#5CF2C0] text-[#060B1E]' : 'text-white/65 hover:text-white'}`}>{language === 'en' ? `${days}D` : `${days} hari`}</button>)}
              </div>
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)} aria-label={language === 'en' ? 'Sort students' : 'Susun pelajar'} className="min-h-11 rounded-lg border border-white/10 bg-[#0B1430] px-3 text-sm text-white"><option value="activity">{language === 'en' ? 'Sort: Trading activity' : 'Susun: Aktiviti dagangan'}</option><option value="volume">{language === 'en' ? 'Sort: Volume, highest first' : 'Susun: Volum tertinggi'}</option><option value="pnl_desc">{language === 'en' ? 'Sort: PnL, highest first' : 'Susun: PnL tertinggi'}</option><option value="pnl_asc">{language === 'en' ? 'Sort: PnL, lowest first' : 'Susun: PnL terendah'}</option></select>
            </div>
            {error && <div role="alert" className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-4 text-sm text-amber-100">{error}</div>}
            {!error && !loading && visibleStudents.length === 0 && <div className="rounded-xl border border-white/10 bg-[#0B1430] p-8 text-center text-sm text-white/55">{language === 'en' ? 'No students found.' : 'Tiada pelajar ditemui.'}</div>}
            {!error && visibleStudents.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0B1430]">
                <table className="w-full table-fixed text-left text-sm">
                  <thead className="border-b border-white/10 text-xs font-bold uppercase tracking-wide text-white/60 sm:text-sm">
                    <tr>
                      <th className="w-[3%] whitespace-normal break-words px-2 py-3 sm:px-3">#</th>
                      <th className="w-[24%] whitespace-normal break-words px-2 py-3 sm:px-3">{language === 'en' ? 'Student' : 'Pelajar'}</th>
                      <th className="w-[16%] whitespace-normal break-words px-2 py-3 sm:px-3">{language === 'en' ? `Last ${periodDays} days` : `${periodDays} hari terakhir`}</th>
                      <th className="w-[13%] whitespace-normal break-words px-2 py-3 sm:px-3">{language === 'en' ? 'Volume (USDT)' : 'Volum (USDT)'}</th>
                      <th className="w-[14%] whitespace-normal break-words px-2 py-3 sm:px-3">{language === 'en' ? 'Journal PnL (USDT)' : 'PnL jurnal (USDT)'}</th>
                      <th className="w-[8%] whitespace-normal break-words px-2 py-3 sm:px-3">PnL (%)</th>
                      <th className="w-[11%] whitespace-normal break-words px-2 py-3 sm:px-3">{language === 'en' ? 'Trade days' : 'Hari berdagang'}</th>
                      <th className="w-[11%] whitespace-normal break-words px-2 py-3 sm:px-3">{language === 'en' ? 'Last trade' : 'Dagangan terakhir'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.07]">{visibleStudents.map((student, index) => {
              const status = !student.hasMetrics ? (student.journalCount ? (language === 'en' ? 'Summary pending' : 'Ringkasan belum disegerakkan') : (language === 'en' ? 'No journal synced' : 'Tiada jurnal disegerakkan')) : student.isTrading ? (language === 'en' ? 'Trading' : 'Berdagang') : student.activityComplete ? (language === 'en' ? 'No trades' : 'Tiada dagangan') : (language === 'en' ? 'Exchange data incomplete' : 'Data bursa belum lengkap');
              const number = (value: number) => new Intl.NumberFormat(language === 'en' ? 'en-MY' : 'ms-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
              return <tr key={student.id} className="text-white/80">
                <td className="whitespace-nowrap px-2 py-3 text-white/45 sm:px-3">{index + 1}</td>
                <td className="min-w-0 px-2 py-3 sm:px-3"><details className="group"><summary className="flex cursor-pointer list-none items-center justify-between gap-1"><span className="min-w-0 break-words font-semibold text-white">{student.full_name || (language === 'en' ? 'Student' : 'Pelajar')}</span><ChevronDown className="h-4 w-4 shrink-0 text-white/45 transition-transform group-open:rotate-180" /></summary><div className="mt-1 break-all text-xs text-white/45">{student.email || ''}</div><div className="mt-3 space-y-2 rounded-lg bg-[#060B1E] p-3 text-xs"><div><span className="text-white/50">Gate UID</span><div className="mt-1 break-all font-mono text-white/85">{student.exchangeUids.gate.join(', ') || (language === 'en' ? 'Not connected' : 'Belum disambungkan')}</div></div><div><span className="text-white/50">Bybit UID</span><div className="mt-1 break-all font-mono text-white/85">{student.exchangeUids.bybit.join(', ') || (language === 'en' ? 'Not connected' : 'Belum disambungkan')}</div></div></div></details></td>
                <td className="px-2 py-3 sm:px-3"><span className={`inline-flex max-w-full whitespace-normal rounded-full px-2 py-1 text-center text-xs font-semibold leading-tight ${student.isTrading ? 'bg-[#5CF2C0]/10 text-[#5CF2C0]' : 'bg-white/[0.06] text-white/55'}`}>{status}</span></td>
                <td className="whitespace-nowrap px-2 py-3 sm:px-3">{student.hasMetrics ? number(student.volumeUsdt) : '—'}</td>
                <td className={`whitespace-nowrap px-2 py-3 font-semibold sm:px-3 ${student.pnlUsdt == null ? 'text-white/45' : student.pnlUsdt >= 0 ? 'text-[#5CF2C0]' : 'text-red-300'}`}>{student.pnlUsdt == null ? '—' : `${student.pnlUsdt > 0 ? '+' : ''}${number(student.pnlUsdt)}`}</td>
                <td className={`whitespace-nowrap px-2 py-3 font-semibold sm:px-3 ${student.pnlPercent == null ? 'text-white/45' : student.pnlPercent >= 0 ? 'text-[#5CF2C0]' : 'text-red-300'}`}>{student.pnlPercent == null ? '—' : `${student.pnlPercent > 0 ? '+' : ''}${number(student.pnlPercent)}%`}</td>
                <td className="whitespace-nowrap px-2 py-3 sm:px-3">{student.hasMetrics ? student.activeDays : '—'}</td>
                <td className="whitespace-nowrap px-2 py-3 sm:px-3">{student.lastTradeDay ? new Date(`${student.lastTradeDay}T00:00:00Z`).toLocaleDateString(language === 'en' ? 'en-MY' : 'ms-MY', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</td>
              </tr>;
            })}</tbody>
                </table>
              </div>
            )}
            <p className="text-xs leading-relaxed text-white/40">{language === 'en' ? 'Journal PnL is calculated from student-recorded closing balances, adjusted for deposits and withdrawals. Trading activity and volume come from connected exchange data.' : 'PnL jurnal dikira daripada baki penutup yang direkod pelajar, selepas pelarasan deposit dan pengeluaran. Aktiviti dagangan dan volum diambil daripada data bursa yang disambungkan.'}</p>
          </div>
        )}
      </div>
    </section>
  );
};
