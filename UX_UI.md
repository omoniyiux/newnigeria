# UX/UI Specification

## 1. UX objective
Let players understand the city, diagnose a problem, make a decision, and see the result without needing to read a manual. The interface should support curiosity and strategic thinking, not overwhelm the player with dashboards.

## 2. Main screen
### World
- Main 3D/isometric city view.
- Camera controls and selection.
- Contextual labels only when useful.
- Overlays for electricity, mobility, housing, services, income, flooding, and construction.

### Top status bar
- Treasury (₦)
- Weekly income/expense
- Citizen trust/approval
- Power reliability
- Mobility/travel-time index
- Housing affordability
- Current date/tick
- Pause and simulation speed

### Left navigation
- Overview
- Build
- Policies
- Budget
- People
- Services
- Mobility
- Utilities
- Projects
- Events
- Audit / transparency

### Right inspector
When selecting an entity, show:
- Name and type
- Current condition
- Who uses or depends on it
- Operating/maintenance cost
- District and jurisdiction
- Problems and potential interventions
- History or trend
- Available actions

### Bottom event/decision area
Use concise event cards for urgent issues, project milestones, and citizen feedback. Avoid interrupting play for every small change.

## 3. Build flow
1. Open Build.
2. Choose project and see cost, footprint, jurisdiction, prerequisites, time, operating cost, and likely impacts.
3. Preview placement and affected area.
4. Show conflicts with roads, occupied buildings, utilities, or protected areas.
5. Confirm, or cancel without spending.
6. Show project state: proposed → approved → procurement → construction → operational → maintenance.
7. Let the player inspect delivery and actual outcomes.

## 4. Policy flow
Each policy panel explains:
- What changes
- Who pays
- Who benefits
- Time to impact
- Risks and uncertainty
- Responsible tier of government
- Reversal cost or delay
- Expected recurring fiscal impact

## 5. Transparency and trust
Projects have public-facing budget cards:
- Approved budget
- Amount spent
- Delivery status
- Schedule variance
- Audit status
- Measured outcomes

Avoid treating a single corruption number as the whole story. Show evidence and process.

## 6. Onboarding
First 10 minutes:
1. Explain that the city is inherited, not empty.
2. Highlight a real gameplay issue such as low power reliability.
3. Teach the player to inspect the cause.
4. Offer two different interventions with different costs/trade-offs.
5. Let time advance.
6. Show outcome and an affected household/business group.
7. Teach budget and maintenance.
8. Unlock the next objective.

## 7. Accessibility
- Keyboard and mouse support.
- Scalable text and strong contrast.
- Never rely on color alone for map overlays.
- Tooltips with plain-language definitions.
- Pause simulation while complex decisions are open if desired.
- Remappable core controls later.
- Avoid flashing effects and unnecessarily rapid motion.

## 8. Responsive behaviour
Prioritize desktop/laptop for the initial release. At narrow widths, collapse secondary panels and keep essential status visible. Do not claim full mobile support until touch controls and performance are tested.

## 9. Copy style
Use clear, grounded language. Explain policy mechanics in everyday terms. Avoid technocratic jargon without definitions. Use Nigerian English conventions where appropriate, without caricature or forced slang.
