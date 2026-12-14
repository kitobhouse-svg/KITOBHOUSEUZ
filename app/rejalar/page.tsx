import { PlansView, type PlansSearch } from "./_ui";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<PlansSearch> }) {
  const sp = await searchParams;
  return (
    <PlansView
      dir={null}
      sp={sp}
      path="/rejalar"
      active="rejalar"
      title="🗓 Rejalar"
      sub="Uch yo'nalish rejalari bir joyda. Reja qo'shing, bajarilganini ✓ bilan belgilang."
    />
  );
}
