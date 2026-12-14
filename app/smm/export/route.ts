import { NextResponse } from "next/server";
import { getChecklist, getContent, getMetrics, getObjections, getProject, getTasks, getWeekNotes } from "@/lib/smm";

export const dynamic = "force-dynamic";

// SMM ma'lumotining zaxira nusxasi (parol bilan kirilgan foydalanuvchi uchun, middleware himoyalaydi).
export async function GET() {
  const [project, metrics, checklist, tasks, weeks, content, objections] = await Promise.all([
    getProject(),
    getMetrics(),
    getChecklist(),
    getTasks(),
    getWeekNotes(),
    getContent(),
    getObjections(),
  ]);
  const body = JSON.stringify({ exported_at: new Date().toISOString(), project, metrics, checklist, tasks, weeks, content, objections }, null, 2);
  return new NextResponse(body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="smm-${new Date().toISOString().slice(0, 10)}.json"`,
      "cache-control": "no-store",
    },
  });
}
