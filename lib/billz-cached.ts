// Billz hisobotlarini 10 daqiqa keshlaymiz: sahifa tez ochiladi, Billz'ga ortiqcha so'rov ketmaydi.
// React cache() bir sahifa ichida bir xil so'rovni bir marta bajaradi.
import { cache } from "react";
import { unstable_cache } from "next/cache";
import * as b from "./billz";

const TTL = 600;
function wrap<A extends unknown[], R>(fn: (...a: A) => Promise<R>, key: string, ttl = TTL) {
  return cache(unstable_cache(fn, ["billz", key, "v2"], { revalidate: ttl }));
}

export const shops = wrap(() => b.getShops(true), "shops");
export const general = wrap(b.getGeneral, "general");
export const transactions = wrap(b.getTransactions, "txns");
export const productSales = wrap(async (shopId: string, start: string, end: string) => (await b.getProductSales(shopId, start, end)).products, "products");
export const sellers = wrap(b.getSellers, "sellers");
export const stock = wrap(b.getStock, "stock");

// Bugungi kun uchun: 1 daqiqalik kesh, kassadagi yangi cheklar tez ko'rinsin.
export const transactionsLive = wrap(b.getTransactions, "txns-live", 60);
export const generalLive = wrap(b.getGeneral, "general-live", 60);

/** Davr bugun bilan tugasa, 1 daqiqalik keshdan olamiz (bugungi cheklar kechikmasin). */
export function generalFor(today: string) {
  return (shopId: string, start: string, end: string, d: b.Detalization) => (end >= today ? generalLive : general)(shopId, start, end, d);
}
export function transactionsFor(today: string) {
  return (shopId: string, start: string, end: string) => (end >= today ? transactionsLive : transactions)(shopId, start, end);
}
