import type { Provider } from "./directory";

export type Point = { latitude: number; longitude: number };
export const initialFilters = {
  price: 0,
  language: "",
  hours: "",
  radius: 0,
  sort: "nearest",
  saved: false,
};
export type Filters = typeof initialFilters;

export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((a.latitude - b.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((a.longitude - b.longitude) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function km(p: Provider, origin: Point | null) {
  return origin && p.latitude != null && p.longitude != null
    ? distance(origin, { latitude: p.latitude, longitude: p.longitude })
    : null;
}
export function matchesHours(p: Provider, value: string, now: Date) {
  if (!value) return true;
  const minute = (now.getUTCHours() * 60 + now.getUTCMinutes() + 330) % 1440;
  const [start, end] =
    value === "now"
      ? [minute, minute + 1]
      : value === "morning"
        ? [0, 720]
        : value === "afternoon"
          ? [720, 1020]
          : [1020, 1440];
  return p.windows.some(([a, b]) => a < end && b > start);
}
export function refine(
  items: Provider[],
  filters: Filters,
  origin: Point | null,
  saved: number[],
  now: Date,
) {
  const fee = (p: Provider) => p.fee ?? p.demo_fee ?? Infinity;
  const range = (p: Provider) => km(p, origin) ?? Infinity;
  return items
    .filter(
      (p) =>
        (!filters.price || fee(p) <= filters.price) &&
        (!filters.radius || range(p) <= filters.radius) &&
        (!filters.language || p.languages.includes(filters.language)) &&
        (!filters.saved || saved.includes(p.id)) &&
        matchesHours(p, filters.hours, now),
    )
    .sort(
      (a, b) =>
        Number(a.sample) - Number(b.sample) ||
        (filters.sort === "price"
          ? fee(a) - fee(b)
          : filters.sort === "name"
            ? a.name[1].localeCompare(b.name[1])
            : range(a) - range(b)) ||
        a.id - b.id,
    );
}
export function mapUrl(p: Provider, directions = false) {
  const target = encodeURIComponent(p.address ?? "");
  return directions
    ? "https://www.google.com/maps/dir/?api=1&destination=" + target
    : "https://www.google.com/maps/search/?api=1&query=" + target;
}
