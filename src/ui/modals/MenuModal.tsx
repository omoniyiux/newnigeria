import { useRef, useState } from 'react';
import { useGame } from '../../game/state/gameStore';
import { SAVE_SLOTS, slotInfo } from '../../game/state/saveLoad';
import { formatDate } from '../../game/config/scenario';
import { Icon } from '../icons';

export function MenuModal() {
  const open = useGame((s) => s.menuOpen);
  const setOpen = useGame((s) => s.setMenuOpen);
  const save = useGame((s) => s.save);
  const load = useGame((s) => s.load);
  const exportSave = useGame((s) => s.exportSave);
  const importSave = useGame((s) => s.importSave);
  const settings = useGame((s) => s.settings);
  const setSettings = useGame((s) => s.setSettings);
  const quit = useGame((s) => s.quitToTitle);
  const setShowSummary = useGame((s) => s.setShowSummary);
  const file = useRef<HTMLInputElement>(null);
  const [, refresh] = useState(0);
  if (!open) return null;
  const doExport = () => {
    const text = exportSave();
    if (!text) return;
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `naija-reimagined-week-${useGame.getState().game?.tick ?? 0}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="scrim" onClick={() => setOpen(false)} data-testid="menu-modal">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head" style={{ display: 'flex', justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}>Game menu</h2>
          <button className="xbtn" onClick={() => setOpen(false)} aria-label="Close menu"><Icon name="close" size={16} /></button>
        </div>
        <div className="modal-body">
          <div className="section">
            <h3>Save and load</h3>
            {SAVE_SLOTS.map((slot) => {
              const info = slotInfo(slot);
              return (
                <div className="row" key={slot}>
                  <span>
                    <b>{slot === 'auto' ? 'Autosave' : `Slot ${slot.slice(-1)}`}</b>
                    <span className="hint"> · {info ? `${formatDate(info.tick)} · saved ${new Date(info.savedAt).toLocaleString()}` : 'empty'}</span>
                  </span>
                  <span style={{ display: 'flex', gap: 6 }}>
                    {slot !== 'auto' && <button className="btn small" onClick={() => { save(slot); refresh((n) => n + 1); }} data-testid={`save-${slot}`}><Icon name="save" size={14} /> Save</button>}
                    <button className="btn small" disabled={!info} onClick={() => { load(slot); setOpen(false); }} data-testid={`load-${slot}`}>Load</button>
                  </span>
                </div>
              );
            })}
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button className="btn small" onClick={doExport}><Icon name="download" size={14} /> Export save file</button>
              <button className="btn small" onClick={() => file.current?.click()}><Icon name="upload" size={14} /> Import save file</button>
              <input
                ref={file}
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (importSave(await f.text())) setOpen(false);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
          <div className="section">
            <h3>Graphics</h3>
            <div className="row">
              <span className="k">Quality</span>
              <span style={{ display: 'flex', gap: 4 }}>
                {(['low', 'medium', 'high'] as const).map((q) => (
                  <button key={q} className={`tab ${settings.quality === q ? 'active' : ''}`} onClick={() => setSettings({ quality: q })}>{q}</button>
                ))}
              </span>
            </div>
            <label className="row"><span className="k">Post-processing (ambient occlusion, grade)</span><input type="checkbox" checked={settings.postFx} onChange={(e) => setSettings({ postFx: e.target.checked })} /></label>
            <label className="row"><span className="k">District labels</span><input type="checkbox" checked={settings.labels} onChange={(e) => setSettings({ labels: e.target.checked })} /></label>
            <label className="row"><span className="k">Scroll at screen edges</span><input type="checkbox" checked={settings.edgePan} onChange={(e) => setSettings({ edgePan: e.target.checked })} /></label>
          </div>
          <div className="section">
            <h3>Controls</h3>
            <div className="hint" style={{ lineHeight: 1.9 }}>
              <span className="kbd">W A S D</span> or arrows pan · drag with left mouse to pan · right-drag to rotate and tilt · wheel to zoom ·{' '}
              <span className="kbd">Q</span>/<span className="kbd">E</span> rotate · <span className="kbd">Space</span> pause · <span className="kbd">1</span>
              <span className="kbd">2</span><span className="kbd">3</span> speed · <span className="kbd">Esc</span> cancel or close · letters in the left rail open panels
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={() => { setShowSummary(true); setOpen(false); }}>View scorecard</button>
            <button className="btn danger" onClick={quit}>Quit to title</button>
          </div>
        </div>
      </div>
    </div>
  );
}
