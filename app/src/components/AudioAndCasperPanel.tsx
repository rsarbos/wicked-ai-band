import { useRef, useState } from 'react'
import { useSyncExternalStore } from 'react'
import { subscribeSamples, sampleStatus, selectTone, guitarTone, type GuitarTone } from '../audio/recordings'
import type { StemMixer, StemName } from '../types/music'

export interface TunerSnapshot {
  active: boolean
  noteLabel: string
  nearestString: string | null
  hz: number
  cents: number
  db: number
}

interface AudioAndCasperPanelProps {
  devices: MediaDeviceInfo[]
  selectedDeviceId: string
  onSelectDevice: (id: string) => void
  audioStatus: { label: string; color: string }
  onConnectAudio: () => void
  onCalibrateFloor: () => void
  isCalibrating: boolean
  tuner: TunerSnapshot
  inputGain: number
  onGainChange: (val: number) => void
  noiseGatePct: number
  onGateChange: (val: number) => void
  clarityThreshold: number
  onClarityChange: (val: number) => void
  latencyOffsetMs: number
  onLatencyChange: (val: number) => void
  stems: StemMixer
  onStemVolChange: (stem: StemName, vol: number) => void
  onStemMuteToggle: (stem: StemName) => void
  onStemSoloToggle: (stem: StemName) => void
  loadedSong: { label: string; method: string } | null
  isSeparating: boolean
  onLoadAudioFile: (file: File) => void
  onLoadAudioUrl: (url: string) => void
  onClearLoadedSong: () => void
  onInspectTuner?: () => void
  viewMode?: 'all' | 'audio' | 'stems'
}

const STEM_ITEMS: Array<{ key: StemName; label: string }> = [
  { key: 'drums', label: 'Drums' },
  { key: 'bass', label: 'Bass' },
  { key: 'chords', label: 'Harmony / Chords' },
  { key: 'lead', label: 'Guide / Vocals' },
]

export function AudioAndCasperPanel({
  devices,
  selectedDeviceId,
  onSelectDevice,
  audioStatus,
  onConnectAudio,
  onCalibrateFloor,
  isCalibrating,
  tuner,
  inputGain,
  onGainChange,
  noiseGatePct,
  onGateChange,
  clarityThreshold,
  onClarityChange,
  latencyOffsetMs,
  onLatencyChange,
  stems,
  onStemVolChange,
  onStemMuteToggle,
  onStemSoloToggle,
  loadedSong,
  isSeparating,
  onLoadAudioFile,
  onLoadAudioUrl,
  onClearLoadedSong,
  onInspectTuner,
  viewMode = 'all',
}: AudioAndCasperPanelProps) {
  const [songUrl, setSongUrl] = useState('')
  const [isDragOver, setIsDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const clampedCents = Math.max(-50, Math.min(50, tuner.cents))
  const needleLeft = tuner.active ? `calc(${50 + clampedCents}% - 5px)` : 'calc(50% - 5px)'
  const needleColor = !tuner.active
    ? '#64748b'
    : Math.abs(tuner.cents) <= 6
      ? '#10b981'
      : '#facc15'

  const detailsText = tuner.active
    ? `${tuner.hz.toFixed(1)} Hz · ${tuner.cents >= 0 ? '+' : ''}${tuner.cents}c · ${tuner.db.toFixed(0)} dB`
    : `IDLE · ${tuner.db.toFixed(0)} dB · Gate ${noiseGatePct}%`

  const allOthersMuted = (target: StemName) =>
    !stems[target].muted &&
    STEM_ITEMS.every((s) => s.key === target || stems[s.key].muted)

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) onLoadAudioFile(file)
  }

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = songUrl.trim()
    if (!trimmed) return
    onLoadAudioUrl(trimmed)
    setSongUrl('')
  }

  const showAudio = viewMode === 'all' || viewMode === 'audio'
  const tone = useSyncExternalStore(subscribeSamples, guitarTone)
  const band = useSyncExternalStore(subscribeSamples, sampleStatus)
  const showStems = viewMode === 'all' || viewMode === 'stems'

  return (
    <section className="panel">
      {showAudio && (
        <div className="sub-section" data-tour="audio-tuner" onFocus={onInspectTuner} onClick={onInspectTuner}>
        <div className="panel-header" style={{ marginBottom: '4px' }}>
          <div className="panel-title">Audio Input &amp; Chromatic Tuner (Mooer SD10i / Mic)</div>
          <span className="panel-meta" style={{ color: audioStatus.color }}>
            {audioStatus.label}
          </span>
        </div>

        <div className="control-row">
          <select
            value={selectedDeviceId}
            onChange={(e) => onSelectDevice(e.target.value)}
            aria-label="Audio input device"
          >
            {devices.length === 0 ? (
              <option value="">Default / Scan Audio Devices...</option>
            ) : (
              devices.map((dev, idx) => (
                <option key={dev.deviceId || idx} value={dev.deviceId}>
                  {dev.label || `Audio Input ${idx + 1}`}
                </option>
              ))
            )}
          </select>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              className="btn"
              onClick={onConnectAudio}
              style={{ padding: '5px 12px', fontSize: '0.78rem' }}
            >
              Connect Input
            </button>
            <button
              type="button"
              className="btn"
              onClick={onCalibrateFloor}
              style={{ padding: '5px 12px', fontSize: '0.78rem' }}
            >
              {isCalibrating ? 'Sampling...' : 'Calibrate Silence'}
            </button>
          </div>
        </div>

        <div className="tuner-strip">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '88px' }}>
            <div className={`tuner-note ${tuner.active ? 'active' : ''}`}>{tuner.noteLabel}</div>
            <span
              className="brand-badge"
              style={{
                opacity: tuner.active && tuner.nearestString ? 1 : 0.45,
                minWidth: '34px',
                textAlign: 'center',
              }}
              title="Nearest standard guitar string"
            >
              {tuner.active && tuner.nearestString ? tuner.nearestString : '--'}
            </span>
          </div>
          <div className="tuner-gauge">
            <div className="tuner-center-mark" />
            <div
              className="tuner-needle"
              style={{ left: needleLeft, background: needleColor }}
            />
          </div>
          <div className="panel-meta">{detailsText}</div>
        </div>

        <div className="control-row">
          <label>
            Gain: <strong>{inputGain.toFixed(1)}x</strong>{' '}
            <input
              type="range"
              min={1}
              max={5}
              step={0.5}
              value={inputGain}
              onChange={(e) => onGainChange(Number(e.target.value))}
              style={{ width: '75px', verticalAlign: 'middle' }}
            />
          </label>
          <label>
            Gate: <strong>{noiseGatePct}%</strong>{' '}
            <input
              type="range"
              min={2}
              max={40}
              step={1}
              value={noiseGatePct}
              onChange={(e) => onGateChange(Number(e.target.value))}
              style={{ width: '75px', verticalAlign: 'middle' }}
            />
          </label>
          <label>
            Clarity: <strong>{clarityThreshold.toFixed(2)}</strong>{' '}
            <input
              type="range"
              min={0.45}
              max={0.9}
              step={0.03}
              value={clarityThreshold}
              onChange={(e) => onClarityChange(Number(e.target.value))}
              style={{ width: '75px', verticalAlign: 'middle' }}
            />
          </label>
          <label title="Compensate USB / OS audio buffer latency">
            Latency: <strong>{latencyOffsetMs}ms</strong>{' '}
            <input
              type="range"
              min={0}
              max={80}
              step={5}
              value={latencyOffsetMs}
              onChange={(e) => onLatencyChange(Number(e.target.value))}
              style={{ width: '75px', verticalAlign: 'middle' }}
            />
          </label>
        </div>
        </div>
      )}

      {showStems && (
        <div className="sub-section" data-tour="stem-isolator">
        {!loadedSong && <label className="panel-title">Rhythm guitar
          <select value={tone} onChange={e => selectTone(e.target.value as GuitarTone)}>
            <option value="auto">Auto · follow groove</option>
            <option value="clean">Clean electric</option>
            <option value="drive">Overdriven electric</option>
            <option value="nylon">Acoustic · nylon</option>
          </select>
        </label>}
        <div className="panel-header" style={{ marginBottom: '4px' }}>
          <div className="panel-title">Casper Real-Time Stem Isolator</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span className="panel-meta">
              {isSeparating
                ? 'Separating stems & charting...'
                : loadedSong
                  ? `${loadedSong.label} (${loadedSong.method})`
                  : <a href="/band/CREDITS.txt" target="_blank" rel="noreferrer">{band}</a>}
            </span>
            {loadedSong && (
              <button type="button" className="chip" onClick={onClearLoadedSong}>
                Back to Synth
              </button>
            )}
          </div>
        </div>

        <div className="stem-grid">
          {STEM_ITEMS.map(({ key, label }) => {
            const ch = stems[key]
            const isSolo = allOthersMuted(key)
            return (
              <div key={key} className="stem-item">
                <div className="stem-top">
                  <span>{label}</span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      type="button"
                      className={`stem-mute ${isSolo ? 'solo' : ''}`}
                      style={
                        isSolo
                          ? {
                              background: 'rgba(34, 211, 238, 0.18)',
                              borderColor: '#22d3ee',
                              color: '#67e8f9',
                            }
                          : undefined
                      }
                      onClick={() => onStemSoloToggle(key)}
                    >
                      Solo
                    </button>
                    <button
                      type="button"
                      className={`stem-mute ${ch.muted ? 'muted' : ''}`}
                      onClick={() => onStemMuteToggle(key)}
                    >
                      {ch.muted ? 'Muted' : 'Mute'}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(ch.vol * 100)}
                  onChange={(e) => onStemVolChange(key, Number(e.target.value) / 100)}
                />
              </div>
            )
          })}
        </div>

        {/* Phase 4: Song Dropzone & URL Import for Full-Track 4-Stem Separation + Auto-Transcription */}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragOver(true)
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          style={{
            marginTop: '10px',
            border: `1.5px dashed ${isDragOver ? '#22d3ee' : 'rgba(148, 163, 184, 0.28)'}`,
            background: isDragOver ? 'rgba(34, 211, 238, 0.1)' : '#0b0e17',
            borderRadius: '10px',
            padding: '10px 12px',
            fontSize: '0.76rem',
            color: '#a6adbf',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span>Drop any full MP3 / WAV — splits 4 stems &amp; charts every bar</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) onLoadAudioFile(f)
                e.target.value = ''
              }}
            />
            <button
              type="button"
              className="chip"
              onClick={() => fileInputRef.current?.click()}
              disabled={isSeparating}
            >
              {isSeparating ? 'Processing...' : 'Browse Audio'}
            </button>
          </div>
          <form onSubmit={handleUrlSubmit} style={{ display: 'flex', gap: '6px' }}>
            <input
              type="url"
              value={songUrl}
              onChange={(e) => setSongUrl(e.target.value)}
              placeholder="Or paste audio URL (.mp3 / .wav)..."
              style={{
                flex: 1,
                background: '#141724',
                color: '#f4f4f8',
                border: '1px solid rgba(148, 163, 184, 0.24)',
                borderRadius: '999px',
                padding: '5px 12px',
                fontSize: '0.75rem',
                outline: 'none',
              }}
            />
            <button type="submit" className="chip" disabled={isSeparating}>
              Load URL
            </button>
          </form>
        </div>
        </div>
      )}
    </section>
  )
}
