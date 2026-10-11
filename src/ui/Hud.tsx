import { useEffect } from 'react';
import { useGame } from '../game/state/gameStore';
import { TimeControls, TopBar } from './hud/TopBar';
import { DemandModal } from './modals/DemandModal';
import { InteriorView } from './modals/InteriorView';
import { NavRail, PANEL_KEYS } from './hud/NavRail';
import { HoverTooltip, Objectives, OverlayBar, PlacementBar, Toasts } from './hud/Bottom';
import { DistrictLabels } from './hud/DistrictLabels';
import { Inspector } from './Inspector';
import { AuditPanel, EventsPanel, MobilityPanel, PeoplePanel, ProjectsPanel, ServicesPanel, UtilitiesPanel } from './panels/DataPanels';
import { BudgetPanel, BuildPanel, OverviewPanel, PoliciesPanel } from './panels/CorePanels';
import { EventModal } from './modals/EventModal';
import { SummaryModal } from './modals/SummaryModal';
import { MenuModal } from './modals/MenuModal';
import { Tutorial } from './Tutorial';

function Panels() {
  const panel = useGame((s) => s.panel);
  const close = () => useGame.getState().setPanel(panel);
  switch (panel) {
    case 'overview': return <OverviewPanel onClose={close} />;
    case 'build': return <BuildPanel onClose={close} />;
    case 'policies': return <PoliciesPanel onClose={close} />;
    case 'budget': return <BudgetPanel onClose={close} />;
    case 'people': return <PeoplePanel onClose={close} />;
    case 'services': return <ServicesPanel onClose={close} />;
    case 'mobility': return <MobilityPanel onClose={close} />;
    case 'utilities': return <UtilitiesPanel onClose={close} />;
    case 'projects': return <ProjectsPanel onClose={close} />;
    case 'events': return <EventsPanel onClose={close} />;
    case 'audit': return <AuditPanel onClose={close} />;
    default: return null;
  }
}

export function Hud() {
  const hasGame = useGame((s) => !!s.game);
  const panel = useGame((s) => s.panel);
  const tutorial = useGame((s) => s.tutorialStep);
  const inspecting = useGame((s) => !!s.selection);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      const st = useGame.getState();
      if (!st.game || e.metaKey || e.ctrlKey) return;
      if (e.key === ' ') {
        e.preventDefault();
        st.togglePause();
      } else if (e.key === '1') st.setSpeed(1);
      else if (e.key === '2') st.setSpeed(2);
      else if (e.key === '3') st.setSpeed(4);
      else if (e.key === 'Escape' && !st.placement && !st.selection && !st.panel) st.setMenuOpen(!st.menuOpen);
      else {
        const p = PANEL_KEYS[e.key.toLowerCase()];
        if (p) st.setPanel(p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (!hasGame) return null;
  return (
    <div className={`hud ${inspecting ? 'with-inspector' : ''} ${panel ? 'panel-open' : ''}`}>
      <DistrictLabels />
      <TopBar />
      <NavRail />
      {!panel && tutorial === 0 && <Objectives />}
      <Panels />
      <Inspector />
      <OverlayBar />
      <PlacementBar />
      <Toasts />
      <HoverTooltip />
      <Tutorial />
      <TimeControls />
      <EventModal />
      <DemandModal />
      <InteriorView />
      <SummaryModal />
      <MenuModal />
    </div>
  );
}
