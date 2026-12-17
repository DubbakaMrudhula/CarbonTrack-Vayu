import React, { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Topbar from '../components/layout/Topbar';
import Sidebar from '../components/layout/Sidebar';
import Footer from '../components/layout/Footer';
import OfflineBanner from '../components/common/OfflineBanner';
import UpdateBanner from '../components/common/UpdateBanner';
import WelcomeCardModal from '../components/common/WelcomeCardModal';
import VayuChatbot from '../components/common/VayuChatbot';
import Alert from '../components/common/Alert';
import { startOfflineSyncService } from '../offline/syncService';

export default function MainLayout() {
  const { t } = useTranslation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [syncAlerts, setSyncAlerts] = useState([]);

  useEffect(() => {
    const stopSync = startOfflineSyncService();
    const handleSyncCompleted = (e) => {
      const dropped = e?.detail?.dropped || [];
      if (dropped.length > 0) {
        setSyncAlerts(
          dropped.map((d) =>
            t('errors.syncDropped', { name: d.displayName, message: d.message })
          )
        );
      }
    };
    window.addEventListener('vayu:sync-completed', handleSyncCompleted);
    return () => {
      stopSync();
      window.removeEventListener('vayu:sync-completed', handleSyncCompleted);
    };
  }, [t]);

  return (
    <div className="app-shell">
      <UpdateBanner />
      <OfflineBanner />
      <Topbar
        sidebarOpen={sidebarOpen}
        onMenuToggle={() => setSidebarOpen((prev) => !prev)}
      />
      {syncAlerts.length > 0 && (
        <div style={{ padding: '8px 20px' }}>
          {syncAlerts.map((msg, i) => (
            <Alert key={i} variant="danger">{msg}</Alert>
          ))}
        </div>
      )}
      <div className="app-body">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="main-content" id="main-content">
          <Outlet />
        </main>
      </div>
      <Footer />
      <WelcomeCardModal />
      <VayuChatbot />
    </div>
  );
}
