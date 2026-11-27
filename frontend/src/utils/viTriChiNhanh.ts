import type { Branch } from '../types';

export interface GeoCoords {
  latitude: number;
  longitude: number;
}

export interface BranchWithDistance {
  branch: Branch;
  coords: GeoCoords;
  distanceKm: number;
}

const DEFAULT_BRANCH_COORDS: Record<string, GeoCoords> = {
  'b-q1': { latitude: 10.7743, longitude: 106.7037 }, // 88 Nguyễn Huệ, Q1
  'b-q3': { latitude: 10.7852, longitude: 106.6869 }, // 214 Nam Kỳ Khởi Nghĩa, Q3
  'b-bt': { latitude: 10.8012, longitude: 106.7116 }, // 152 Điện Biên Phủ, Bình Thạnh
};

export function resolveBranchCoords(branch: Branch): GeoCoords {
  if (typeof branch.latitude === 'number' && typeof branch.longitude === 'number') {
    return { latitude: branch.latitude, longitude: branch.longitude };
  }
  if (DEFAULT_BRANCH_COORDS[branch.id]) {
    return DEFAULT_BRANCH_COORDS[branch.id];
  }
  const text = `${branch.name} ${branch.address}`.toLowerCase();
  if (text.includes('quận 3') || text.includes('nam kỳ khởi nghĩa')) return DEFAULT_BRANCH_COORDS['b-q3'];
  if (text.includes('bình thạnh') || text.includes('điện biên phủ')) return DEFAULT_BRANCH_COORDS['b-bt'];
  return DEFAULT_BRANCH_COORDS['b-q1'];
}

/**
 * Tính khoảng cách đường chim bay (km) giữa 2 tọa độ GPS bằng công thức Haversine.
 */
export function calculateDistanceKm(a: GeoCoords, b: GeoCoords): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistanceKm(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.max(10, Math.round(distanceKm * 1000))} m`;
  }
  return `${distanceKm.toFixed(1).replace('.', ',')} km`;
}

export function sortBranchesByDistance(branches: Branch[], userCoords: GeoCoords): BranchWithDistance[] {
  return branches
    .map(branch => {
      const coords = resolveBranchCoords(branch);
      const distanceKm = calculateDistanceKm(userCoords, coords);
      return { branch, coords, distanceKm };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

