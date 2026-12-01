import type { Settings } from './types';

/** Valori implicite. Tot ce ține de restaurant (telefon, adresă, program, taxe de livrare)
 *  pornește NECONFIGURAT și se completează din Administrare — nimic nu e inventat aici.
 *  Regulile de fidelizare sunt un punct de plecare editabil. */
export const DEFAULT_SETTINGS: Settings = {
  restaurant: { name: 'Bistro CM Pandurilor', phone: null, address: null, email: null, city: 'Târgu Mureș' },
  hours: { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null },
  ordering: { enabled: true, pauseMessage: null, minOrder: 0, prepMinutes: null, packagingFees: true, pickup: true, delivery: true, cash: true, cardOnDelivery: false },
  zones: [{ id: 'tgm', name: 'Târgu Mureș', fee: null, minOrder: 0, freeFrom: null, active: true }],
  promos: [],
  offers: [],
  bundles: [],
  loyalty: {
    enabled: true, pointsPerLeu: 1,
    levels: [
      { name: 'Oaspete', minPoints: 0, perk: 'Strângi puncte la fiecare comandă directă' },
      { name: 'De-al casei', minPoints: 500, perk: 'Acces la ofertele pentru clienții fideli' },
      { name: 'Prieten vechi', minPoints: 1500, perk: 'Recompense extinse' },
    ],
    rewards: [
      { id: 'r10', name: 'Voucher 10 lei', cost: 250, value: 10 },
      { id: 'r25', name: 'Voucher 25 lei', cost: 550, value: 25 },
    ],
  },
  overrides: {},
  hiddenCategories: [],
  staff: [],
};
