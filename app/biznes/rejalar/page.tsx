import { PlansView, type PlansSearch } from "@/app/rejalar/_ui";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<PlansSearch> }) {
  const sp = await searchParams;
  return <PlansView dir="biznes" sp={sp} path="/biznes/rejalar" active="biznes-rejalar" title="💼 Biznes: rejalar" sub="Kitob House, Uzum va ulgurji savdo maqsadlari." />;
}
