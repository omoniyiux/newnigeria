import { BUILDINGS } from '../game/content/buildings';
import { DISTRICTS } from '../game/content/districts';
import { JURISDICTION_INFO, PROJECTS, PROJECT_BY_ID } from '../game/content/projects';
import type { Building, DistrictId, GameState } from '../game/domain/types';
import { useGame } from '../game/state/gameStore';
import { buildingProblems } from '../game/simulation/actions';
import { conditionFactor, staffingFactor } from '../game/simulation/metrics';
import { projectProgress } from '../game/simulation/projects';
import { focusOn } from '../rendering/cameraState';
import { buildingCenter } from '../rendering/BuildingLayer';
import { Bar, Meter, Problem, Row, Sparkline } from './components';
import { Icon } from './icons';
import { hours, levelColor, mins, naira, pct } from './format';
import { ProjectReview } from './ProjectReview';
import { roomKind } from './modals/InteriorView';
import { useState } from 'react';

function districtPrograms(d: DistrictId, ids: string[]) {
  return ids.map((id) => PROJECT_BY_ID[id]).filter((p) => !p.allowedDistricts || p.allowedDistricts.includes(d));
}

function BuildingDetails({ game, b }: { game: GameState; b: Building }) {
  const def = BUILDINGS[b.kind];
  const m = game.metrics.districts[b.district];
  const d = game.districts[b.district];
  const rows: [string, string][] = [];
  if (def.housing > 0) {
    rows.push(['Homes', `${Math.round(def.housing)} households`]);
    const g = def.groupMix.low >= 0.5 ? 'low' : def.groupMix.middle >= 0.5 ? 'middle' : 'high';
    rows.push(['Main income group', g === 'low' ? 'Low income' : g === 'middle' ? 'Middle income' : 'High income']);
    rows.push(['Typical rent', `${naira(m.rent[g])}/wk (${pct(m.rentBurden[g])} of income)`]);
    rows.push(['Left after essentials', `${naira(m.disposable[g], { sign: true })}/wk`]);
    rows.push(['Grid power', hours(m.powerReliability)]);
    rows.push(['Commute', mins(m.commuteMin[g])]);
  }
  if (def.jobs > 0) rows.push(['Jobs here', `${Math.round(def.jobs * (b.kind === 'market' ? b.capacity : 1))}${def.informal ? ' (mostly informal)' : ''}`]);
  if (def.service === 'clinic') {
    rows.push(['Patient capacity', `${Math.round(b.capacity * conditionFactor(b) * staffingFactor(game.policies.serviceBudget))} visits/wk`]);
    rows.push(['District demand', `${Math.round(m.clinicDemand)} visits/wk`]);
    rows.push(['District clinic access', pct(m.clinicAccess)]);
  }
  if (def.service === 'school') {
    rows.push(['Places', `${Math.round(b.capacity * conditionFactor(b) * staffingFactor(game.policies.serviceBudget))} pupils`]);
    rows.push(['Children in district', `${Math.round(m.schoolDemand)}`]);
    rows.push(['District school access', pct(m.schoolAccess)]);
  }
  if (def.service === 'power') {
    rows.push(['Capacity', `${Math.round(b.capacity)} units${b.kind === 'solarGrid' ? ' (off-grid)' : ''}`]);
    rows.push(['District supply / demand', `${Math.round(m.powerSupply)} / ${Math.round(m.powerDemand)}`]);
    rows.push(['Network condition', pct(d.networkCondition)]);
    rows.push(['Grid availability', pct(game.finance.gridAvailability)]);
  }
  if (def.service === 'transit') {
    rows.push(['Capacity', `${Math.round(b.capacity).toLocaleString()} trips/wk`]);
    rows.push(['District bus share', pct(m.transitShare)]);
  }
  if (def.category === 'commercial' || def.category === 'market' || def.category === 'industrial') rows.push(['Business health', pct(m.businessHealth)]);
  if (def.opCost > 0) rows.push(['Running cost', `${naira(def.opCost * game.policies.serviceBudget)}/wk`]);
  return (
    <div className="section">
      <h3>Facts</h3>
      {rows.map(([k, v]) => (
        <Row key={k} k={k} v={v} />
      ))}
      <Row k="Responsible tier" v={JURISDICTION_INFO[def.jurisdiction].label} />
    </div>
  );
}

function historyFor(game: GameState, b: Building): { label: string; values: number[] } {
  const def = BUILDINGS[b.kind];
  const h = game.history.slice(-52);
  if (def.service === 'power') return { label: 'City power reliability, last year', values: h.map((p) => p.power) };
  if (def.service === 'clinic') return { label: 'City clinic access, last year', values: h.map((p) => p.clinic) };
  if (def.service === 'school') return { label: 'City school access, last year', values: h.map((p) => p.school) };
  if (def.service === 'transit') return { label: 'Average commute, last year', values: h.map((p) => p.commute) };
  return { label: 'Public approval, last year', values: h.map((p) => p.approval) };
}

export function Inspector() {
  const sel = useGame((s) => s.selection);
  const game = useGame((s) => s.game!);
  const select = useGame((s) => s.select);
  const [reviewing, setReviewing] = useState<string | null>(null);
  if (!sel) return null;

  if (sel.type === 'road' || sel.type === 'district') {
    const id = sel.type === 'road' ? sel.district : sel.id;
    const d = game.districts[id];
    const m = game.metrics.districts[id];
    const progs = districtPrograms(id, ['road_resurface', 'junction_improvement', 'drainage_upgrade', 'drain_clearing', 'street_lighting']);
    return (
      <aside className="inspector glass" data-testid="inspector">
        <div className="insp-hero">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span className="chip blue">Street network</span>
            <button className="xbtn" onClick={() => select(null)} aria-label="Close inspector"><Icon name="close" size={15} /></button>
          </div>
          <h2>Streets of {d.name}</h2>
          <div className="insp-type">{DISTRICTS[id].tagline}</div>
        </div>
        <div className="panel-body">
          <div className="section">
            <Meter label="Road condition" value={d.roadCondition} />
            <Meter label="Drainage" value={d.drainageCondition} />
            <Meter label="Traffic flow" value={Math.max(0, 1 - (m.travelTimeIndex - 1) / 0.8)} text={`×${m.travelTimeIndex.toFixed(2)}`} />
            <Row k="Vehicle trips / capacity" v={`${Math.round(m.roadDemand).toLocaleString()} / ${Math.round(m.roadCapacity).toLocaleString()}`} />
            <Row k="Junction upgrades" v={`${d.junctionLevel} of 2`} />
            <Row k="Street lighting" v={d.streetLighting ? 'Installed' : 'None'} />
            <Row k="Maintained by" v="Local government" />
          </div>
          <div className="section">
            <h3>Interventions</h3>
            {progs.map((p) =>
              reviewing === p.id ? (
                <ProjectReview key={p.id} req={{ defId: p.id, district: id }} onDone={() => setReviewing(null)} />
              ) : (
                <div className="row" key={p.id}>
                  <span>{p.name} <span className="hint">· {naira(p.cost * (1 - p.costShare))}</span></span>
                  <button className="btn small" onClick={() => setReviewing(p.id)}>Review</button>
                </div>
              ),
            )}
          </div>
        </div>
      </aside>
    );
  }

  const b = game.buildings.find((x) => x.id === sel.id);
  if (!b) return null;
  const def = BUILDINGS[b.kind];
  const problems = buildingProblems(game, b);
  const project = b.projectId ? game.projects.find((p) => p.id === b.projectId) : undefined;
  const upgrades = PROJECTS.filter((p) => p.mode === 'upgrade' && p.targetKinds?.includes(b.kind));
  const programs =
    def.service === 'power' ? districtPrograms(b.district, ['network_rehab', 'grid_allocation']) :
    def.category === 'residential' ? districtPrograms(b.district, ['prepaid_meters', 'insitu_upgrade', 'drainage_upgrade', 'street_lighting']) :
    def.category === 'commercial' || def.category === 'market' ? districtPrograms(b.district, ['street_lighting', 'youth_skills', 'road_resurface']) :
    def.service === 'transit' ? districtPrograms(b.district, ['youth_skills', 'junction_improvement']) :
    def.kind === 'vacant' ? [] : [];
  const placeHere = b.kind === 'vacant' ? PROJECTS.filter((p) => p.mode === 'place' && (p.footprint?.[0] ?? 1) * (p.footprint?.[1] ?? 1) === 1) : [];
  const hist = historyFor(game, b);
  const [cx, cz] = buildingCenter(b);
  const startPlacement = useGame.getState().startPlacement;

  return (
    <aside className="inspector glass" data-testid="inspector">
      <div className="insp-hero">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span className="chip">{DISTRICTS[b.district].name}</span>
          <span style={{ display: 'flex', gap: 6 }}>
            {roomKind(b) !== 'none' && (
              <button className="btn small" onClick={() => useGame.getState().setInterior(b.id)} data-testid="look-inside">
                <Icon name="eye" size={14} /> Look inside
              </button>
            )}
            <button className="xbtn" onClick={() => focusOn(cx, cz, 70)} aria-label="Focus camera" title="Focus camera"><Icon name="focus" size={15} /></button>
            <button className="xbtn" onClick={() => select(null)} aria-label="Close inspector"><Icon name="close" size={15} /></button>
          </span>
        </div>
        <h2 data-testid="inspector-title">{b.name}</h2>
        <div className="insp-type">{def.label} · level {b.level}</div>
        <div style={{ marginTop: 10 }}>
          <div className="row" style={{ paddingBottom: 3 }}>
            <span className="k">Condition</span>
            <span className="v num" style={{ color: levelColor(b.condition) }}>{pct(b.condition)}</span>
          </div>
          <Bar value={b.condition} />
        </div>
      </div>
      <div className="panel-body">
        {project && (
          <div className="section">
            <h3>Works in progress</h3>
            <Row k={project.name} v={project.stage === 'procurement' ? 'Procurement' : `${pct(projectProgress(project))} built`} />
            <Bar value={projectProgress(project)} color="#f2b33d" />
            <Row k="Spent so far" v={`${naira(project.spent + project.leaked)} of ${naira(project.budget)}`} />
          </div>
        )}
        <div className="section">
          <p className="hint" style={{ marginTop: 0 }}>{def.description}</p>
          {problems.length === 0 ? <Problem kind="good" text="No urgent problems here right now." /> : problems.map((p) => <Problem key={p} text={p} />)}
        </div>
        <BuildingDetails game={game} b={b} />
        {(upgrades.length > 0 || programs.length > 0 || placeHere.length > 0) && (
          <div className="section">
            <h3>Interventions</h3>
            {upgrades.map((p) => (
              <ProjectReview key={p.id} req={{ defId: p.id, targetBuildingId: b.id }} compact />
            ))}
            {programs.map((p) =>
              reviewing === p.id ? (
                <ProjectReview key={p.id} req={{ defId: p.id, district: b.district }} onDone={() => setReviewing(null)} />
              ) : (
                <div className="row" key={p.id}>
                  <span>{p.name} <span className="hint">· district-wide · {naira(p.cost * (1 - p.costShare))}</span></span>
                  <button className="btn small" onClick={() => setReviewing(p.id)}>Review</button>
                </div>
              ),
            )}
            {placeHere.map((p) => (
              <div className="row" key={p.id}>
                <span>{p.name} <span className="hint">· {naira(p.cost * (1 - p.costShare))}</span></span>
                <button className="btn small" onClick={() => startPlacement(p.id)}>Place</button>
              </div>
            ))}
            {b.kind === 'vacant' && <p className="hint">Larger projects such as housing, clinics and schools need 2×2 or 3×2 sites. Use the Build menu to find one.</p>}
          </div>
        )}
        <div className="section">
          <h3>{hist.label}</h3>
          <Sparkline values={hist.values} width={330} height={44} />
        </div>
      </div>
    </aside>
  );
}
