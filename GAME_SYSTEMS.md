# Game Systems Specification

## Design rule
All key HUD metrics must be derived from simulation state. Avoid decorative numbers that do not respond to player action. Use transparent simplified formulas and document their limits.

## 1. Time
- Simulation uses discrete ticks, initially one tick per in-game week.
- UI speeds: pause, 1x, 2x, 4x.
- Rendering frame rate must not determine simulation results.
- Seed random events for repeatable tests and reproducible saves.

## 2. Government budget
Track:
- Treasury cash
- Tax revenue
- Transfers/grants
- Service operating costs
- Staff costs
- Construction spending
- Maintenance
- Debt principal and interest
- Procurement leakage/inefficiency
- Emergency reserve

Budget balance per tick:
`netChange = taxRevenue + transfers + otherRevenue - operatingCosts - constructionCosts - maintenanceCosts - debtService - leakage`

Do not silently allow negative cash. Define borrowing, credit limits, and consequences. Show projected recurring cost before confirming a project.

## 3. Public finance and procurement
Each project has:
- Initial estimate
- Funding source
- Jurisdiction/approving body
- Procurement duration
- Construction duration
- Staffing and maintenance requirement
- Delivery efficiency
- Cost variance
- Expected benefits and uncertainty range
- Distributional impact

An accountability reform may reduce leakage and increase audit confidence but can initially slow procurement while processes change. Avoid making “anti-corruption” a magical instant multiplier.

## 4. Power reliability
Represent supply, demand, network condition, fuel/operating cost, and outage frequency at district level.
A simplified initial formula may combine:
- generation/supply coverage
- distribution/network condition
- maintenance
- affordability/collection
- demand peaks

Display reliability as an estimate, not a claim about exact real-world measurements. Projects can improve reliability over several ticks, but require operating funds and maintenance.

## 5. Mobility and traffic
Track road capacity, route coverage, public transport capacity, demand by time, and travel-time index.
- Road widening can increase capacity but consume land, disrupt businesses, and induce extra demand over time.
- Bus service can improve access with operating costs and congestion benefits.
- Walkability, junction improvements, and transit connectivity should be viable alternatives.
- Show approximate travel-time changes and explain what drives them.

## 6. Housing
Track housing units, rent index, household income, occupancy, quality, and distance to jobs/services.
- New premium development may raise investment and jobs but can raise nearby rents.
- Affordable housing improves access but requires land, capital, and maintenance.
- Upgrading informal neighbourhoods should be an option; displacement must have consequences.
- Avoid treating residents as disposable map obstacles.

## 7. Jobs and local economy
Businesses have sector, size, workers, revenue band, operating costs, and service dependencies.
Households have income bands, employment status, commuting demand, and essential spending.
- Better power and transport can improve productivity.
- Taxes can fund services but excessive rates can suppress investment or household disposable income.
- Business grants/support should have eligibility, fiscal cost, and risk of capture.
- Do not imply all informal activity is criminal or unproductive.

## 8. Education and healthcare
Track facility capacity, staffing, funding, quality, and access time.
New buildings without staff, supplies, or recurring budgets do not deliver full benefits.
Education affects long-term skills and productivity; healthcare affects wellbeing, missed work, and household financial shocks. Keep formulas simple and explainable.

## 9. Public trust and approval
Trust depends on service delivery, fairness, transparency, communication, promise fulfillment, and perceived corruption.
Approval differs by group and district. There is no single “citizen” opinion.
A project may improve one group’s outcome while harming another. Show approval distribution, not only one average.

## 10. Inequality and distribution
Represent at least three household income groups and several district profiles. Track outcomes by group:
- disposable income after essential costs
- access to electricity, water, transport, school, clinic
- housing burden
- job access
- exposure to flooding/heat or other local hazards

The average can improve while inequality worsens. Surface both.

## 11. Environment and resilience
Initial systems: drainage condition, flood exposure, waste collection, heat/tree cover, and water access. Environmental improvements cost money and take time; neglect creates compounding risk.

## 12. Events and decisions
Implement data-driven event definitions with:
- trigger conditions
- title/body
- options
- immediate costs
- delayed effects
- groups affected
- follow-up consequences

Initial events:
1. Flooding after heavy rain: emergency relief, drainage investment, or delay.
2. Bus operators request route changes: expand service, negotiate a pilot, or refuse.
3. Procurement audit flags a project: publish the audit, investigate further, or suppress it (with trust/legal consequences).

Use fictional characters and organizations unless a real person is explicitly part of the scenario setting. Do not fabricate factual allegations about real people.

## 13. Construction system
Every buildable item must define:
- cost
- construction time
- footprint
- jurisdiction
- prerequisites
- operating cost
- maintenance
- benefits and uncertainty
- negative externalities
- asset icon/model key

Initial projects: transformer upgrade, bus stop/route, drainage segment, clinic upgrade, school upgrade, affordable housing block, market facilities, street lighting, road junction improvement.

## 14. Calibration
Start with intentionally simple formulas. Put constants in one configuration file. Add tests for monotonic relationships (e.g. all else equal, better network condition should not reduce reliability). Avoid false precision. Document that values are game-balance abstractions, not official statistics.
