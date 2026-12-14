import React, { useEffect, useState, useCallback, useRef } from 'react';
import type { Session } from '@supabase/supabase-js';
import { CONFIG } from '../config';
import { supabase } from '../lib/supabase';
import { useRouter } from '../router';
import { PortalTab, StudentRecord } from '../components/portal/portalUtils';
import { PortalLoginCard } from '../components/portal/PortalLoginCard';
import { PortalContentTab } from '../components/portal/PortalContentTab';
import { PortalAccountTab } from '../components/portal/PortalAccountTab';
import { PortalKitaJournalTab } from '../components/portal/PortalKitaJournalTab';
import { PortalLanguageToggle, PortalLanguage, readPortalLanguage, savePortalLanguage, translatePortalNode } from '../components/portal/portalLanguage';
import { isPortalAdminEmail } from '../components/portal/portalAccess';
import { PortalAdminDashboard } from '../components/portal/PortalAdminDashboard';
import { ArrowLeft, BookOpen, LockKeyhole, LogOut, MessageCircle, ShieldAlert } from 'lucide-react';

type PortalCourse = 'kita' | 'cab';

function readCourseFromHash(): PortalCourse | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#/, '').toLowerCase();
  if (raw.startsWith('kita-') || ['kita', 'jurnal', 'journal'].includes(raw)) return 'kita';
  if (raw.startsWith('cab-') || raw === 'cab') return 'cab';
  return null;
}

function readTabFromHash(hasKita: boolean): PortalTab {
  if (typeof window === 'undefined') return 'kandungan';
  const raw = window.location.hash.replace(/^#/, '').toLowerCase();
  const tab = raw.includes('-') ? raw.split('-').slice(1).join('-') : raw;
  if (tab === 'akaun' || tab === 'account') return 'akaun';
  if ((tab === 'jurnal' || tab === 'journal') && hasKita) return 'jurnal';
  return 'kandungan';
}

function detectAndCleanOAuthError(): boolean {
  if (typeof window === 'undefined') return false;

  const searchParams = new URLSearchParams(window.location.search);
  const rawHash = window.location.hash.replace(/^#/, '');
  const hashParams = new URLSearchParams(rawHash.includes('=') ? rawHash : '');

  const hasError =
    searchParams.has('error') ||
    searchParams.has('error_description') ||
    hashParams.has('error') ||
    hashParams.has('error_description');

  if (hasError) {
    searchParams.delete('error');
    searchParams.delete('error_code');
    searchParams.delete('error_description');

    const remainingSearch = searchParams.toString();
    const keepHash =
      rawHash && !rawHash.includes('error') ? `#${rawHash}` : '';
    const nextUrl = `${window.location.pathname}${remainingSearch ? `?${remainingSearch}` : ''}${keepHash}`;
    window.history.replaceState({}, '', nextUrl);
  }

  return hasError;
}

export const PortalPage: React.FC = () => {
  const { navigate, currentPath } = useRouter();
  const isAdminRoute = currentPath === '/portal/admin';
  const [language, setLanguage] = useState<PortalLanguage>(readPortalLanguage);
  const portalRootRef = useRef<HTMLElement>(null);
  const translatedTextRef = useRef(new WeakMap<Text, { source: string; rendered: string }>());
  const translatedAttributeRef = useRef(new WeakMap<Element, Map<string, { source: string; rendered: string }>>());

  const handleLanguageChange = (next: PortalLanguage) => {
    savePortalLanguage(next);
    setLanguage(next);
  };

  const [hasAuthError, setHasAuthError] = useState<boolean>(() =>
    detectAndCleanOAuthError()
  );
  const [session, setSession] = useState<Session | null>(null);
  const [isPortalAdmin, setIsPortalAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [studentLoading, setStudentLoading] = useState(false);
  const [studentChecked, setStudentChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<PortalTab>(() =>
    readTabFromHash(true)
  );
  const [selectedCourse, setSelectedCourse] = useState<PortalCourse | null>(() => readCourseFromHash());

  // Localize fixed portal UI text across tabs and dynamically loaded panels.
  useEffect(() => {
    const root = portalRootRef.current;
    if (!root) return;
    const translate = () => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const text = node as Text;
        if (!text.data.trim() || text.parentElement?.closest('.portal-user-content,[data-portal-language-toggle]')) continue;
        let state = translatedTextRef.current.get(text);
        if (!state) {
          state = { source: text.data, rendered: text.data };
          translatedTextRef.current.set(text, state);
        } else if (text.data !== state.rendered) {
          // React may reuse a text node for a state change (for example,
          // “Menyemak…” -> “UID Gate disahkan”). Treat that as new source text
          // instead of restoring the stale string captured on first render.
          state.source = text.data;
        }
        const next = translatePortalNode(state.source, language);
        state.rendered = next;
        if (text.data !== next) text.data = next;
      }
      root.querySelectorAll<HTMLElement>('[placeholder],[title],[aria-label]').forEach((element) => {
        if (element.closest('.portal-user-content,[data-portal-language-toggle]')) return;
        let saved = translatedAttributeRef.current.get(element);
        if (!saved) { saved = new Map(); translatedAttributeRef.current.set(element, saved); }
        for (const name of ['placeholder', 'title', 'aria-label']) {
          const current = element.getAttribute(name);
          if (current === null) continue;
          let state = saved.get(name);
          if (!state) { state = { source: current, rendered: current }; saved.set(name, state); }
          else if (current !== state.rendered) state.source = current;
          const next = translatePortalNode(state.source, language);
          state.rendered = next;
          if (current !== next) element.setAttribute(name, next);
        }
      });
    };
    translate();
    const observer = new MutationObserver(translate);
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
    return () => observer.disconnect();
  }, [language, session, student]);

  // Add <meta name="robots" content="noindex"> while on /portal
  useEffect(() => {
    const existing = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    const previousContent = existing ? existing.getAttribute('content') : null;
    let created = false;

    let meta = existing;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
      created = true;
    }
    meta.content = 'noindex';

    return () => {
      if (created && meta && meta.parentNode) {
        meta.parentNode.removeChild(meta);
      } else if (meta && previousContent !== null) {
        meta.setAttribute('content', previousContent);
      }
    };
  }, []);

  // Load student row from Supabase when authenticated
  const loadStudent = useCallback(async (userId: string) => {
    setStudentLoading(true);
    try {
      const { data, error } = await supabase
        .from('students')
        .select(
          'id, full_name, email, has_cab, has_kita, status, nickname, leaderboard_opt_in'
        )
        .maybeSingle();

      if (error || !data) {
        setStudent(null);
      } else {
        const record = data as StudentRecord;
        setStudent(record);
        const requestedCourse = readCourseFromHash();
        const allowed = requestedCourse === 'kita' ? record.has_kita : requestedCourse === 'cab' ? record.has_cab : false;
        setSelectedCourse(allowed ? requestedCourse : null);
        setActiveTab(readTabFromHash(Boolean(record.has_kita)));
      }
    } catch {
      setStudent(null);
    } finally {
      setStudentLoading(false);
      setStudentChecked(true);
    }
  }, [/* userId passed via call */]);

  // Initialize session & subscribe to auth state changes
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      // Re-check URL errors in case SPA navigated with query/hash
      if (detectAndCleanOAuthError() && mounted) {
        setHasAuthError(true);
      }

      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      const currentSession = data.session;
      setSession(currentSession);
      const adminLogin = isPortalAdminEmail(currentSession?.user.email);
      setIsPortalAdmin(adminLogin);
      setAuthReady(true);

      if (adminLogin) {
        setStudent(null);
        setStudentChecked(true);
      } else if (currentSession?.user) {
        await loadStudent(currentSession.user.id);
      } else {
        setStudent(null);
        setStudentChecked(true);
      }
    };

    init();

    const { data: subscription } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        const adminLogin = isPortalAdminEmail(nextSession?.user.email);
        setIsPortalAdmin(adminLogin);
        setAuthReady(true);

        if (event === 'SIGNED_IN') {
          setHasAuthError(false);
        }

        if (adminLogin) {
          setStudent(null);
          setStudentChecked(true);
        } else if (nextSession?.user) {
          await loadStudent(nextSession.user.id);
        } else {
          setStudent(null);
          setStudentChecked(true);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadStudent]);

  useEffect(() => {
    if (!session?.user) return;
    let returnToAdmin = false;
    try {
      returnToAdmin = sessionStorage.getItem('bkp-admin-portal-return') === '1';
      if (returnToAdmin) sessionStorage.removeItem('bkp-admin-portal-return');
    } catch { /* The normal portal route still works if session storage is unavailable. */ }
    if (returnToAdmin && isPortalAdmin && currentPath !== '/portal/admin') navigate('/portal/admin');
  }, [currentPath, isPortalAdmin, navigate, session]);

  // Sync tab with URL hash changes
  useEffect(() => {
    const onHashChange = () => {
      if (student) {
        setActiveTab(readTabFromHash(Boolean(student.has_kita)));
        const requestedCourse = readCourseFromHash();
        if (requestedCourse === 'kita' && student.has_kita) setSelectedCourse('kita');
        else if (requestedCourse === 'cab' && student.has_cab) setSelectedCourse('cab');
        else if (window.location.hash === '#kelas') setSelectedCourse(null);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [student]);

  // Send KITA students back to the screener after its Google sign-in flow.
  useEffect(() => {
    if (window.sessionStorage.getItem('bkp-post-auth-route') !== '/screener') return;
    if (!studentChecked || studentLoading) return;

    window.sessionStorage.removeItem('bkp-post-auth-route');
    if (session?.user) navigate('/screener');
  }, [navigate, session, student, studentChecked, studentLoading]);

  const handleSelectTab = (tab: PortalTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/portal#${selectedCourse || 'kita'}-${tab}`);
    }
  };

  const handleSelectCourse = (course: PortalCourse) => {
    if (!student || (course === 'kita' && !student.has_kita) || (course === 'cab' && !student.has_cab)) return;
    setSelectedCourse(course);
    setActiveTab('kandungan');
    window.history.replaceState(null, '', `/portal#${course}-kandungan`);
  };

  const handleBackToCourses = () => {
    setSelectedCourse(null);
    window.history.replaceState(null, '', '/portal#kelas');
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore signOut errors and reset local view
    }
    setSession(null);
    setIsPortalAdmin(false);
    setStudent(null);
    setHasAuthError(false);
    navigate('/portal');
  };

  const handleStudentUpdated = (updated: Partial<StudentRecord>) => {
    setStudent((prev) => (prev ? { ...prev, ...updated } : prev));
  };

  // Loading state
  if (!authReady || (session?.user && (!studentChecked || studentLoading))) {
    return (
      <section className="py-12 sm:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="rounded-[20px] bg-[#0B1430] border border-white/[0.08] p-6 sm:p-8 animate-pulse space-y-4">
            <div className="h-6 w-48 rounded bg-white/[0.08]" />
            <div className="h-4 w-72 rounded bg-white/[0.05]" />
            <div className="h-24 w-full rounded-xl bg-white/[0.04]" />
          </div>
        </div>
      </section>
    );
  }

  // Not logged in -> Login screen
  if (!session?.user) {
    return (
      <section id="portal-page-root" ref={portalRootRef} className="py-14 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 flex justify-end mb-4" data-portal-language-toggle><PortalLanguageToggle language={language} onChange={handleLanguageChange} /></div>
        <PortalLoginCard hasAuthError={hasAuthError} />
      </section>
    );
  }

  if (isAdminRoute && !isPortalAdmin) {
    return (
      <section id="portal-page-root" ref={portalRootRef} className="py-14 sm:py-24">
        <div className="mx-auto max-w-md px-4 flex justify-end mb-4" data-portal-language-toggle><PortalLanguageToggle language={language} onChange={handleLanguageChange} /></div>
        <div className="mx-auto max-w-md space-y-5 rounded-[20px] border border-white/[0.08] bg-[#0B1430] p-6 text-center sm:p-8">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-300" />
          <p className="text-sm text-white">Akses admin hanya untuk bicarakapital2026@gmail.com.</p>
          <button type="button" onClick={handleSignOut} className="min-h-11 rounded-lg bg-[#5CF2C0] px-5 text-sm font-semibold text-[#060B1E]">Log keluar</button>
        </div>
      </section>
    );
  }

  if (isPortalAdmin) {
    return <PortalAdminDashboard rootRef={portalRootRef} language={language} onLanguageChange={handleLanguageChange} onSignOut={handleSignOut} />;
  }

  // Logged in, but no student record or status is suspended
  if (!student || student.status === 'suspended') {
    return (
      <section id="portal-page-root" ref={portalRootRef} className="py-14 sm:py-24">
        <div className="mx-auto max-w-md px-4 flex justify-end mb-4" data-portal-language-toggle><PortalLanguageToggle language={language} onChange={handleLanguageChange} /></div>
        <div className="max-w-md w-full mx-auto px-4">
          <div className="rounded-[20px] bg-[#0B1430] border border-white/[0.08] p-6 sm:p-8 text-center space-y-5 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-[#E5484D]/15 border border-[#E5484D]/30 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6 text-[#E5484D]" />
            </div>
            <p className="text-sm sm:text-base font-medium text-white leading-relaxed">
              Akaun anda tiada akses portal. Hubungi kami di WhatsApp.
            </p>
            <div className="space-y-2.5 pt-1">
              <a
                href={CONFIG.portal.whatsappHelp}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] px-5 py-2.5 rounded-lg bg-[#5CF2C0] text-[#060B1E] font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Hubungi kami di WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-lg border border-white/[0.12] text-white/75 hover:text-white hover:border-white/25 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Log keluar</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // First word of full_name
  const firstWord =
    (student.full_name || '').trim().split(/\s+/)[0] ||
    (student.email || '').split('@')[0] ||
    'Pelajar';

  const courseAllowed = selectedCourse === 'kita' ? student.has_kita : selectedCourse === 'cab' ? student.has_cab : false;
  const resolvedCourse = courseAllowed ? selectedCourse : null;
  const tabs: Array<{ id: PortalTab; label: string }> = [
    { id: 'kandungan', label: 'Kandungan' },
    ...(resolvedCourse === 'kita' ? [{ id: 'jurnal' as PortalTab, label: 'Trading Journal' }] : []),
    { id: 'akaun', label: 'Akaun Saya' },
  ];

  const resolvedTab: PortalTab = activeTab === 'leaderboard' ? 'kandungan' : activeTab;

  return (
    <section id="portal-page-root" ref={portalRootRef} className="py-8 sm:py-12 pb-24">
      <div className={`${resolvedTab === 'jurnal' ? 'max-w-[1600px]' : 'max-w-5xl'} mx-auto px-4 sm:px-6 lg:px-8 space-y-6`}>
        {/* Top bar inside portal */}
        <div className="rounded-[20px] bg-[#0B1430] border border-white/[0.08] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-[-0.02em]">
              Hai, {firstWord}
            </h1>
            {resolvedCourse && <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#5CF2C0]/10 text-[#5CF2C0] border border-[#5CF2C0]/25">{resolvedCourse.toUpperCase()}</span>}
          </div>

          <div className="flex items-center gap-2">
            <div data-portal-language-toggle><PortalLanguageToggle language={language} onChange={handleLanguageChange} /></div>
            {resolvedCourse && <button type="button" onClick={handleBackToCourses} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs sm:text-sm font-medium text-white/65 hover:text-white hover:border-white/25"><ArrowLeft className="h-4 w-4" /><span>Tukar kelas</span></button>}
            <button type="button" onClick={handleSignOut} className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-white/60 hover:text-white transition-colors cursor-pointer py-1.5 px-2"><LogOut className="w-4 h-4" /><span>Log keluar</span></button>
          </div>
        </div>

        {!resolvedCourse ? (
          <div className="space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5CF2C0]">Portal pelajar</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-white">Pilih kelas anda</h2>
              <p className="mt-2 text-sm text-white/55">Buka ruang pembelajaran untuk kelas yang anda telah daftar.</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {([
                { id: 'kita' as const, title: 'KITA', subtitle: 'Kandungan kelas dan KITA Trading Journal', allowed: student.has_kita, accent: '#F2B417' },
                { id: 'cab' as const, title: 'Crypto Alpha Bootcamp', subtitle: 'Kandungan dan bahan pembelajaran CAB', allowed: student.has_cab, accent: '#5CF2C0' },
              ]).map((course) => (
                <button key={course.id} type="button" disabled={!course.allowed} onClick={() => handleSelectCourse(course.id)} className={`group rounded-2xl border p-6 text-left transition-all ${course.allowed ? 'border-white/[0.10] bg-[#0B1430] hover:-translate-y-0.5 hover:border-[#5CF2C0]/45 hover:bg-[#101b3c]' : 'cursor-not-allowed border-white/[0.06] bg-[#080f24] opacity-60'}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ color: course.accent, backgroundColor: `${course.accent}18`, border: `1px solid ${course.accent}40` }}><BookOpen className="h-5 w-5" /></div>
                    {course.allowed ? <span className="rounded-full border border-[#5CF2C0]/25 bg-[#5CF2C0]/10 px-2.5 py-1 text-[11px] font-semibold text-[#5CF2C0]">Akses aktif</span> : <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/50"><LockKeyhole className="h-3 w-3" />Belum berdaftar</span>}
                  </div>
                  <h3 className="mt-5 text-xl font-bold text-white">{course.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/55">{course.allowed ? course.subtitle : 'Kelas ini hanya tersedia kepada pelajar berdaftar.'}</p>
                  <span className={`mt-6 inline-flex items-center gap-2 text-sm font-semibold ${course.allowed ? 'text-[#5CF2C0]' : 'text-white/35'}`}>{course.allowed ? 'Masuk kelas' : 'Akses dikunci'}<span aria-hidden="true">→</span></span>
                </button>
              ))}
            </div>
          </div>
        ) : (
        <>
        {/* Tabs */}
        <div className="border-b border-white/[0.08] flex items-center gap-2 overflow-x-auto touch-scroll">
          {tabs.map((tab) => {
            const isActive = resolvedTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`min-h-[44px] px-4 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? 'border-[#5CF2C0] text-[#5CF2C0]'
                    : 'border-transparent text-white/60 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div>
          {resolvedTab === 'kandungan' && <PortalContentTab student={student} course={resolvedCourse} />}
          {resolvedTab === 'akaun' && (
            <PortalAccountTab
              student={student}
              language={language}
              onStudentUpdated={handleStudentUpdated}
            />
          )}
          {resolvedTab === 'jurnal' && resolvedCourse === 'kita' && (
            <PortalKitaJournalTab
              student={student}
              language={language}
              onGoToAccount={() => handleSelectTab('akaun')}
            />
          )}
        </div>
        </>
        )}
      </div>
    </section>
  );
};
