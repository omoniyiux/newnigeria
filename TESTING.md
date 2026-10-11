# Testing and Quality Gates

## Test layers
### Unit tests
Test pure functions:
- Budget balance and debt service
- Tax revenue calculation
- Power reliability response to supply/network changes
- Mobility response to transit capacity and road capacity
- Housing affordability and rent burden
- Construction prerequisites and project lifecycle
- Event triggers and choices
- Save schema validation and migration

### Invariant/property tests
Examples:
- With all else equal, increasing recurring operating cost cannot increase treasury.
- A project cannot be completed before its construction time has elapsed.
- A project with unmet prerequisites cannot start.
- A save from a newer unsupported schema version is rejected with a useful message.
- Increasing network condition should not reduce power reliability in the simplified model.
- A household group's affordability should not improve if rent rises while income and all other factors stay constant.

### Integration tests
- Start scenario → inspect asset → fund project → advance time → see outcome.
- Change policy → advance time → verify relevant metrics update.
- Save → reload → verify simulation state and tick match.
- Event appears → choose option → verify cost and effects.

### Browser smoke tests
- App opens.
- World scene renders.
- Pause/speed controls work.
- Building selection works.
- Build menu opens and project preview works.
- Save/load works.
- No uncaught runtime error in main flows.

## Manual playtest questions
- Can a first-time player identify one urgent problem within 60 seconds?
- Can they understand why the problem exists?
- Is the cost and jurisdiction of an intervention clear?
- Can they predict at least one trade-off before confirming?
- Can they see a citizen/business consequence after time advances?
- Can they recover from a poor decision?
- Is the UI readable at common laptop resolutions?
- Does the city feel Nigerian without relying on stereotypes?

## Quality gates
Before declaring a milestone complete:
1. Run formatting/lint if configured.
2. Run TypeScript check.
3. Run unit tests.
4. Run production build.
5. Run browser smoke tests if configured.
6. Report failures honestly and list known limitations.
