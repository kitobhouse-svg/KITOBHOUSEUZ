import { PlansView, type PlansSearch } from "@/app/rejalar/_ui";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<PlansSearch> }) {
  const sp = await searchParams;
  return <PlansView dir="shaxsiy" sp={sp} path="/shaxsiy/rejalar" active="shaxsiy-rejalar" title="🗓 Shaxsiy rejalar" sub="Shaxsiy rejalaringiz. Reja qo'shing, bajarilganini ✓ bilan belgilang." />;
}
