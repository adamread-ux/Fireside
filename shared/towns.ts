export type Town = { name: string; launch: boolean; lat: number; lng: number };

export const TOWNS: Town[] = [
  { name: "Maidstone", launch: true, lat: 51.272, lng: 0.529 },
  { name: "Canterbury", launch: true, lat: 51.28, lng: 1.08 },
  { name: "Tunbridge Wells", launch: true, lat: 51.132, lng: 0.263 },
  { name: "Ashford", launch: false, lat: 51.146, lng: 0.875 },
  { name: "Broadstairs", launch: false, lat: 51.359, lng: 1.439 },
  { name: "Dartford", launch: false, lat: 51.447, lng: 0.219 },
  { name: "Deal", launch: false, lat: 51.223, lng: 1.403 },
  { name: "Dover", launch: false, lat: 51.126, lng: 1.313 },
  { name: "Faversham", launch: false, lat: 51.316, lng: 0.891 },
  { name: "Folkestone", launch: false, lat: 51.081, lng: 1.17 },
  { name: "Gravesend", launch: false, lat: 51.442, lng: 0.37 },
  { name: "Herne Bay", launch: false, lat: 51.373, lng: 1.129 },
  { name: "Hythe", launch: false, lat: 51.072, lng: 1.084 },
  { name: "Margate", launch: false, lat: 51.381, lng: 1.386 },
  { name: "Ramsgate", launch: false, lat: 51.336, lng: 1.416 },
  { name: "Rochester", launch: false, lat: 51.388, lng: 0.507 },
  { name: "Sevenoaks", launch: false, lat: 51.272, lng: 0.193 },
  { name: "Sittingbourne", launch: false, lat: 51.341, lng: 0.734 },
  { name: "Tenterden", launch: false, lat: 51.069, lng: 0.688 },
  { name: "Tonbridge", launch: false, lat: 51.195, lng: 0.275 },
  { name: "West Malling", launch: false, lat: 51.292, lng: 0.409 },
  { name: "Whitstable", launch: false, lat: 51.361, lng: 1.026 },
];

export function townByName(name: string): Town | undefined {
  return TOWNS.find((town) => town.name.toLowerCase() === name.toLowerCase());
}

export function milesBetween(a: Town, b: Town): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
