// Street and business names. Streets are real Lagos street names; businesses are generic composites.
import type { DistrictId } from '../domain/types';

// Real street names from each neighbourhood. The map compresses Lagos geography, so
// streets appear in plausible districts rather than at their exact real locations.
export const STREET_NAMES: Record<DistrictId, string[]> = {
  isale: ['Bode Thomas Street', 'Adeniran Ogunsanya Street', 'Ojuelegba Road', 'Akerele Street', 'Ogunlana Drive', 'Randle Avenue', 'Masha Road', 'Lawanson Road', 'Iyun Road', 'Babs Animashaun Road'],
  iwaju: ['Commercial Avenue', 'Montgomery Road', 'Tejuosho Street', 'Alagomeji Street', 'Sabo Road', 'Ojuelegba Road', 'Murtala Mohammed Way', 'Borno Way', 'St. Finbarrs Road', 'Akoka Road'],
  estate: ['Admiralty Way', 'Fola Osibo Road', 'Admiralty Road', 'Durosimi Etti Drive', 'Freedom Way', 'T.F. Kuboye Road', 'Bisola Durosinmi-Etti Drive', 'Remi Olowude Street'],
  ironworks: ['Wharf Road', 'Liverpool Road', 'Creek Road', 'Commercial Road', 'Warehouse Road', 'Burma Road', 'Point Road', 'Marine Beach Road'],
  oja: ['Agege Motor Road', 'Bolade Street', 'Oshodi Road', 'Brown Street', 'Isolo Road', 'Ladipo Street', 'Arena Road', 'Mafoluku Road'],
  ebute: ['Makoko Road', 'Ilaje Street', 'Oko Baba Road', 'Herbert Macaulay Close', 'Adeniji Street', 'Alhaji Masha Street', 'Iwaya Road', 'Otto Road'],
};

export const SHOP_NAMES = [
  'Mama Bisi Provisions', 'Divine Grace Pharmacy', 'Ọlá Electronics', 'Chop & Go Kitchen', 'Faith Tailoring',
  'Ẹ̀kọ́ Phones & Accessories', 'Bukọ́lá Hair Salon', 'God’s Time Supermarket', 'Mallam Sule Suya Spot',
  'Chukwuma Hardware', 'Precious Mini Mart', 'Olúwaṣeun Printing Press', 'Blessing Fashion House',
  'Unity POS & Transfers', 'Ìrètí Bookshop', 'Peace Barbing Salon', 'Golden Crust Bakery', 'Fresh Catch Fish Depot',
  'Ngozi Fabrics', 'Àṣẹ Spare Parts', 'Hauwa Spices & Grains', 'Royal Gele Studio', 'Tunde Vulcaniser',
  'Ada’s Kitchen', 'Kingsway Paints', 'Zainab Cosmetics', 'Lagoon Laundry', 'Ìfẹ́ Pure Water',
];

export const SIGN_TEXTS = [
  'PROVISIONS', 'PHARMACY', 'PHONES', 'KITCHEN', 'TAILOR', 'SALON', 'POS • TRANSFERS', 'SUPERMARKET',
  'SUYA SPOT', 'HARDWARE', 'BAKERY', 'FABRICS', 'SPARE PARTS', 'BOOKSHOP', 'BARBING', 'PRINTING',
];
