/** "150 000", "150000", "1.500.000", "1,5 mln", "150 ming" kabi yozuvlarni so'mga aylantiradi. */
export function parseAmount(raw: string): number {
  const s = raw.toLowerCase().replace(/so'?m|сум/g, "").trim();
  const mult = /mln|million|млн/.test(s) ? 1_000_000 : /ming|k\b|тыс/.test(s) ? 1_000 : 1;
  let d = s.replace(/[^\d.,]/g, "");
  const seps = (d.match(/[.,]/g) ?? []).length;
  // Bir nechta ajratgich yoki "1.500" kabi uch xonali dum: minglik ajratgich deb olamiz.
  if (seps > 1 || (seps === 1 && mult === 1 && /[.,]\d{3}$/.test(d))) d = d.replace(/[.,]/g, "");
  return Number(d.replace(",", ".")) * mult;
}
