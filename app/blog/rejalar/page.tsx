import { PlansView, type PlansSearch } from "@/app/rejalar/_ui";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<PlansSearch> }) {
  const sp = await searchParams;
  return <PlansView dir="blog" sp={sp} path="/blog/rejalar" active="blog-rejalar" title="🎥 Blog: rejalar" sub="YouTube va Instagram blog maqsadlari." />;
}
