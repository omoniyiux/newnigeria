import { BALANCE } from '../config/balance';
import type { PortraitSpec } from '../content/demands';
import { DISTRICTS } from '../content/districts';
import type { DistrictId, GameState, IncomeGroup } from '../domain/types';
import { clamp, modifierSum } from './metrics';
import { Rng } from './rng';

export type JobKind = 'driver' | 'okada' | 'keke' | 'trader' | 'fisher' | 'office' | 'nurse' | 'trucker' | 'banker' | 'stylist';

export interface CitizenLogEntry {
  tick: number;
  text: string;
  mood: number; // effect on mood, for colouring
}

export interface Citizen {
  id: string;
  name: string;
  age: number;
  job: string;
  jobKind: JobKind;
  district: DistrictId;
  group: IncomeGroup;
  faith: 'christian' | 'muslim';
  portrait: PortraitSpec;
  savings: number;
  mood: number;
  employed: boolean;
  rentWeek: number;
  log: CitizenLogEntry[];
}

const P = (skin: string, outfit: string, accent: string, head: PortraitSpec['head'], female: boolean, extra: Partial<PortraitSpec> = {}): PortraitSpec => ({ skin, outfit, accent, head, female, ...extra });

/** Representative residents: fictional composites whose weeks are driven by their district's simulated conditions. */
export function initialCitizens(): Citizen[] {
  const c = (id: string, name: string, age: number, job: string, jobKind: JobKind, district: DistrictId, group: IncomeGroup, faith: Citizen['faith'], portrait: PortraitSpec, savings: number, rentWeek: number): Citizen => ({
    id, name, age, job, jobKind, district, group, faith, portrait, savings, mood: 55, employed: true, rentWeek, log: [],
  });
  return [
    c('c1', 'Tunde Bakare', 34, 'Danfo driver, Iddo–Yaba route', 'driver', 'oja', 'low', 'muslim', P('#5a3a26', '#f2c230', '#1c1c1c', 'cap', false, { beard: true }), 45_000, 9),
    c('c2', 'Mama Nkechi Okonkwo', 46, 'Pepper and tomato trader, Oyingbo Market', 'trader', 'oja', 'low', 'christian', P('#6e4630', '#2f8a55', '#f2c230', 'gele', true), 120_000, 30),
    c('c3', 'Sewanu Agbo', 27, 'Fisherman and canoe ferry, Makoko', 'fisher', 'ebute', 'low', 'christian', P('#4a2e1e', '#2a66b3', '#f2f0ea', 'none', false), 18_000, 14),
    c('c4', 'Chiamaka Eze', 26, 'Software tester at a Yaba start-up', 'office', 'iwaju', 'middle', 'christian', P('#7e5236', '#e36a2e', '#1c1c1c', 'braids', true, { glasses: true }), 350_000, 40),
    c('c5', 'Alhaji Sule Garba', 52, 'Owns two trucks at Apapa port', 'trucker', 'ironworks', 'middle', 'muslim', P('#5a3a26', '#f2f0ea', '#2a66b3', 'fila', false, { beard: true }), 900_000, 22),
    c('c6', 'Funmi Adeyemi', 38, 'Nurse at Yaba Primary Health Centre', 'nurse', 'isale', 'middle', 'christian', P('#6e4630', '#f2f0ea', '#2f9e6a', 'none', true), 260_000, 5),
    c('c7', 'Kunle Ajayi', 19, 'Okada rider saving for university', 'okada', 'isale', 'low', 'muslim', P('#5a3a26', '#c8372d', '#1c1c1c', 'cap', false), 22_000, 48),
    c('c8', 'Mrs. Bisi Coker', 44, 'Branch manager at a bank, Akoka', 'banker', 'estate', 'high', 'christian', P('#7e5236', '#1c2a3a', '#c9962f', 'gele', true), 4_500_000, 18),
    c('c9', 'Ibrahim Musa', 30, 'Keke rider, Makoko to Yaba', 'keke', 'ebute', 'low', 'muslim', P('#4a2e1e', '#1f8a55', '#f2f0ea', 'fila', false), 30_000, 35),
    c('c10', 'Zainab Bello', 22, 'Hairdresser with her own salon chair, Yaba', 'stylist', 'iwaju', 'low', 'muslim', P('#5a3a26', '#7b3fa0', '#f2c230', 'hijab', true), 40_000, 26),
  ];
}

const ROADS: Record<DistrictId, string> = {
  isale: 'Ojuelegba Road', iwaju: 'Herbert Macaulay Way', estate: 'Akoka Road', ironworks: 'Wharf Road', oja: 'Murtala Muhammed Way', ebute: 'Makoko Road',
};
const PARKS: Record<DistrictId, string> = {
  isale: 'Ojuelegba under-bridge', iwaju: 'Yaba bus stop', estate: 'UNILAG gate', ironworks: 'Apapa wharf gate', oja: 'Iddo motor park', ebute: 'Makoko junction',
};

const naira = (v: number) => `₦${Math.round(v).toLocaleString()}`;
const isRider = (k: JobKind) => k === 'driver' || k === 'okada' || k === 'keke' || k === 'trucker';

/** One week of life for each representative resident. Mutates state. */
export function processCitizens(state: GameState, rng: Rng) {
  const week = state.tick % BALANCE.weeksPerYear;
  for (const c of state.citizens) {
    const m = state.metrics.districts[c.district];
    const d = state.districts[c.district];
    const g = c.group;
    const rel = m.powerReliability;
    const events: { text: string; cost: number; mood: number; w: number }[] = [];
    const add = (w: number, text: string, cost: number, mood: number) => events.push({ w, text, cost, mood });

    if (rng.chance((1 - rel) * 0.7)) {
      const fuel = BALANCE.generatorCost[g] * (1 - rel) * (1 + modifierSum(state.modifiers, 'fuelPrice', c.district));
      add(1, `NEPA took light for most of the week. Spent ${naira(fuel)} on generator fuel.`, fuel * 0.3, -4);
    }
    if (!d.meters && rng.chance(0.07)) add(1.2, `Got an estimated electricity bill of ${naira(9000 + rng.int(0, 22000))} for light that never came.`, 6000, -6);
    if (d.meters && rng.chance(0.04)) add(1, 'The prepaid meter means paying only for light actually used. Bills are down this month.', -3000, 4);
    if (isRider(c.jobKind) && rng.chance(m.extortion * 0.8)) add(1.6, `Paid ${naira(800 + m.extortion * 6000)} to agberos at ${PARKS[c.district]} before loading.`, 800 + m.extortion * 6000, -5);
    if (rng.chance(m.harassment * (isRider(c.jobKind) ? 0.55 : 0.18))) add(1.5, `Stopped at a checkpoint on ${ROADS[c.district]}. Paid ${naira(1000 + rng.int(0, 4) * 1000)} “roger” to be allowed to go.`, 2500, -7);
    if (m.travelTimeIndex > 1.25 && rng.chance(0.5)) add(1.1, `Spent ${(m.commuteMin[g] * 10 / 60 * m.travelTimeIndex).toFixed(0)} hours in go-slow on ${ROADS[c.district]} this week.`, 0, -3);
    if (state.policies.okadaBan && c.jobKind === 'okada' && rng.chance(0.25)) add(2, `Task force impounded the okada on ${ROADS[c.district]}. Paid ${naira(25000)} to get it back.`, 25000, -12);
    if (week === c.rentWeek && g !== 'high') {
      const yearly = m.rent[g] * 52;
      if (state.policies.tenancyLaw) add(3, `Rent renewed for one year at ${naira(yearly)}. The tenancy law stopped the landlord asking for two.`, yearly * 0.15, 2);
      else add(3, `Landlord demanded two years upfront: ${naira(yearly * 2)}. Borrowed from the cooperative to pay.`, yearly * 0.35, -10);
    }
    if (d.floodLevel > 0.3) add(3, c.jobKind === 'trader' ? 'Floodwater entered the market stall. Lost tomatoes and pepper worth ' + naira(40000) + '.' : 'Water entered the house after the rain. Spent the weekend bailing and drying mattresses.', 30000, -12);
    if (rng.chance(0.045)) add(1.3, `Owambe in ${DISTRICTS[c.district].name}! Sprayed ${naira(5000 + rng.int(1, 8) * 5000)} at a cousin's wedding and danced till 2am.`, 15000, 10);
    if (rng.chance(0.02)) add(1, c.faith === 'muslim' ? 'Jumat prayers, then a family lunch of amala and gbegiri.' : 'Church harvest thanksgiving. The choir was on fire.', 3000, 6);
    if (rng.chance(clamp(0.03 + m.harassment * 0.04 - (d.streetLighting ? 0.02 : 0), 0.005, 0.08))) add(1.4, `Phone snatched at ${PARKS[c.district]} on the way home${d.streetLighting ? '' : ' in the dark'}.`, 60000, -14);
    if (rng.chance(0.05)) {
      add(1, m.clinicAccess < 0.55 ? 'Took a sick child to the clinic and waited six hours to be seen.' : 'Clinic visit for malaria: seen within the hour and given drugs.', 4000, m.clinicAccess < 0.55 ? -6 : 3);
    }
    const food = state.metrics.city.foodPrice;
    if (food > 1.04 && rng.chance((food - 1) * 2.2)) add(1.1, `Garri, rice and tomatoes went up again at the market. A paint bucket of garri now costs ${naira(Math.round(2200 * food / 50) * 50)}.`, 2500 * (food - 1) * 10, -4);
    if (food < 0.99 && rng.chance(0.12)) add(1, 'Market prices came down: tomatoes are cheap this week and the soup pot is full.', -1500, 4);
    if (modifierSum(state.modifiers, 'fuelPrice', c.district) > 0 && rng.chance(0.4)) add(1.2, 'Queued three hours at the filling station. Black market sellers wanted double.', 5000, -6);
    if ((c.jobKind === 'driver' || c.jobKind === 'keke') && rng.chance(0.08)) add(0.6, 'A passenger insisted “I go give you change” and disappeared. Lost ₦500.', 500, -1);
    if ((c.jobKind === 'trader' || c.jobKind === 'stylist') && m.businessHealth > 0.62 && rng.chance(0.25)) add(1, 'Business was good: sold out before noon twice this week.', -8000, 6);
    if (c.jobKind === 'nurse' && modifierSum(state.modifiers, 'clinic', c.district) < 0 && rng.chance(0.6)) add(2, 'Joined the nurses’ strike over unpaid allowances.', 0, -5);
    if (d.streetLighting && rng.chance(0.03)) add(0.8, 'New street lights: walked home safely after evening work.', 0, 4);
    if (c.employed && rng.chance((1 - m.employment[g]) * 0.03)) {
      c.employed = false;
      add(3, 'Lost work this week. Asking around for anything going.', 0, -15);
    } else if (!c.employed && rng.chance(m.employment[g] * 0.18)) {
      c.employed = true;
      add(3, 'Found new work! Starts on Monday.', 0, 15);
    }

    const income = (c.employed ? 1 : 0.25) * m.income[g];
    const spend = m.rent[g] + m.energyCost[g] + m.transportCost[g] + BALANCE.essentials[g];
    let delta = income - spend;
    // At most two notable things happen in a week.
    events.sort((a, b) => b.w * rng.next() - a.w * rng.next());
    for (const e of events.slice(0, 2)) {
      delta -= e.cost;
      c.mood = clamp(c.mood + e.mood, 0, 100);
      c.log.unshift({ tick: state.tick, text: e.text, mood: e.mood });
    }
    c.savings = Math.max(0, c.savings + delta);
    if (c.savings === 0 && rng.chance(0.3)) c.log.unshift({ tick: state.tick, text: 'Savings are gone. Borrowed from a neighbour to buy food.', mood: -8 });
    c.mood = clamp(c.mood + (d.trust[g] - c.mood) * 0.05, 0, 100);
    if (c.log.length > 14) c.log.length = 14;
  }
}
