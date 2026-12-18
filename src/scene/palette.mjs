// Colors are supplied in sRGB. The wall builder reserves slots 20–22 for mortar and glaze.
export function mat(id, rgb, density = 3) {
  const n = parseInt(rgb, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, id, density];
}

export const M = {
  plaster: mat(0, 'd2b994', 14),
  bone: mat(0, 'e6d5b6', 5),
  arch: mat(0, 'e7d4ae', 4),
  clay: mat(0, 'ba8063', 4),
  ceiling: mat(0, 'b59c7c', 3),
  cement: mat(1, 'b9afa0', 8),
  grey: mat(1, '837c70', 3),
  deck: mat(2, 'c1b398', 24),
  basin: mat(3, 'c5cfc8', 34),
  porcelain: mat(4, 'b7cfc1', 12),
  poolLining: mat(4, '87b5a8', 32),
  turquoise: mat(4, '479d93', 5),
  deepTile: mat(4, '1f6265', 4),
  edgeTile: mat(4, 'efe5c7', 5),
  blue: mat(4, '164050', 3),
  wood: mat(5, 'a56a3c', 3),
  darkWood: mat(5, '664331', 3),
  greenWood: mat(5, '467570', 3),
  iron: mat(6, '354744', 2),
  frame: mat(6, '3d5550', 2),
  strut: mat(6, '2b4247', 2),
  bronze: mat(6, '986340', 2),
  red: mat(6, 'a63f21', 2),
  locker: mat(6, '517c72', 3),
  ivoryMetal: mat(6, 'd7c594', 3),
  pipe: mat(7, 'c4b797', 2),
  inox: mat(7, 'd0d1c8', 3),
  brass: mat(7, 'd49548', 2),
  white: mat(8, 'e9dec2', 3),
  rubber: mat(8, '211d18', 2),
  orange: mat(8, 'f45516', 3),
  textile: mat(8, 'b37939', 2),
  rope: mat(8, 'c3a880', 1),
  art: mat(9, 'ffffff', 4),
  ivy: mat(10, '81923b', 0.5),
  autumn: mat(10, 'a96827', 0.5),
  glass: mat(11, 'ead4a8', 0),
  lamp: mat(12, 'ffc168', 0),
  powder: mat(13, 'b7a98a', 1),
  soil: mat(14, '746142', 2),
  skyTree: mat(15, '67844a', 0),
  distant: mat(16, '9aaea9', 0),
  sea: mat(17, 'aebfbd', 0),
  showerFloor: mat(18, '94b4ad', 26),
  brick: mat(19, 'aa694c', 4)
};

export function tint(m, factor) {
  return [m[0]*factor, m[1]*factor, m[2]*factor, m[3], m[4]];
}
export const SUN = [-0.8348236, 0.3040331, -0.4589482];
export const SUN_COLOR = [15.8, 8.29, 3.48];
export const POOL = { wall: 5.25, end: 11, bottom: -1.62, steps: 9, tread: 0.36, halfStair: 3.0 };
export const UPSTAIRS = { y: 3.75, start: 13.45, end: 5.89, x: 9.0, half: 1.42, count: 21 };
export const WINDOWS = [-13.2, -8.8, -4.4, 0, 4.4, 8.8, 13.2];
export const SUPPORTS = [-15.4,-11,-6.6,-2.2,2.2,6.6,11,15.4];
