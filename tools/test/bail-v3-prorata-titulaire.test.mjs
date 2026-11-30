// Bail v3, corrections du 30/11/2026 (demande de Jérôme) :
// 1. le prorata du mois d'entrée compte les jours réels, jour d'entrée compris, sur le nombre de jours du mois —
//    c'est la règle de « Suivi Loyers » (loyer attendu du mois d'entrée) ; avant : trentièmes (un jour de moins que le
//    calendrier pour un mois de 31 jours, et un autre montant que « Suivi Loyers ») ;
// 2. le titulaire du compte imprimé au bail est le Bailleur, jamais le numéro du compte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computePricing, entryProrata } from '../../src/lib/bailV3/pricing.ts';
import { accountHolder, entityToLease } from '../../src/lib/bailV3/buildInput.ts';
import { quittanceSplit } from '../../src/lib/portail/quittance.ts';

const base = { totalCc: 1530, forfait: 336, prevHc: null, irlNew: 148.06, irlOld: 145.77, zoneTendue: true, surfaceM2: 18, eurChf: 0.92 };
const r2 = (n) => Math.round(n * 100) / 100;

test('jours du mois d\'entrée : du jour d\'entrée compris au dernier jour du mois', () => {
  assert.deepEqual(entryProrata('2026-12-25'), { days: 7, monthDays: 31 });   // 25, 26, 27, 28, 29, 30, 31
  assert.deepEqual(entryProrata('2026-12-03'), { days: 29, monthDays: 31 });
  assert.deepEqual(entryProrata('2026-12-19'), { days: 13, monthDays: 31 });
  assert.deepEqual(entryProrata('2026-12-31'), { days: 1, monthDays: 31 });
  assert.deepEqual(entryProrata('2026-11-16'), { days: 15, monthDays: 30 });
  assert.deepEqual(entryProrata('2027-02-15'), { days: 14, monthDays: 28 });
  assert.deepEqual(entryProrata('2028-02-29'), { days: 1, monthDays: 29 });   // année bissextile
  assert.deepEqual(entryProrata('2026-12-02'), { days: 30, monthDays: 31 });  // pas un mois complet : le 1er n'est pas dû
});

test('entrée le 1er, ou date illisible : pas de prorata', () => {
  for (const iso of ['2026-12-01', '2027-02-01', '', 'pas une date', '2026-13-05', '2027-02-30']) assert.equal(entryProrata(iso), null, iso);
  const p = computePricing({ ...base, startIso: '2026-12-01' });
  assert.equal(p.prorataDays, null);
  assert.equal(p.prorataMonthDays, null);
  assert.equal(p.prorataTotal, 0);
});

test('Le Lodge 5, entrée le 25 décembre 2026 : 7 jours sur 31, et non 6 sur 30', () => {
  const p = computePricing({ ...base, startIso: '2026-12-25' });
  assert.equal(p.hc, 1194);
  assert.equal(p.prorataDays, 7);
  assert.equal(p.prorataMonthDays, 31);
  assert.equal(p.prorataTotal, 345.48);    // 1 530 × 7 / 31 (avant : 306,00 en trentièmes)
  assert.equal(p.prorataForfait, 75.87);   // 336 × 7 / 31
  assert.equal(p.prorataHc, 269.61);
});

test('mois de 30 jours : rien ne change (La Villa 8, entrée le 16 novembre : 15 jours sur 30)', () => {
  const p = computePricing({ ...base, totalCc: 1470, forfait: 344, startIso: '2026-11-16' });
  assert.equal(p.prorataDays, 15);
  assert.equal(p.prorataMonthDays, 30);
  assert.equal(p.prorataTotal, 735);
  assert.equal(p.prorataHc, 563);
  assert.equal(p.prorataForfait, 172);
});

test('février : 28 ou 29 jours, plus de mois fictif de 30 jours', () => {
  const p = computePricing({ ...base, startIso: '2027-02-15' });
  assert.equal(p.prorataDays, 14);
  assert.equal(p.prorataMonthDays, 28);
  assert.equal(p.prorataTotal, 765);       // la moitié du mois (avant : 16/30 = 816,00)
});

test('le total du bail est, au centime, le loyer attendu par « Suivi Loyers » ; les deux lignes font le total', () => {
  for (const [totalCc, forfait] of [[1530, 336], [1530, 356], [1470, 344], [1511, 344], [1497.33, 420.17]]) {
    for (const ym of ['2026-12', '2027-01', '2027-02', '2027-04', '2028-02']) {
      const [y, m] = ym.split('-').map(Number);
      const daysInMonth = new Date(y, m, 0).getDate();
      for (let d = 2; d <= daysInMonth; d++) {
        const iso = `${ym}-${String(d).padStart(2, '0')}`;
        const p = computePricing({ ...base, totalCc, forfait, startIso: iso });
        // DashboardLoyersPage : daysOccupied = daysInMonth - moveIn.getDate() + 1 ; expected = round(loyer × jours / jours du mois)
        const expected = Math.round((totalCc * (daysInMonth - d + 1) / daysInMonth) * 100) / 100;
        assert.equal(p.prorataTotal, expected, `${iso} ${totalCc}`);
        assert.equal(r2(p.prorataHc + p.prorataForfait), p.prorataTotal, `${iso} ${totalCc} : somme des deux lignes`);
        // la quittance du mois d'entrée reprend ces deux montants
        const split = quittanceSplit({ received: p.prorataTotal, month: ym, fiche: { rent_eur: p.hc, charges_forfait_eur: forfait, move_in_date: iso }, propertyCharges: 420 });
        assert.deepEqual(split, { rent: p.prorataHc, charges: p.prorataForfait, basis: 'bail' }, `${iso} ${totalCc} : quittance`);
      }
    }
  }
});

// Valeurs fictives : aucun vrai numéro de compte dans le dépôt.
const sci = { id: 'e1', code: 'SCI', name: 'Sleep In SCI', bank_account: '00000000001', iban: 'FR00 0000 0000 0000 0000 0000 001', bic: 'TESTFRPPXXX', siren: null, legal_form: 'sci', legal_name: 'SCI Sleep In', trade_name: 'La Villa Coliving', registration: null, capital_eur: 1000, siege: null, vat_mention: '' };
const indivision = { ...sci, id: 'e2', code: 'IND', name: 'La Villa LMP', bank_account: '00000000002', legal_form: 'indivision', legal_name: 'Indivision Austin-Piot', capital_eur: null };
const gerants = [{ name: 'Fanny Piot', quality: 'gérante', order: 2 }, { name: 'Jérôme Austin', quality: 'gérant', order: 1, default: true }];
const indivisaires = [{ name: 'Jérôme Austin', quality: 'propriétaire indivis', order: 1, default: true }, { name: 'Fanny Piot', quality: 'propriétaire indivis', order: 2, default: true }];

test('titulaire du compte : la personne morale pour une SCI, les indivisaires pour une indivision', () => {
  assert.equal(accountHolder(sci, gerants), 'SCI Sleep In');
  assert.equal(accountHolder(indivision, indivisaires), 'Jérôme Austin et Fanny Piot');
  assert.equal(accountHolder({ legal_form: null, legal_name: null, name: 'Mont-Blanc (NP)' }, []), 'Mont-Blanc (NP)');
  assert.equal(accountHolder(indivision, []), 'Indivision Austin-Piot', 'indivision sans signataire connu : son nom');
});

test('bail : le titulaire imprimé n\'est jamais le numéro du compte', () => {
  const a = entityToLease(sci, { id: 'l1', entity_id: 'e1', signatories: gerants, mandate: null, updated_at: '' });
  assert.equal(a.account_holder, 'SCI Sleep In');
  const b = entityToLease(indivision, { id: 'l2', entity_id: 'e2', signatories: indivisaires, mandate: null, updated_at: '' });
  assert.equal(b.account_holder, 'Jérôme Austin et Fanny Piot');
  for (const e of [a, b]) {
    assert.doesNotMatch(e.account_holder, /\d{5,}/, 'aucune suite de chiffres dans le titulaire');
    assert.equal(e.iban.startsWith('FR00'), true, 'l\'IBAN reste celui de l\'entité');
  }
  // sans fiche juridique : le nom de l'entité, toujours pas le numéro
  assert.equal(entityToLease(sci, null).account_holder, 'SCI Sleep In');
});
