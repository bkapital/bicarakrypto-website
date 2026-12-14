import React, { useEffect, useState, useCallback } from 'react';
import { CONFIG } from '../../config';
import { supabase } from '../../lib/supabase';
import { Link } from '../../router';
import type { PortalLanguage } from './portalLanguage';
import {
  LeaderboardPlatform,
  PORTAL_PLATFORMS,
  PlatformAccount,
  StudentRecord,
  getPlatformLabel,
} from './portalUtils';
import { Trash2, MessageCircle, ExternalLink, CheckCircle2, KeyRound, LoaderCircle, Pencil, Check, X } from 'lucide-react';

interface PortalAccountTabProps {
  student: StudentRecord;
  language: PortalLanguage;
  onStudentUpdated: (updated: Partial<StudentRecord>) => void;
}

export const PortalAccountTab: React.FC<PortalAccountTabProps> = ({
  student,
  language,
  onStudentUpdated,
}) => {
  // Toast state
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  // Student nickname profile state
  const [nickname, setNickname] = useState(student.nickname || '');
  const [editingNickname, setEditingNickname] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setNickname(student.nickname || '');
  }, [student.nickname]);

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    const trimmed = nickname.trim();

    if (!trimmed) {
      setProfileError('Sila isi nickname dahulu.');
      return;
    }
    if (trimmed && !/^[A-Za-z0-9_]{3,20}$/.test(trimmed)) {
      setProfileError('Nickname mestilah 3–20 aksara dan hanya mengandungi huruf, nombor atau underscore (_).');
      return;
    }

    setSavingProfile(true);
    try {
      const { error } = await supabase.rpc('set_my_leaderboard_profile', {
        p_nickname: trimmed || null,
        p_opt_in: false,
      });

      if (error) {
        const msg = (error.message || '').toLowerCase();
        if (msg.includes('students_nickname_unique') || msg.includes('duplicate')) {
          setProfileError('Nickname ini sudah digunakan. Cuba nama lain.');
        } else {
          setProfileError(error.message || 'Nickname tidak dapat disimpan.');
        }
        return;
      }

      onStudentUpdated({
        nickname: trimmed || null,
        leaderboard_opt_in: false,
      });
      setEditingNickname(false);
      showToast('Disimpan');
    } catch {
      setProfileError('Ralat rangkaian. Sila cuba lagi.');
    } finally {
      setSavingProfile(false);
    }
  };

  // Card C: Platform accounts state
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [newPlatform, setNewPlatform] = useState<LeaderboardPlatform | ''>('');
  const [accountRef, setAccountRef] = useState('');
  const [showConnectExchange, setShowConnectExchange] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addingAccount, setAddingAccount] = useState(false);
  const [gateApiKey, setGateApiKey] = useState('');
  const [gateApiSecret, setGateApiSecret] = useState('');
  const [gateKeyStatus, setGateKeyStatus] = useState<{ connected: boolean; connectedAt?: string | null; renewBy?: string | null; gateUid?: string | null }>({ connected: false });
  const [gateKeyError, setGateKeyError] = useState<string | null>(null);
  const [gateKeyBusy, setGateKeyBusy] = useState(false);
  const [bybitApiKey, setBybitApiKey] = useState('');
  const [bybitApiSecret, setBybitApiSecret] = useState('');
  const [bybitKeyStatus, setBybitKeyStatus] = useState<{ connected: boolean; connectedAt?: string | null; bybitUid?: string | null }>({ connected: false });
  const [bybitKeyError, setBybitKeyError] = useState<string | null>(null);
  const [bybitKeyBusy, setBybitKeyBusy] = useState(false);

  const runGateKeyAction = async (action: 'status' | 'connect' | 'disconnect', credentials?: { apiKey: string; apiSecret: string }) => {
    const { data, error } = await supabase.functions.invoke('gate-key', {
      body: { action, ...credentials },
    });
    if (error) {
      const context = (error as any).context;
      const responseBody = context && typeof context.json === 'function'
        ? await context.json().catch(() => null)
        : null;
      throw new Error(responseBody?.error || 'Sambungan API Gate belum dapat diproses.');
    }
    return data;
  };

  useEffect(() => {
    if (!student.has_kita) return;
    void runGateKeyAction('status').then((data) => {
      setGateKeyStatus(data || { connected: false });
    }).catch(() => setGateKeyStatus({ connected: false }));
  }, [student.has_kita]);

  const runBybitKeyAction = async (action: 'status' | 'connect' | 'disconnect', credentials?: { apiKey: string; apiSecret: string }) => {
    const { data, error } = await supabase.functions.invoke('bybit-key', {
      body: { action, ...credentials },
    });
    if (error) {
      const context = (error as any).context;
      const responseBody = context && typeof context.json === 'function'
        ? await context.json().catch(() => null)
        : null;
      throw new Error(responseBody?.error || 'Sambungan API Bybit belum dapat diproses.');
    }
    return data;
  };

  useEffect(() => {
    if (!student.has_kita) return;
    void runBybitKeyAction('status').then((data) => {
      setBybitKeyStatus(data || { connected: false });
    }).catch(() => setBybitKeyStatus({ connected: false }));
  }, [student.has_kita]);

  const handleConnectGateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateKeyError(null);
    setGateKeyBusy(true);
    try {
      const data = await runGateKeyAction('connect', { apiKey: gateApiKey, apiSecret: gateApiSecret });
      setGateKeyStatus(data);
      setGateApiKey('');
      setGateApiSecret('');
      showToast('API Gate disambungkan dan UID sepadan.');
    } catch (error) {
      setGateKeyError(error instanceof Error ? error.message : 'Sambungan API Gate belum dapat diproses.');
    } finally {
      setGateKeyBusy(false);
    }
  };

  const handleDisconnectGateKey = async () => {
    const prompt = language === 'ms' ? 'Putuskan sambungan API Gate dan padam kunci yang disimpan?' : 'Disconnect the Gate API and delete the saved key?';
    if (!window.confirm(prompt)) return;
    setGateKeyBusy(true);
    setGateKeyError(null);
    try {
      await runGateKeyAction('disconnect');
      setGateKeyStatus({ connected: false });
      showToast('Sambungan API Gate diputuskan.');
    } catch (error) {
      setGateKeyError(error instanceof Error ? error.message : 'Sambungan API Gate belum dapat diputuskan.');
    } finally {
      setGateKeyBusy(false);
    }
  };

  const handleConnectBybitKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setBybitKeyError(null);
    setBybitKeyBusy(true);
    try {
      const data = await runBybitKeyAction('connect', { apiKey: bybitApiKey, apiSecret: bybitApiSecret });
      setBybitKeyStatus(data);
      setBybitApiKey('');
      setBybitApiSecret('');
      showToast('API Bybit disambungkan dan UID sepadan.');
    } catch (error) {
      setBybitKeyError(error instanceof Error ? error.message : 'Sambungan API Bybit belum dapat diproses.');
    } finally {
      setBybitKeyBusy(false);
    }
  };

  const handleDisconnectBybitKey = async () => {
    const prompt = language === 'ms' ? 'Putuskan sambungan API Bybit dan padam kunci yang disimpan?' : 'Disconnect the Bybit API and delete the saved key?';
    if (!window.confirm(prompt)) return;
    setBybitKeyBusy(true);
    setBybitKeyError(null);
    try {
      await runBybitKeyAction('disconnect');
      setBybitKeyStatus({ connected: false });
      showToast('Sambungan API Bybit diputuskan.');
    } catch (error) {
      setBybitKeyError(error instanceof Error ? error.message : 'Sambungan API Bybit belum dapat diputuskan.');
    } finally {
      setBybitKeyBusy(false);
    }
  };

  const fetchAccounts = useCallback(async () => {
    if (!student.has_kita) return;
    setLoadingAccounts(true);
    setAccountsError(null);
    try {
      const { data, error } = await supabase
        .from('platform_accounts')
        .select('id, platform, account_ref, verified, created_at')
        .order('created_at', { ascending: true });

      if (error) {
        setAccountsError('Senarai akaun platform tidak dapat dimuatkan.');
      } else {
        setAccounts((data || []) as PlatformAccount[]);
      }
    } catch {
      setAccountsError('Senarai akaun platform tidak dapat dimuatkan.');
    } finally {
      setLoadingAccounts(false);
    }
  }, [student.has_kita]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const availablePlatforms = PORTAL_PLATFORMS.filter(
    (p) => !accounts.some((acc) => acc.platform === p.id)
  );

  // Keep selected platform valid when availablePlatforms changes
  useEffect(() => {
    if (availablePlatforms.length === 0) {
      setNewPlatform('');
    } else if (!newPlatform || !availablePlatforms.some((p) => p.id === newPlatform)) {
      setNewPlatform(availablePlatforms[0].id);
    }
  }, [accounts]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    if (!newPlatform) return;

    const trimmedRef = accountRef.trim();
    if (newPlatform === 'fomo') {
      if (!/^@[A-Za-z0-9_.-]{2,}$/.test(trimmedRef) && !trimmedRef.startsWith('@')) {
        setAddError('Username FOMO mesti bermula dengan @.');
        return;
      }
      if (!trimmedRef.startsWith('@') || trimmedRef.length < 2) {
        setAddError('Username FOMO mesti bermula dengan @.');
        return;
      }
    } else {
      if (!/^\d+$/.test(trimmedRef)) {
        setAddError('UID mestilah mengandungi nombor sahaja.');
        return;
      }
    }

    setAddingAccount(true);
    try {
      const { data, error } = await supabase
        .from('platform_accounts')
        .insert({
          student_id: student.id,
          platform: newPlatform,
          account_ref: trimmedRef,
        })
        .select('id, platform, account_ref, verified, created_at')
        .single();

      if (error) {
        const msg = (error.message || '').toLowerCase();
        if (
          msg.includes('platform_accounts_platform_account_ref_key') ||
          msg.includes('duplicate')
        ) {
          setAddError(
            'UID ini sudah didaftarkan oleh akaun lain. Hubungi kami jika ini akaun anda.'
          );
        } else {
          setAddError(error.message || 'Gagal menambah akaun platform.');
        }
        return;
      }

      if (data) {
        setAccounts((prev) => [...prev, data as PlatformAccount]);
      } else {
        await fetchAccounts();
      }
      setAccountRef('');
      setShowConnectExchange(false);
      showToast('Ditambah. Menunggu pengesahan.');
    } catch {
      setAddError('Ralat rangkaian. Sila cuba lagi.');
    } finally {
      setAddingAccount(false);
    }
  };

  const handleDeleteAccount = async (id: string) => {
    setDeletingId(id);
    setAccountsError(null);
    try {
      const { error } = await supabase
        .from('platform_accounts')
        .delete()
        .eq('id', id);

      if (error) {
        setAccountsError('Gagal memadam akaun platform. Sila cuba lagi.');
      } else {
        setAccounts((prev) => prev.filter((a) => a.id !== id));
        setConfirmDeleteId(null);
      }
    } catch {
      setAccountsError('Gagal memadam akaun platform. Sila cuba lagi.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-[#0B1430] border border-[#5CF2C0]/50 text-white text-xs sm:text-sm font-semibold shadow-2xl flex items-center gap-2 animate-fadeIn"
        >
          <CheckCircle2 className="w-4 h-4 text-[#5CF2C0] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Card A: Profil */}
      <section className="rounded-[20px] bg-[#0B1430] border border-white/[0.08] p-4 sm:p-5 space-y-3">
        <h2 className="text-lg font-bold text-white tracking-[-0.02em]">Profil</h2>

        <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 ${student.has_kita ? 'min-[900px]:grid-cols-4' : 'min-[900px]:grid-cols-3'}`}>
          <div className="space-y-1">
            <div className="text-[11px] uppercase tracking-[0.06em] text-white/45 font-semibold">
              Nama
            </div>
            <div className="text-sm font-medium text-white break-words">
              {student.full_name || '—'}
            </div>
          </div>

          {student.has_kita && (
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] uppercase tracking-[0.06em] text-white/45 font-semibold">Nickname</div>
              {editingNickname ? (
                <form onSubmit={handleSaveNickname} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      id="portal-nickname"
                      type="text"
                      required
                      autoFocus
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      maxLength={20}
                      placeholder="Contoh: trader_kita01"
                      className="min-w-0 flex-1 min-h-[38px] px-3 py-2 rounded-lg bg-[#060B1E] border border-white/[0.1] text-white placeholder-white/35 text-sm focus:outline-none focus:border-[#5CF2C0] transition-colors"
                    />
                    <button type="submit" disabled={savingProfile} aria-label="Simpan nickname" title="Simpan"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#5CF2C0] text-[#060B1E] hover:opacity-90 disabled:opacity-50">
                      {savingProfile ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    </button>
                    <button type="button" onClick={() => { setNickname(student.nickname || ''); setProfileError(null); setEditingNickname(false); }}
                      aria-label="Batal edit nickname" title="Batal"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 text-white/60 hover:text-white">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {profileError && <div className="text-xs text-[#E5484D]">{profileError}</div>}
                </form>
              ) : (
                <div className="flex min-h-6 items-center gap-2">
                  <div className="text-sm font-medium text-white break-words">{student.nickname || '—'}</div>
                  <button type="button" onClick={() => { setNickname(student.nickname || ''); setProfileError(null); setEditingNickname(true); }}
                    aria-label="Edit nickname" title="Edit nickname"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/50 hover:bg-white/[0.06] hover:text-[#5CF2C0]">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="space-y-1">
            <div className="text-[11px] uppercase tracking-[0.06em] text-white/45 font-semibold">
              Email
            </div>
            <div className="text-sm font-medium text-white/85 break-all">
              {student.email || '—'}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] uppercase tracking-[0.06em] text-white/45 font-semibold">
              Kelas
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {student.has_cab && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#5CF2C0]/15 text-[#5CF2C0] border border-[#5CF2C0]/30">
                  CAB
                </span>
              )}
              {student.has_kita && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F2B417]/15 text-[#F2B417] border border-[#F2B417]/30">
                  KITA
                </span>
              )}
              {!student.has_cab && !student.has_kita && (
                <span className="text-sm text-white/50">—</span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Card C (KITA only): Akaun platform anda */}
      {student.has_kita && (
        <section className="space-y-4">
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-white tracking-[-0.02em]">
              Akaun platform anda
            </h2>
            <p className="text-xs sm:text-sm text-white/60 leading-relaxed">
              Hubungkan UID bursa anda untuk pengesahan dan data jurnal. Akaun perlu didaftarkan melalui pautan rujukan Bicara Krypto.{' '}
              <Link
                to="/beli-jual-kripto"
                className="inline-flex items-center gap-1 text-[#5CF2C0] font-medium hover:underline"
              >
                <span>Lihat pautan rujukan</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </p>
          </div>

          {accountsError && (
            <div className="text-xs text-[#E5484D] bg-[#E5484D]/10 border border-[#E5484D]/30 rounded-lg px-3.5 py-2.5">
              {accountsError}
            </div>
          )}

          {/* Connect exchange action sits directly below the referral guidance. */}
          {availablePlatforms.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setAddError(null);
                setShowConnectExchange(true);
              }}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#5CF2C0] px-5 py-2.5 text-sm font-semibold text-[#060B1E] hover:opacity-95 transition-opacity"
            >
              <span>Sambungkan bursa anda</span>
            </button>
          )}

          {showConnectExchange && availablePlatforms.length > 0 && (
            <div
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !addingAccount) setShowConnectExchange(false);
              }}
            >
              <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="connect-exchange-title"
                onSubmit={handleAddAccount}
                className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0B1430] p-5 shadow-2xl sm:p-6 space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
            <h3 id="connect-exchange-title" className="text-lg font-bold text-white">Sambungkan bursa anda</h3>
                    <p className="mt-1 text-sm text-white/55">Pilih platform dan masukkan UID bursa anda.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowConnectExchange(false)}
                    disabled={addingAccount}
                                aria-label="Tutup"
                    className="rounded-lg p-2 text-white/60 hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="platform-select" className="block text-xs font-semibold text-white/80">Platform</label>
                    <select
                      id="platform-select"
                      value={newPlatform}
                      onChange={(e) => {
                        setNewPlatform(e.target.value as LeaderboardPlatform);
                        setAccountRef('');
                        setAddError(null);
                      }}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg bg-[#060B1E] border border-white/[0.1] text-white text-sm focus:outline-none focus:border-[#5CF2C0] cursor-pointer"
                    >
                      {availablePlatforms.map((plat) => (
                        <option key={plat.id} value={plat.id} className="bg-[#0B1430] text-white">{plat.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="platform-account-ref" className="block text-xs font-semibold text-white/80">
                      {newPlatform === 'fomo' ? 'Username FOMO' : 'UID'}
                    </label>
                    <input
                      id="platform-account-ref"
                      type="text"
                      inputMode={newPlatform === 'fomo' ? 'text' : 'numeric'}
                      value={accountRef}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAccountRef(newPlatform !== 'fomo' ? val.replace(/\D/g, '') : val);
                        setAddError(null);
                      }}
                      placeholder={newPlatform === 'fomo' ? '@username' : 'Masukkan UID (nombor sahaja)'}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#060B1E] border border-white/[0.1] text-white placeholder-white/35 text-sm focus:outline-none focus:border-[#5CF2C0] transition-colors"
                      autoFocus
                    />
                  </div>
                </div>
                {addError && <div role="alert" className="text-xs text-[#E5484D] bg-[#E5484D]/10 border border-[#E5484D]/30 rounded-lg px-3.5 py-2.5">{addError}</div>}
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowConnectExchange(false)} disabled={addingAccount}
                    className="min-h-11 rounded-lg border border-white/15 px-4 text-sm font-semibold text-white/75 hover:text-white disabled:opacity-50">
                    Batal
                  </button>
                  <button type="submit" disabled={addingAccount || !newPlatform}
                    className="min-h-11 rounded-lg bg-[#5CF2C0] px-5 text-sm font-semibold text-[#060B1E] hover:opacity-95 disabled:opacity-50">
                    {addingAccount ? 'Menyambungkan...' : 'Sambungkan akaun'}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-white">Akaun bursa</h3>

            {loadingAccounts ? (
              <div className="h-24 animate-pulse rounded-2xl bg-white/[0.05]" />
            ) : accounts.length > 0 ? (
              <div className="space-y-3">
                {accounts.map((acc) => {
                  const isConfirming = confirmDeleteId === acc.id;
                  const isDeleting = deletingId === acc.id;
                  const isGate = acc.platform === 'gateio';
                  const isBybit = acc.platform === 'bybit';
                  return (
                    <div key={acc.id} className="grid grid-cols-1 gap-3 rounded-2xl border border-white/[0.08] bg-[#0B1430] p-4 sm:p-5 lg:grid-cols-[minmax(240px,0.9fr)_minmax(0,1.6fr)] lg:items-start">
                      <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#060B1E] px-3.5 py-3.5">
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
                          <span className="text-sm font-semibold text-white">{getPlatformLabel(acc.platform)}</span>
                          <span title={acc.account_ref} className="max-w-[170px] truncate font-mono text-xs text-white/75 sm:text-sm">{acc.account_ref}</span>
                          {acc.verified ? (
                            <span className="inline-flex items-center rounded-full border border-[#5CF2C0]/30 bg-[#5CF2C0]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#5CF2C0]">Disahkan</span>
                          ) : (
                            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-white/60">Menunggu pengesahan</span>
                          )}
                        </div>
                        {isConfirming ? (
                          <div className="flex shrink-0 items-center gap-2 text-xs">
                            <span className="hidden text-white/75 sm:inline">Padam?</span>
                            <button type="button" onClick={() => handleDeleteAccount(acc.id)} disabled={isDeleting} className="rounded-md bg-[#E5484D] px-2.5 py-1 font-semibold text-white disabled:opacity-50">{isDeleting ? '...' : 'Ya'}</button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)} disabled={isDeleting} className="rounded-md bg-white/10 px-2.5 py-1 font-medium text-white/80 hover:text-white">Batal</button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => setConfirmDeleteId(acc.id)} aria-label={`Padam akaun ${getPlatformLabel(acc.platform)}`} className="shrink-0 rounded-lg p-2 text-white/45 transition-colors hover:bg-[#E5484D]/10 hover:text-[#E5484D]">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      {isGate ? (
                        <div className="min-w-0 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                      <KeyRound className="h-4 w-4 text-[#5CF2C0]" /> Sambungan API Gate
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-white/55">Sambungan baca sahaja untuk data jurnal Gate.</p>
                  </div>
                  {gateKeyStatus.connected && (
                    <span className="shrink-0 rounded-full border border-[#5CF2C0]/30 bg-[#5CF2C0]/10 px-2.5 py-1 text-[11px] font-semibold text-[#5CF2C0]">
                      Aktif
                    </span>
                  )}
                </div>

                {gateKeyStatus.connected ? (
                  <div className="rounded-xl border border-white/[0.08] bg-[#060B1E] p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white">Gate UID · {gateKeyStatus.gateUid || acc.account_ref}</p>
                        <p className="mt-1 text-[11px] text-white/55">Sambung semula sekitar {gateKeyStatus.renewBy ? new Date(gateKeyStatus.renewBy).toLocaleDateString(language === 'en' ? 'en-MY' : 'ms-MY') : language === 'en' ? '90 days' : '90 hari'}.</p>
                      </div>
                      <button type="button" onClick={() => void handleDisconnectGateKey()} disabled={gateKeyBusy}
                        className="min-h-9 shrink-0 rounded-lg border border-white/15 px-3 text-xs font-semibold text-white/75 hover:border-red-300/40 hover:text-red-200 disabled:opacity-50">
                        Putuskan sambungan
                      </button>
                    </div>
                    <details className="group border-t border-white/[0.08] pt-2.5">
                      <summary className="cursor-pointer list-none text-[11px] font-medium text-white/55 hover:text-white/80">Keselamatan dan kebenaran <span className="float-right">+</span></summary>
                      <p className="mt-2 text-[11px] leading-relaxed text-white/50">Gunakan APIv4 Gate dengan kebenaran baca sahaja untuk Account. Jangan aktifkan kebenaran tulis untuk Spot, Futures atau Wallet, dan jangan aktifkan pengeluaran. Key tanpa ikatan IP tamat tempoh selepas 90 hari.</p>
                    </details>
                  </div>
                ) : (
                  <form onSubmit={handleConnectGateKey} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2 rounded-lg border border-amber-300/15 bg-amber-300/[0.06] px-3 py-2 text-[11px] leading-relaxed text-white/60">
                      Gunakan APIv4 dengan kebenaran baca sahaja untuk Account. Jangan aktifkan dagangan, kebenaran tulis Wallet atau pengeluaran. Key tanpa ikatan IP tamat tempoh selepas 90 hari.
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="gate-api-key" className="block text-xs font-semibold text-white/80">Gate API Key</label>
                      <input id="gate-api-key" type="password" autoComplete="off" value={gateApiKey} onChange={(e) => setGateApiKey(e.target.value)} required maxLength={256}
                        className="w-full min-h-11 rounded-lg border border-white/[0.1] bg-[#060B1E] px-4 py-2.5 text-sm text-white focus:border-[#5CF2C0] focus:outline-none" />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="gate-api-secret" className="block text-xs font-semibold text-white/80">Gate API Secret</label>
                      <input id="gate-api-secret" type="password" autoComplete="new-password" value={gateApiSecret} onChange={(e) => setGateApiSecret(e.target.value)} required maxLength={256}
                        className="w-full min-h-11 rounded-lg border border-white/[0.1] bg-[#060B1E] px-4 py-2.5 text-sm text-white focus:border-[#5CF2C0] focus:outline-none" />
                    </div>
                    <p className="sm:col-span-2 text-[11px] leading-relaxed text-white/45">Key dihantar dengan selamat ke server dan disimpan secara terenkripsi. Jangan kongsi key melalui chat atau borang UID.</p>
                    <div className="sm:col-span-2">
                      <button type="submit" disabled={gateKeyBusy || !acc.verified}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#5CF2C0] px-5 py-2.5 text-sm font-semibold text-[#060B1E] hover:opacity-95 disabled:opacity-50">
                        {gateKeyBusy && <LoaderCircle className="h-4 w-4 animate-spin" />}
                        {gateKeyBusy ? 'Mengesahkan...' : 'Sambungkan API Gate'}
                      </button>
                      {!acc.verified && <span className="ml-3 text-xs text-amber-200">Sahkan UID Gate dahulu.</span>}
                    </div>
                  </form>
                )}
                {gateKeyError && <p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 px-3.5 py-2.5 text-xs text-red-200">{gateKeyError}</p>}
                        </div>
                      ) : isBybit ? (
                        <div className="min-w-0 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                                <KeyRound className="h-4 w-4 text-[#5CF2C0]" /> Sambungan API Bybit
                              </h3>
                              <p className="mt-1 text-xs leading-relaxed text-white/55">Sambungan baca sahaja untuk data jurnal Bybit.</p>
                            </div>
                            {bybitKeyStatus.connected && (
                              <span className="shrink-0 rounded-full border border-[#5CF2C0]/30 bg-[#5CF2C0]/10 px-2.5 py-1 text-[11px] font-semibold text-[#5CF2C0]">Disambungkan</span>
                            )}
                          </div>

                          {bybitKeyStatus.connected ? (
                            <div className="rounded-xl border border-white/[0.08] bg-[#060B1E] p-3.5">
                              <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-xs font-medium text-white">UID Bybit · {bybitKeyStatus.bybitUid || acc.account_ref}</p>
                                  <p className="mt-1 text-[11px] text-white/55">Kunci API baca sahaja disahkan.</p>
                                </div>
                                <button type="button" onClick={() => void handleDisconnectBybitKey()} disabled={bybitKeyBusy}
                                  className="min-h-9 shrink-0 rounded-lg border border-white/15 px-3 text-xs font-semibold text-white/75 hover:border-red-300/40 hover:text-red-200 disabled:opacity-50">
                                  Putuskan sambungan
                                </button>
                              </div>
                            </div>
                          ) : (
                            <form onSubmit={handleConnectBybitKey} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div className="sm:col-span-2 rounded-lg border border-amber-300/15 bg-amber-300/[0.06] px-3 py-2 text-[11px] leading-relaxed text-white/60">
                                Gunakan API Key Bybit dengan akses baca sahaja. Jangan aktifkan kebenaran dagangan atau pengeluaran.
                              </div>
                              <div className="space-y-1.5">
                                <label htmlFor={`bybit-api-key-${acc.id}`} className="block text-xs font-semibold text-white/80">API Key Bybit</label>
                                <input id={`bybit-api-key-${acc.id}`} type="password" autoComplete="off" value={bybitApiKey} onChange={(e) => setBybitApiKey(e.target.value)} required maxLength={256}
                                  className="w-full min-h-11 rounded-lg border border-white/[0.1] bg-[#060B1E] px-4 py-2.5 text-sm text-white focus:border-[#5CF2C0] focus:outline-none" />
                              </div>
                              <div className="space-y-1.5">
                                <label htmlFor={`bybit-api-secret-${acc.id}`} className="block text-xs font-semibold text-white/80">API Secret Bybit</label>
                                <input id={`bybit-api-secret-${acc.id}`} type="password" autoComplete="new-password" value={bybitApiSecret} onChange={(e) => setBybitApiSecret(e.target.value)} required maxLength={256}
                                  className="w-full min-h-11 rounded-lg border border-white/[0.1] bg-[#060B1E] px-4 py-2.5 text-sm text-white focus:border-[#5CF2C0] focus:outline-none" />
                              </div>
                              <p className="sm:col-span-2 text-[11px] leading-relaxed text-white/45">Kunci dihantar ke server dan disimpan secara terenkripsi. Jangan kongsi dalam chat atau borang UID.</p>
                              <div className="sm:col-span-2">
                                <button type="submit" disabled={bybitKeyBusy || !acc.verified}
                                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#5CF2C0] px-5 py-2.5 text-sm font-semibold text-[#060B1E] hover:opacity-95 disabled:opacity-50">
                                  {bybitKeyBusy && <LoaderCircle className="h-4 w-4 animate-spin" />}
                                  {bybitKeyBusy ? 'Mengesahkan...' : 'Sambungkan API Bybit'}
                                </button>
                                {!acc.verified && <span className="ml-3 text-xs text-amber-200">Sahkan UID Bybit dahulu.</span>}
                              </div>
                            </form>
                          )}
                          {bybitKeyError && <p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 px-3.5 py-2.5 text-xs text-red-200">{bybitKeyError}</p>}
                        </div>
                      ) : (
                        <div className="flex min-h-14 items-center rounded-xl border border-white/[0.08] bg-[#060B1E] px-3.5 py-3 text-xs text-white/55">
                          Sambungan API {getPlatformLabel(acc.platform)} akan tersedia kemudian.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-white/[0.06] bg-[#060B1E]/60 px-4 py-3 text-xs text-white/50">
                Belum ada akaun platform didaftarkan lagi.
              </div>
            )}
          </div>
        </section>
      )}

      {/* Card D: Perlukan bantuan? */}
      <section className="rounded-[20px] bg-[#0B1430] border border-white/[0.08] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-white tracking-[-0.02em]">
            Perlukan bantuan?
          </h2>
          <p className="text-xs sm:text-sm text-white/60">
            Jika ada sebarang isu akses portal atau pengesahan akaun, hubungi pasukan kami.
          </p>
        </div>

        <a
          href={CONFIG.portal.whatsappHelp}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#5CF2C0] text-[#060B1E] font-semibold text-xs sm:text-sm hover:opacity-95 transition-opacity shrink-0"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Hubungi kami di WhatsApp</span>
        </a>
      </section>
    </div>
  );
};
