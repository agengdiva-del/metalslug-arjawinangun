import { FruitWeaponId, PickupKind, WeaponSpec } from './types';

export const WEAPON_ORDER: FruitWeaponId[] = [
  'jeruk',
  'semangka',
  'pisang',
  'nanas',
];

export const WEAPONS: Record<FruitWeaponId, WeaponSpec> = {
  jeruk: {
    id: 'jeruk',
    name: 'Jeruk Garut',
    shortTag: 'JERUK',
    keyHint: '1',
    cooldown: 0.115,
    damage: 15,
    speed: 780,
    color: '#fb923c',
    accentColor: '#fde047',
    description: 'Tembakan cepat citrus tak terbatas.',
  },
  semangka: {
    id: 'semangka',
    name: 'Semangka Cannon',
    shortTag: 'SEMANGKA',
    keyHint: '2',
    cooldown: 0.42,
    damage: 18,
    speed: 650,
    color: '#ef4444',
    accentColor: '#4ade80',
    description: 'Shotgun sebar 6 potongan semangka, penghancur perisai.',
  },
  pisang: {
    id: 'pisang',
    name: 'Pisang Roket',
    shortTag: 'PISANG',
    keyHint: '3',
    cooldown: 0.34,
    damage: 44,
    speed: 560,
    color: '#facc15',
    accentColor: '#fef08a',
    description: 'Rudal pisang melengkung dengan ledakan area.',
  },
  nanas: {
    id: 'nanas',
    name: 'Nanas Laser',
    shortTag: 'NANAS',
    keyHint: '4',
    cooldown: 0.18,
    damage: 34,
    speed: 1020,
    color: '#eab308',
    accentColor: '#fef9c3',
    description: 'Sinar asam nanas berkecepatan tinggi, tembus musuh & perisai.',
  },
};

export const PICKUP_LABELS: Record<
  PickupKind,
  { label: string; color: string; amount: number }
> = {
  ammo_semangka: { label: '+18 SEMANGKA', color: '#f87171', amount: 18 },
  ammo_pisang: { label: '+14 PISANG', color: '#facc15', amount: 14 },
  ammo_nanas: { label: '+22 NANAS', color: '#fde047', amount: 22 },
  ammo_durian: { label: '+3 BOM DURIAN', color: '#a3e635', amount: 3 },
  heal_mangga: { label: '+2 HP MANGGA', color: '#fb923c', amount: 2 },
  armor_kelapa: { label: 'PERISAI KELAPA', color: '#34d399', amount: 2 },
  boost_kopi: { label: 'KOPI OVERDRIVE!', color: '#f59e0b', amount: 8 },
  paket_emas: { label: '+500 PAKET', color: '#fbbf24', amount: 500 },
};
