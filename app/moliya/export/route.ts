import { currentUser } from "@/lib/staff";
import { getFinance } from "@/lib/personal";
import { getAccounts, isDate } from "@/lib/finance";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => {
  const s = String(v ?? "");
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(req: Request) {
  if ((await currentUser())?.role !== "owner") return new Response("Ruxsat yo'q", { status: 403 });
  const u = new URL(req.url);
  const from = u.searchParams.get("from");
  const to = u.searchParams.get("to");
  const [entries, accounts] = await Promise.all([getFinance(isDate(from) ? from : null, isDate(to) ? to : null), getAccounts(true)]);
  const acc = new Map(accounts.map((a) => [a.id, a]));
  const rows = [["Sana", "Turi", "Summa", "Valyuta", "Toifa", "Hisob", "Izoh", "Manba"]];
  for (const e of entries.slice().sort((a, b) => a.entry_date.localeCompare(b.entry_date) || a.id - b.id)) {
    const a = e.account_id ? acc.get(e.account_id) : undefined;
    rows.push([e.entry_date, e.type, String(e.amount), a?.currency ?? "UZS", e.category, a?.name ?? "", e.note ?? "", e.source ?? ""]);
  }
  const csv = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
  const name = `moliya_${isDate(from) ? from : "boshidan"}_${isDate(to) ? to : "bugungacha"}.csv`;
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
}
