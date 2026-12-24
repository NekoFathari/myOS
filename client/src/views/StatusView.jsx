import React from 'react';
import { RefreshCw, RotateCw } from 'lucide-react';
import { StatusBars90, UptimeLegend } from '../components/StatusBars90.jsx';

export function StatusView({ status, sysmon, onDiscoverNow, onServiceAction }) {
  const summary = status?.summary || { state: 'operational', label: 'Memuat...', total: 0, active: 0 };
  const services = status?.services || [];
  const incidents = status?.incidents || [];
  const isDegraded = summary.state !== 'operational';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div
        className="glass-card"
        style={{
          padding: '16px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
          borderColor: isDegraded ? 'rgba(245, 158, 11, 0.45)' : 'rgba(16, 185, 129, 0.45)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span className={`status-dot ${isDegraded ? 'degraded' : 'up'}`} style={{ width: 12, height: 12 }} />
          <div>
            <div style={{ fontSize: 19, fontWeight: 800 }}>{summary.label}</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Bar layanan yang servernya mati dibiarkan bolong sampai server kembali menyala. Auto-discover memantau Docker, systemd, dan port aktif.
            </div>
          </div>
        </div>

        <button type="button" className="btn-primary tv-focusable" onClick={onDiscoverNow}>
          <RefreshCw size={15} /> Scan Service Sekarang
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.55fr) minmax(300px, 0.9fr)', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="glass-card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 18 }}>Uptime · 90 Hari Terakhir</h3>
              <UptimeLegend />
            </div>

            {services.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-subtle)', borderRadius: 12 }}>
                Belum ada service terdaftar. Klik &quot;Scan Service Sekarang&quot; untuk memindai Docker/systemd.
              </div>
            ) : (
              services.map((svc) => (
                <div key={svc.id} style={{ padding: '10px 0', borderBottom: '1px solid rgba(148,163,184,0.09)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className={`status-dot ${svc.status === 'up' ? 'up' : svc.status === 'degraded' ? 'degraded' : 'down'}`} />
                      <strong style={{ fontSize: 14 }}>{svc.name}</strong>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                        {svc.source}{svc.port ? ` :${svc.port}` : ''}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {(svc.source === 'docker' || svc.source === 'systemd') && (
                        <button
                          type="button"
                          className="btn-ghost tv-focusable"
                          style={{ padding: '4px 10px', fontSize: 11 }}
                          onClick={() => onServiceAction(svc.id, 'restart')}
                          title={`Restart ${svc.name} (butuh PIN)`}
                        >
                          <RotateCw size={12} /> Restart
                        </button>
                      )}
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 13,
                          fontWeight: 700,
                          color: svc.status === 'up' ? '#10B981' : svc.status === 'degraded' ? '#F59E0B' : '#F43F5E',
                        }}
                      >
                        {svc.uptimePct.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                  <StatusBars90 bars={svc.bars} />
                </div>
              ))
            )}
          </section>

          <section className="glass-card" style={{ padding: 20 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>Insiden &amp; Pemulihan Terbaru</h3>
            {incidents.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Belum ada insiden tercatat.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {incidents.slice(0, 8).map((inc) => (
                  <div
                    key={inc.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 12px',
                      borderRadius: 10,
                      background: 'rgba(15, 23, 42, 0.72)',
                      fontSize: 13,
                    }}
                  >
                    <div>
                      <span style={{ fontWeight: 700 }}>{inc.service_name}:</span>{' '}
                      <span style={{ color: 'var(--text-secondary)' }}>{inc.message}</span>
                    </div>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: inc.resolved_at ? '#10B981' : '#F43F5E', whiteSpace: 'nowrap' }}>
                      {inc.resolved_at ? 'Pulih' : 'Aktif'} · {new Date(inc.started_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div className="section-kicker">MONITORING HARDWARE · {sysmon?.hostname || '192.168.1.10'}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              {sysmon?.cpu?.model || 'Prosesor'} ({sysmon?.cpu?.cores || 4} Core) · Load {sysmon?.loadAvg?.join(' / ') || '0.0'}
            </div>
          </div>

          {[
            { label: 'Penggunaan CPU', val: `${sysmon?.cpu?.percent ?? 0}%`, pct: sysmon?.cpu?.percent ?? 0, color: '#38BDF8', sub: sysmon?.cpu?.tempC ? `Suhu ${sysmon.cpu.tempC}°C` : 'Normal' },
            { label: 'Memori (RAM)', val: `${sysmon?.ram?.usedGb ?? 0} / ${sysmon?.ram?.totalGb ?? 0} GiB`, pct: sysmon?.ram?.percent ?? 0, color: '#818CF8', sub: `${sysmon?.ram?.freeGb ?? 0} GiB Bebas` },
            { label: 'Penyimpanan Disk', val: `${sysmon?.disk?.freeGb ?? 0} GB Bebas`, pct: sysmon?.disk?.usedPercent ?? 0, color: '#10B981', sub: `Terpakai ${sysmon?.disk?.usedGb ?? 0} GB (${sysmon?.disk?.mount || '/'})` },
          ].map((m) => (
            <div key={m.label} style={{ padding: 14, borderRadius: 14, background: 'rgba(15, 23, 42, 0.72)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8 }}>
                <span style={{ fontWeight: 600 }}>{m.label}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: m.color }}>{m.val}</span>
              </div>
              <div style={{ height: 8, borderRadius: 999, background: 'rgba(148,163,184,0.16)', overflow: 'hidden' }}>
                <div style={{ width: `${Math.min(100, m.pct)}%`, height: '100%', background: m.color, borderRadius: 999 }} />
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>{m.sub}</div>
            </div>
          ))}

          <div style={{ padding: 14, borderRadius: 14, background: 'rgba(15, 23, 42, 0.72)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>LALU LINTAS JARINGAN</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: 18, fontWeight: 700 }}>
              <span style={{ color: '#38BDF8' }}>↓ {sysmon?.network?.rxMbps ?? 0} Mbps</span>
              <span style={{ color: '#818CF8' }}>↑ {sysmon?.network?.txMbps ?? 0} Mbps</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
