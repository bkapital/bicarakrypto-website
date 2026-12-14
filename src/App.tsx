/**
 * Bicara Krypto - Official Website Application
 * Perintis Crypto & Blockchain Malaysia
 */

import React, { useEffect } from 'react';
import { RouterProvider, useRouter } from './router';
import { AnnouncementBar } from './components/AnnouncementBar';
import { Navbar } from './components/Navbar';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { Footer } from './components/Footer';
import { supabase } from './lib/supabase';
import { clearPendingScreenerAuth, hasPendingScreenerAuth, markScreenerAuthFailed } from './lib/screenerAccess';

// Pages
import { HomePage } from './pages/HomePage';
import { ClassDetailPage } from './pages/ClassDetailPage';
// Halaman Kad Kripto & Wallet Kripto disembunyikan buat sementara:
// import { CardPage } from './pages/CardPage';
// import { WalletPage } from './pages/WalletPage';
import { ExchangePage } from './pages/ExchangePage';
import { ContactPage } from './pages/ContactPage';
import { PolicyPage } from './pages/PolicyPage';
import { PortalPage } from './pages/PortalPage';
import { MPCryptoIndexPage } from './pages/MPCryptoIndexPage';
import { ScreenerPage } from './pages/ScreenerPage';

const AppContent: React.FC = () => {
  const { currentPath, navigate } = useRouter();
  const isScreener = currentPath === '/screener';

  // Supabase may return OAuth users to the configured Site URL (the homepage)
  // when a nested redirect URL is not on the Auth redirect allow list.
  useEffect(() => {
    if (!hasPendingScreenerAuth()) return;
    // The OAuth callback now lands directly on /screener. Consume the one-time
    // return marker there so it cannot pull a user back after they leave.
    if (currentPath === '/screener') {
      clearPendingScreenerAuth();
      return;
    }

    let cancelled = false;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data.session) {
        markScreenerAuthFailed();
      } else {
        clearPendingScreenerAuth();
      }
      navigate('/screener');
    });

    return () => { cancelled = true; };
  }, [currentPath, navigate]);

  // Scroll to top on route change if not a hash anchor
  useEffect(() => {
    if (!window.location.hash) {
      window.scrollTo(0, 0);
    }
  }, [currentPath]);

  // Route Resolver
  const renderCurrentPage = () => {
    // MP Crypto Index: also accept the original spelling "/data/MP-Crypto Index" (any case, %20 or -).
    const normalised = decodeURIComponent(currentPath).toLowerCase().replace(/[\s_]+/g, '-').replace(/\/+$/, '');
    if (normalised === '/data/mp-crypto-index') {
      return <MPCryptoIndexPage />;
    }
    switch (currentPath) {
      case '/':
      case '/kelas':
        return <HomePage />;
      case '/kelas/cab':
        return <ClassDetailPage slug="cab" />;
      case '/kelas/kita':
        return <ClassDetailPage slug="kita" />;
      case '/kelas/combo':
        return <ClassDetailPage slug="combo" />;
      case '/beli-jual-kripto':
      case '/platform-kripto':
        return <ExchangePage />;
      // Disembunyikan sementara per permintaan pengguna
      case '/kad-kripto':
      case '/wallet-kripto':
      case '/crypto-wallet':
        return <HomePage />;
      case '/hubungi':
        return <ContactPage />;
      case '/portal':
      case '/portal/admin':
        return <PortalPage />;
      case '/polisi-privasi':
      case '/privacy-policy':
        return <PolicyPage type="privasi" />;
      case '/polisi-refund':
      case '/refund-policy':
        return <PolicyPage type="refund" />;
      case '/terma-syarat':
      case '/terms-and-conditions':
      case '/terms':
        return <PolicyPage type="terma" />;
      default:
        return <HomePage />;
    }
  };

  return (
    isScreener ? <ScreenerPage /> :
    <div className="min-h-screen flex flex-col bg-[#060B1E] text-white selection:bg-[#5CF2C0] selection:text-[#060B1E]">
      {/* 1. Announcement Bar (Top) */}
      <AnnouncementBar />

      {/* 2. Sticky Header Navbar */}
      <Navbar />

      {/* 3. Main Page Content */}
      <main className="flex-1">
        {renderCurrentPage()}
      </main>

      {/* 4. Footer */}
      <Footer />

      {/* 6. Floating WhatsApp Button (Bottom Right) */}
      <FloatingWhatsApp />
    </div>
  );
};

export default function App() {
  return (
    <RouterProvider>
      <AppContent />
    </RouterProvider>
  );
}
