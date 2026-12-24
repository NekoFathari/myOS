import React, { useCallback, useState } from 'react';
import { useMyOSData } from './hooks/useMyOSData.js';
import { useTVNavigation } from './hooks/useTVNavigation.js';
import { Topbar } from './components/Topbar.jsx';
import { NotificationsDrawer } from './components/NotificationsDrawer.jsx';
import { AmbientMode } from './components/AmbientMode.jsx';
import { EmbeddedAppModal, PinPromptModal, SettingsModal } from './components/Modals.jsx';
import { HomeView } from './views/HomeView.jsx';
import { AppHubView } from './views/AppHubView.jsx';
import { DvrView } from './views/DvrView.jsx';
import { StatusView } from './views/StatusView.jsx';
import { WeatherView } from './views/WeatherView.jsx';

export function App() {
  const { data, loading, error, refreshOverview } = useMyOSData();
  const [activeTab, setActiveTab] = useState('home');
  const [notifOpen, setNotifOpen] = useState(false);
  const [ambientOpen, setAmbientOpen] = useState(false);
  const [embeddedApp, setEmbeddedApp] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [adminPin, setAdminPin] = useState('');
  const [pendingAction, setPendingAction] = useState(null);

  const handleBack = useCallback(() => {
    if (ambientOpen) return setAmbientOpen(false);
    if (embeddedApp) return setEmbeddedApp(null);
    if (settingsOpen) return setSettingsOpen(false);
    if (notifOpen) return setNotifOpen(false);
    if (activeTab !== 'home') return setActiveTab('home');
  }, [ambientOpen, embeddedApp, settingsOpen, notifOpen, activeTab]);

  useTVNavigation({
    idleSeconds: data?.settings?.ambientIdleSeconds ?? 180,
    onIdle: () => setAmbientOpen(true),
    onBack: handleBack,
    disabled: Boolean(pendingAction || settingsOpen),
  });

  const runWithPin = useCallback(
    async (fn) => {
      const needPin = data?.settings?.requirePinForControl ?? true;
      if (!needPin || adminPin) {
        const res = await fn(adminPin);
        if (res?.status === 403) {
          setAdminPin('');
          setPendingAction(() => fn);
        }
        return res;
      }
      setPendingAction(() => fn);
      return null;
    },
    [data?.settings?.requirePinForControl, adminPin]
  );

  const handlePinSubmit = async (enteredPin) => {
    const res = await fetch('/api/auth/verify-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: enteredPin }),
    });
    const json = await res.json();
    if (!json.valid) return false;
    setAdminPin(enteredPin);
    const queued = pendingAction;
    setPendingAction(null);
    if (queued) await queued(enteredPin);
    return true;
  };

  const handleOpenApp = (app) => {
    if (!app?.url) return;
    if (app.url === 'internal://dvr') return setActiveTab('dvr');
    if (app.url === 'internal://weather') return setActiveTab('weather');
    if (app.url === 'internal://status') return setActiveTab('status');
    if (app.url === 'internal://settings') return setSettingsOpen(true);

    const serverIp = data?.meta?.serverIp || '192.168.1.10';
    const isLocal = app.url.includes(serverIp) || app.url.includes('127.0.0.1') || app.url.includes('localhost');
    if (app.openMode === 'iframe' || (app.openMode === 'auto' && isLocal)) {
      setEmbeddedApp(app);
    } else {
      window.open(app.url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleMarkAllRead = async () => {
    await fetch('/api/notifications/read-all', { method: 'POST' });
    refreshOverview();
  };

  const handleDiscoverNow = async () => {
    await fetch('/api/status/discover', { method: 'POST' });
    refreshOverview();
  };

  const handleServiceAction = async (serviceId, action) => {
    await runWithPin(async (pin) => {
      const res = await fetch(`/api/services/${encodeURIComponent(serviceId)}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-myos-pin': pin },
        body: JSON.stringify({ action }),
      });
      if (res.ok) refreshOverview();
      return res;
    });
  };

  const handleAssignPerson = async (eventId, payload) => {
    await runWithPin(async (pin) => {
      const res = await fetch(`/api/dvr/events/${encodeURIComponent(eventId)}/person`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-myos-pin': pin },
        body: JSON.stringify(payload),
      });
      if (res.ok) refreshOverview();
      return res;
    });
  };

  const handleSimulateDvrEvent = async (channelId) => {
    await fetch('/api/dvr/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channelId,
        personId: 'person-a',
        confidence: 0.94,
        bbox: { x: 34, y: 22, w: 22, h: 52 },
      }),
    });
    refreshOverview();
  };

  const handleAddApp = async (payload) => {
    await runWithPin(async (pin) => {
      const res = await fetch('/api/apps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-myos-pin': pin },
        body: JSON.stringify(payload),
      });
      if (res.ok) refreshOverview();
      return res;
    });
  };

  const handleDeleteApp = async (appId) => {
    await runWithPin(async (pin) => {
      const res = await fetch(`/api/apps/${encodeURIComponent(appId)}`, {
        method: 'DELETE',
        headers: { 'x-myos-pin': pin },
      });
      if (res.ok) refreshOverview();
      return res;
    });
  };

  const handleSaveSettings = async (payload) => {
    await runWithPin(async (pin) => {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-myos-pin': pin },
        body: JSON.stringify(payload),
      });
      if (res.ok) refreshOverview();
      return res;
    });
  };

  if (loading && !data) {
    return (
      <div className="myos-shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <img src="/brand/myos-logo-hexafold.svg" alt="myOS" width="76" height="76" />
        <div style={{ fontSize: 20, fontWeight: 700, marginTop: 10 }}>Menyiapkan myOS...</div>
      </div>
    );
  }

  return (
    <div className="myos-shell">
      <Topbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        serverIp={data?.meta?.serverIp || '192.168.1.10'}
        statusSummary={data?.status?.summary}
        dvrCount={data?.dvr?.channels?.length || 6}
        unreadCount={data?.notifications?.unreadCount || 0}
        onOpenNotifications={() => setNotifOpen(true)}
        onEnterAmbient={() => setAmbientOpen(true)}
      />

      {error && (
        <div className="bmkg-alert-box" style={{ fontSize: 13 }}>
          Koneksi API myOS sempat terputus ({error}). Mencoba menghubungkan ulang...
        </div>
      )}

      <main style={{ flex: 1 }}>
        {activeTab === 'home' && (
          <HomeView
            data={data}
            onNavigate={setActiveTab}
            onOpenApp={handleOpenApp}
            onOpenNotifications={() => setNotifOpen(true)}
          />
        )}
        {activeTab === 'apps' && (
          <AppHubView
            apps={data?.apps || []}
            onOpenApp={handleOpenApp}
            onAddApp={handleAddApp}
            onDeleteApp={handleDeleteApp}
          />
        )}
        {activeTab === 'dvr' && (
          <DvrView
            dvr={data?.dvr}
            onAssignPerson={handleAssignPerson}
            onSimulateEvent={handleSimulateDvrEvent}
          />
        )}
        {activeTab === 'status' && (
          <StatusView
            status={data?.status}
            sysmon={data?.sysmon}
            onDiscoverNow={handleDiscoverNow}
            onServiceAction={handleServiceAction}
          />
        )}
        {activeTab === 'weather' && (
          <WeatherView
            weather={data?.weather}
            onRefreshWeather={async () => {
              await fetch('/api/weather?force=1');
              refreshOverview();
            }}
          />
        )}
      </main>

      <nav className="mobile-bottom-nav" aria-label="Navigasi Mobile">
        {[
          { id: 'home', label: 'Beranda' },
          { id: 'apps', label: 'App' },
          { id: 'dvr', label: 'DVR' },
          { id: 'status', label: 'Status' },
          { id: 'weather', label: 'Cuaca' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={activeTab === t.id ? 'active' : ''}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <NotificationsDrawer
        open={notifOpen}
        notifications={data?.notifications}
        onClose={() => setNotifOpen(false)}
        onMarkAllRead={handleMarkAllRead}
        onActionTab={(tab) => setActiveTab(tab)}
      />

      {ambientOpen && (
        <AmbientMode
          weather={data?.weather}
          sysmon={data?.sysmon}
          statusSummary={data?.status?.summary}
          dvrCount={data?.dvr?.channels?.length || 6}
          onExit={() => setAmbientOpen(false)}
        />
      )}

      <EmbeddedAppModal app={embeddedApp} onClose={() => setEmbeddedApp(null)} />
      <PinPromptModal
        open={Boolean(pendingAction)}
        onCancel={() => setPendingAction(null)}
        onSubmit={handlePinSubmit}
      />
      <SettingsModal
        open={settingsOpen}
        settings={data?.settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </div>
  );
}

export default App;
