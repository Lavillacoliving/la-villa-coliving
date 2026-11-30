// Portail locataire (lot « portail » du bail v3, 10/11/2026) : règles de src/lib/portail/quittance.ts —
// répartition loyer / charges de la quittance, bailleur imprimé, bail ouvert par « Voir mon bail », doublons de fiches.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasLeaseAmounts, currentLeaseSplit, quittanceSplit, quittanceLessor, findLeaseDocument, documentLocation, filesNotInDocuments, pickTenantFiche, addressLines } from '../../src/lib/portail/quittance.ts';

const v3 = { rent_eur: 1186, charges_forfait_eur: 344, move_in_date: '2026-12-10' };
const old = { rent_eur: null, charges_forfait_eur: null, move_in_date: '2026-03-01' };

test('fiche avec les montants de son bail : loyer hors charges et forfait renseignés ; sinon calcul d’origine', () => {
  assert.equal(hasLeaseAmounts(v3), true);
  assert.equal(hasLeaseAmounts(old), false);
  assert.equal(hasLeaseAmounts({ rent_eur: 1186, charges_forfait_eur: null, move_in_date: null }), false);
  assert.equal(hasLeaseAmounts({ rent_eur: 0, charges_forfait_eur: 344, move_in_date: null }), false);
});

// Bail antérieur rattrapé : la fiche porte le loyer hors charges et le forfait de son bail, à sa signature.
const rattrape = { rent_eur: 1095.73, charges_forfait_eur: 344.27, move_in_date: '2025-05-12' };

test('bail antérieur rattrapé : même répartition qu’un bail v3, y compris après la révision annuelle', () => {
  // loyer du bail : 1 440 € charges comprises → 1 095,73 + 344,27
  assert.deepEqual(quittanceSplit({ received: 1440, month: '2026-04', fiche: rattrape, propertyCharges: 360 }), { rent: 1095.73, charges: 344.27, basis: 'bail' });
  // après révision (1 451,19 € versés) : le loyer et les charges gardent les proportions du bail
  const r = quittanceSplit({ received: 1451.19, month: '2026-11', fiche: rattrape, propertyCharges: 360 });
  assert.equal(r.charges, 346.95);
  assert.equal(r.rent, 1104.24);
  assert.equal(Math.round((r.rent + r.charges) * 100) / 100, 1451.19);
});

test('encart « Mon bail » : loyer hors charges et forfait d’aujourd’hui = le loyer actuel dans les proportions du bail', () => {
  assert.deepEqual(currentLeaseSplit(1530, v3), { rent: 1186, charges: 344 }, 'pas de révision : les deux montants du bail');
  assert.deepEqual(currentLeaseSplit(1451.19, rattrape), { rent: 1104.24, charges: 346.95 }, 'loyer révisé : les deux lignes font le loyer affiché');
  assert.deepEqual(currentLeaseSplit(0, v3), { rent: 1186, charges: 344 }, 'loyer actuel absent : montants du bail');
  assert.equal(currentLeaseSplit(1460, old), null, 'fiche sans montants : pas de ligne');
});

test('bail v3, mois complet : la quittance reprend le loyer hors charges et le forfait du bail', () => {
  assert.deepEqual(quittanceSplit({ received: 1530, month: '2027-01', fiche: v3, propertyCharges: 360 }), { rent: 1186, charges: 344, basis: 'bail' });
});

test('bail v3, mois d’entrée : le prorata du bail en jours réels, jour d’entrée compris, au centime', () => {
  // entrée le 10 décembre : 22 jours sur 31 → 1 530 × 22/31 = 1 085,81 ; forfait 344 × 22/31 = 244,13 ; loyer = le reste
  assert.deepEqual(quittanceSplit({ received: 1085.81, month: '2026-12', fiche: v3, propertyCharges: 360 }), { rent: 841.68, charges: 244.13, basis: 'bail' });
  // entrée le 15 décembre d'une chambre à 1 194 + 336 : 17 jours sur 31 → 839,03 = 654,77 + 184,26
  const lodge = { rent_eur: 1194, charges_forfait_eur: 336, move_in_date: '2026-12-15' };
  assert.deepEqual(quittanceSplit({ received: 839.03, month: '2026-12', fiche: lodge, propertyCharges: 420 }), { rent: 654.77, charges: 184.26, basis: 'bail' });
  // entrée le 25 décembre (Le Lodge 5, bail du 30/11/2026) : 7 jours sur 31 → 345,48 = 269,61 + 75,87
  const lodge5 = { rent_eur: 1194, charges_forfait_eur: 336, move_in_date: '2026-12-25' };
  assert.deepEqual(quittanceSplit({ received: 345.48, month: '2026-12', fiche: lodge5, propertyCharges: 420 }), { rent: 269.61, charges: 75.87, basis: 'bail' });
});

test('bail v3 établi du 14 au 30/11/2026 : son prorata en trentièmes reste reconnu, au centime', () => {
  // entrée le 10 : 21/30 → loyer 830,20 + forfait 240,80 = 1 071,00
  assert.deepEqual(quittanceSplit({ received: 1071, month: '2026-12', fiche: v3, propertyCharges: 360 }), { rent: 830.2, charges: 240.8, basis: 'bail' });
  // entrée le 15 d'une chambre à 1 194 + 336 : 16/30 → 636,80 + 179,20
  const lodge = { rent_eur: 1194, charges_forfait_eur: 336, move_in_date: '2026-12-15' };
  assert.deepEqual(quittanceSplit({ received: 816, month: '2026-12', fiche: lodge, propertyCharges: 420 }), { rent: 636.8, charges: 179.2, basis: 'bail' });
  // bail signé, entrée le 19 décembre, 1 174 + 356 : 12/30 → 469,60 + 142,40 = 612,00
  const loft = { rent_eur: 1174, charges_forfait_eur: 356, move_in_date: '2026-12-19' };
  assert.deepEqual(quittanceSplit({ received: 612, month: '2026-12', fiche: loft, propertyCharges: 420 }), { rent: 469.6, charges: 142.4, basis: 'bail' });
  // mois de 30 jours : les deux règles donnent le même montant (entrée le 16 novembre, 1 126 + 344 : 15/30 → 735,00)
  const villa8 = { rent_eur: 1126, charges_forfait_eur: 344, move_in_date: '2026-11-16' };
  assert.deepEqual(quittanceSplit({ received: 735, month: '2026-11', fiche: villa8, propertyCharges: 360 }), { rent: 563, charges: 172, basis: 'bail' });
});

test('bail v3, remise du premier mois et mois révisés : mêmes proportions que le bail', () => {
  // remise de 765 € sur le loyer et le forfait du premier mois complet
  const s = quittanceSplit({ received: 765, month: '2027-01', fiche: v3, propertyCharges: 360 });
  assert.equal(s.charges, 172);
  assert.equal(s.rent, 593);
  // après une révision de 1,5 % du loyer et du forfait (1 552,95 € versés) : la part de charges suit
  const r = quittanceSplit({ received: 1552.95, month: '2028-01', fiche: v3, propertyCharges: 360 });
  assert.equal(r.charges, 349.16);
  assert.equal(r.rent, 1203.79);
  assert.equal(Math.round((r.rent + r.charges) * 100) / 100, 1552.95);
});

test('fiche sans montants : calcul d’origine inchangé (charges de la fiche maison, loyer jamais négatif)', () => {
  assert.deepEqual(quittanceSplit({ received: 1460, month: '2026-10', fiche: old, propertyCharges: 360 }), { rent: 1100, charges: 360, basis: 'fiche_maison' });
  assert.deepEqual(quittanceSplit({ received: 300, month: '2026-10', fiche: old, propertyCharges: 360 }), { rent: 0, charges: 360, basis: 'fiche_maison' });
});

const lodgeProperty = { is_coliving: true, legal_entity_name: 'Sleep In', siege_social: '4 rue du Faux-Exemple – 74100 Annemasse – France', siret: '882 153 810 00016', property_address: '3 rue des Exemples - 74100 Annemasse',
  entity: { legal_name: 'SCI Sleep In', legal_form: 'sci', trade_name: 'La Villa Coliving', registration: 'RCS Thonon-les-Bains 882 153 810 — SIRET 882 153 810 00016', siege: '4 rue du Faux-Exemple, 74100 Annemasse' } };

test('bailleur d’un bail v3 : l’entité juridique de la maison, avec son immatriculation', () => {
  const l = quittanceLessor(lodgeProperty, true);
  assert.equal(l.name, 'SCI Sleep In');
  assert.equal(l.designation, 'la SCI Sleep In');
  assert.equal(l.address, '4 rue du Faux-Exemple, 74100 Annemasse');
  assert.equal(l.registration, 'RCS Thonon-les-Bains 882 153 810 — SIRET 882 153 810 00016');
  assert.equal(l.siret, '');
  assert.equal(l.brand, 'La Villa Coliving');
  const villa = quittanceLessor({ ...lodgeProperty, legal_entity_name: 'LA VILLA', entity: { legal_name: 'Indivision Austin-Piot', legal_form: 'indivision', trade_name: 'La Villa Coliving', registration: 'SIRET 898 236 518 00012', siege: '1 rue des Exemples, 74100 Ville-la-Grand' } }, true);
  assert.equal(villa.designation, "l'Indivision Austin-Piot");
});

test('bailleur d’un bail antérieur : libellé d’origine inchangé', () => {
  const l = quittanceLessor(lodgeProperty, false);
  assert.equal(l.name, 'La Villa Coliving');
  assert.equal(l.address, 'Sleep In SCI — 4 rue du Faux-Exemple – 74100 Annemasse – France');
  assert.equal(l.siret, '882 153 810 00016');
  assert.equal(l.registration, null);
  assert.equal(l.brand, 'La Villa Coliving');
  // bien non coliving (Mont-Blanc) : nom propre de la fiche maison ; entité sans identité juridique → jamais utilisée
  const mb = quittanceLessor({ is_coliving: false, legal_entity_name: 'LA VILLA', siege_social: '1 rue des Exemples – 74100 Ville-la-Grand – France', siret: '898 236 518 00012', property_address: 'x', entity: { legal_name: null, legal_form: 'autre', trade_name: null, registration: null, siege: null } }, true);
  assert.equal(mb.name, 'LA VILLA');
  assert.equal(mb.registration, null);
});

test('« Voir mon bail » : le document « bail » le plus récent, sinon le fichier Bail… du dossier', () => {
  const docs = [
    { type: 'quittance', label: 'Quittance', file_url: 'tenant-files/x/quittances/2026-09.pdf', uploaded_at: '2026-09-27' },
    { type: 'bail', label: 'Bail v3 A', file_url: 'tenants/t1/Bail_v3_A.pdf', uploaded_at: '2026-11-12T10:00:00Z' },
    { type: 'bail', label: 'Bail v3 B', file_url: 'tenants/t1/Bail_v3_B.pdf', uploaded_at: '2026-12-01T10:00:00Z' },
  ];
  assert.deepEqual(findLeaseDocument('t1', docs, []), { path: 'tenants/t1/Bail_v3_B.pdf', label: 'Bail v3 B' });
  const files = [{ name: 'Passeport.pdf', updated_at: '2026-10-01' }, { name: 'Bail_Dupont_2026-03-01.pdf', updated_at: '2026-03-01' }, { name: 'bail_avenant.pdf', updated_at: '2026-06-01' }];
  assert.deepEqual(findLeaseDocument('t1', [docs[0]], files), { path: 'tenants/t1/bail_avenant.pdf', label: 'bail_avenant.pdf' });
  assert.equal(findLeaseDocument('t1', [docs[0]], [files[0]]), null);
});

test('documents : bon dossier de fichiers, et pas de bail affiché deux fois', () => {
  assert.deepEqual(documentLocation('tenants/t1/Bail.pdf'), { bucket: 'operations', path: 'tenants/t1/Bail.pdf' });
  assert.deepEqual(documentLocation('tenant-files/t1/quittances/2026-09.pdf'), { bucket: 'tenant-files', path: 't1/quittances/2026-09.pdf' });
  const docs = [{ type: 'bail', label: 'Bail', file_url: 'tenants/t1/Bail_v3.pdf', uploaded_at: null }];
  assert.deepEqual(filesNotInDocuments('t1', docs, [{ name: 'Bail_v3.pdf', updated_at: null }, { name: 'Attestation.pdf', updated_at: null }]).map((f) => f.name), ['Attestation.pdf']);
});

test('fiches en double au même e-mail : la vraie chambre la plus récente (jamais la « chambre 0 »)', () => {
  const rows = [{ id: 'a', room_number: 0, move_in_date: '2026-11-01' }, { id: 'b', room_number: 2, move_in_date: '2026-11-01' }];
  assert.equal(pickTenantFiche(rows).id, 'b');
  assert.equal(pickTenantFiche([{ id: 'c', room_number: '7', move_in_date: '2026-01-02' }, { id: 'd', room_number: '1', move_in_date: '2026-10-01' }]).id, 'd');
  assert.equal(pickTenantFiche([{ id: 'e', room_number: 0, move_in_date: null }]).id, 'e');
  assert.equal(pickTenantFiche([]), null);
});

test('adresses : une ligne par élément, jamais de coupure dans « Ville-la-Grand » ni dans un nom de voie à trait d\'union (« Faux-Exemple »), pays retiré', () => {
  assert.deepEqual(addressLines('1 rue des Exemples – 74100 Ville-la-Grand – France'), ['1 rue des Exemples', '74100 Ville-la-Grand']);
  assert.deepEqual(addressLines('1 rue des Exemples - 74100 Ville-la-Grand - France'), ['1 rue des Exemples', '74100 Ville-la-Grand']);
  assert.deepEqual(addressLines('4 rue du Faux-Exemple, 74100 Annemasse'), ['4 rue du Faux-Exemple', '74100 Annemasse']);
  assert.deepEqual(addressLines('Sleep In SCI \u2014 4 rue du Faux-Exemple – 74100 Annemasse – France'), ['Sleep In SCI', '4 rue du Faux-Exemple', '74100 Annemasse']);
  assert.deepEqual(addressLines('3 rue des Exemples - 74100 Annemasse, 74100 Annemasse – France'), ['3 rue des Exemples', '74100 Annemasse', '74100 Annemasse']);
  assert.deepEqual(addressLines(null), []);
});
