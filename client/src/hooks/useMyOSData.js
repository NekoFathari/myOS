import { useCallback, useEffect, useRef, useState } from 'react';

export function useMyOSData() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const wsRef = useRef(null);

  const refreshOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/overview');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setData(json);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshOverview();
    const pollId = setInterval(refreshOverview, 60_000);

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    let reconnectTimer = null;

    const connectWs = () => {
      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            setData((prev) => {
              if (!prev) return prev;
              if (msg.type === 'sysmon') {
                return { ...prev, sysmon: msg.data };
              }
              if (msg.type === 'status_update') {
                return { ...prev, status: msg.data };
              }
              if (msg.type === 'notification') {
                return {
                  ...prev,
                  notifications: {
                    unreadCount: (prev.notifications?.unreadCount || 0) + 1,
                    items: [msg.data, ...(prev.notifications?.items || [])].slice(0, 50),
                  },
                };
              }
              if (msg.type === 'dvr_event') {
                return {
                  ...prev,
                  dvr: {
                    ...prev.dvr,
                    events: [msg.data, ...(prev.dvr?.events || [])].slice(0, 100),
                  },
                };
              }
              return prev;
            });
          } catch {
            // Ignore malformed message
          }
        };

        ws.onclose = () => {
          reconnectTimer = setTimeout(connectWs, 4000);
        };
      } catch {
        reconnectTimer = setTimeout(connectWs, 5000);
      }
    };

    connectWs();
    return () => {
      clearInterval(pollId);
      clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [refreshOverview]);

  return { data, loading, error, refreshOverview };
}
