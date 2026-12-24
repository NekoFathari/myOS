import React, { useState } from 'react';

export function DvrView({ dvr, onAssignPerson, onSimulateEvent }) {
  const [layoutMode, setLayoutMode] = useState('grid');
  const [showBoxes, setShowBoxes] = useState(true);
  const [personFilter, setPersonFilter] = useState('all');
  const [focusedCamId, setFocusedCamId] = useState('1');
  const [editingEvent, setEditingEvent] = useState(null);
  const [customName, setCustomName] = useState('');

  const channels = dvr?.channels || [];
  const persons = dvr?.persons || [];
  const allEvents = dvr?.events || [];
  const filteredEvents = personFilter === 'all'
    ? allEvents
    : allEvents.filter((e) => e.personId === personFilter);

  const visibleChannels = layoutMode === 'focus'
    ? [channels.find((c) => c.id === focusedCamId) || channels[0], ...channels.filter((c) => c.id !== focusedCamId)].filter(Boolean)
    : channels;

  const submitRename = async (personId, label) => {
    if (!editingEvent) return;
    await onAssignPerson(editingEvent.id, { personId, customLabel: label });
    setEditingEvent(null);
    setCustomName('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="glass-card" style={{ padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <strong style={{ fontSize: 18 }}>DVR Keamanan · {channels.length} Kamera</strong>
          <span className="cam-pill" style={{ color: '#10B981', borderColor: 'rgba(16,185,129,0.4)', fontSize: 12 }}>
            ● Retensi Event Orang: {dvr?.retentionDays || 7} Hari di Server
          </span>
          <span className="cam-pill" style={{ fontSize: 12, color: dvr?.health?.online ? '#38BDF8' : '#F59E0B' }}>
            ISAPI {dvr?.health?.host || '192.168.1.55'}: {dvr?.health?.online ? 'Terhubung' : 'Standby'}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`filter-chip tv-focusable ${layoutMode === 'grid' ? 'active' : ''}`}
            onClick={() => setLayoutMode('grid')}
          >
            Grid Kamera
          </button>
          <button
            type="button"
            className={`filter-chip tv-focusable ${layoutMode === 'focus' ? 'active' : ''}`}
            onClick={() => setLayoutMode('focus')}
          >
            1+Fokus
          </button>
          <button
            type="button"
            className={`filter-chip tv-focusable ${showBoxes ? 'active' : ''}`}
            onClick={() => setShowBoxes((v) => !v)}
          >
            Box Gerak: {showBoxes ? 'ON' : 'OFF'}
          </button>
          {onSimulateEvent && (
            <button
              type="button"
              className="btn-ghost tv-focusable"
              onClick={() => onSimulateEvent(focusedCamId)}
              title="Uji pencatatan event ISAPI ke penyimpanan 7 hari"
            >
              + Uji Event Deteksi
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.85fr) minmax(300px, 0.85fr)', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: layoutMode === 'focus' ? '1fr' : 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: 12,
            }}
          >
            {visibleChannels.map((cam, idx) => {
              const ev = cam.activeDetection || filteredEvents.find((e) => e.channelId === cam.id);
              const isFocusMain = layoutMode === 'focus' && idx === 0;
              return (
                <div
                  key={cam.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setFocusedCamId(cam.id)}
                  onKeyDown={(e) => e.key === 'Enter' && setFocusedCamId(cam.id)}
                  className="cam-stage tv-focusable"
                  style={{
                    minHeight: isFocusMain ? 340 : 185,
                    borderColor: ev ? 'rgba(245, 158, 11, 0.65)' : 'var(--border-subtle)',
                  }}
                >
                  {dvr?.health?.online ? (
                    <img src={cam.snapshotUrl} alt={cam.name} />
                  ) : (
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 14 }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{cam.name}</div>
                      <div style={{ fontSize: 11, marginTop: 4 }}>RTSP :554 · mediamtx/{cam.streamSlug}</div>
                    </div>
                  )}

                  <div className="cam-overlay-top">
                    <span className="cam-pill">
                      <span style={{ color: cam.online ? '#10B981' : '#F43F5E' }}>●</span> {cam.name}
                    </span>
                    <span className="cam-pill" style={{ color: ev ? '#FBBF24' : '#94A3B8' }}>
                      {ev ? 'GERAK' : 'REC'}
                    </span>
                  </div>

                  {showBoxes && ev?.bbox && (
                    <div
                      className="person-bbox"
                      style={{
                        left: `${ev.bbox.x}%`,
                        top: `${ev.bbox.y}%`,
                        width: `${ev.bbox.w}%`,
                        height: `${ev.bbox.h}%`,
                      }}
                    >
                      <div className="person-bbox-tag">
                        {ev.personLabel} · {ev.confidence}%
                      </div>
                    </div>
                  )}

                  <div
                    style={{
                      position: 'absolute',
                      bottom: 8,
                      left: 10,
                      right: 10,
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-secondary)',
                      pointerEvents: 'none',
                    }}
                  >
                    <span>1080p · ISAPI</span>
                    <span>
                      {ev ? `Event ${new Date(ev.detectedAt).toLocaleTimeString('id-ID')}` : 'Aktif'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="glass-card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>Linimasa Timestamp Gerakan Orang · Retensi 7 Hari</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Event deteksi orang disimpan otomatis 1 minggu, lalu dibersihkan dari server.
                </div>
              </div>
              <span className="cam-pill" style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                Total tersimpan: {allEvents.length} event
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8 }}>
              {(dvr?.dailyCounts || []).map((day) => (
                <div
                  key={day.dayKey}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: '1px solid var(--border-subtle)',
                    background: 'rgba(15, 23, 42, 0.72)',
                  }}
                >
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{day.label}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>{day.count} Event</div>
                  <div style={{ fontSize: 11, color: 'var(--sky-fold)', marginTop: 2 }}>
                    Sisa {day.retentionRemainingDays} hr
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17 }}>Kategori Orang &amp; Log Event</h3>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Deteksi dikelompokkan per profil. Klik event untuk beri nama Orang A/B/C.
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className={`filter-chip tv-focusable ${personFilter === 'all' ? 'active' : ''}`}
              onClick={() => setPersonFilter('all')}
            >
              Semua ({allEvents.length})
            </button>
            {persons.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`filter-chip tv-focusable ${personFilter === p.id ? 'active' : ''}`}
                onClick={() => setPersonFilter(p.id)}
              >
                {p.label} ({p.count})
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 480, overflowY: 'auto' }}>
            {filteredEvents.length === 0 ? (
              <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-subtle)', borderRadius: 12, fontSize: 13 }}>
                Belum ada event gerakan orang tercatat pada filter ini.
              </div>
            ) : (
              filteredEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  className="tv-focusable"
                  onClick={() => setEditingEvent(ev)}
                  style={{
                    textAlign: 'left',
                    padding: 12,
                    borderRadius: 12,
                    border: '1px solid var(--border-subtle)',
                    background: 'rgba(15, 23, 42, 0.78)',
                    color: '#f8fafc',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 14 }}>
                    <span>{ev.personLabel}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#38BDF8' }}>{ev.confidence}%</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                    {ev.channelName}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginTop: 3 }}>
                    {new Date(ev.detectedAt).toLocaleString('id-ID')} WIB · Klik ubah label →
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>
      </div>

      {editingEvent && (
        <div className="modal-backdrop" onClick={() => setEditingEvent(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Kategorikan Deteksi Orang</h3>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {editingEvent.channelName} · {new Date(editingEvent.detectedAt).toLocaleString('id-ID')}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {persons.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="btn-ghost"
                  onClick={() => submitRename(p.id, null)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                placeholder="Atau buat nama baru (mis. Kurir)"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                style={{ flex: 1, padding: 10, borderRadius: 10, background: '#070b14', color: '#fff', border: '1px solid var(--border-strong)' }}
              />
              <button
                type="button"
                className="btn-primary"
                onClick={() => customName.trim() && submitRename(null, customName)}
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
