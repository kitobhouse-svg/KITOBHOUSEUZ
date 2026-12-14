import { PlansView, type PlansSearch } from "@/app/rejalar/_ui";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<PlansSearch> }) {
  const sp = await searchParams;
  return (
    <PlansView
      dir="blog"
      area="instagram"
      sp={sp}
      path="/blog/instagram"
      active="blog-instagram"
      title="📸 Instagram (blog)"
      sub="Shaxsiy brend blogi. Kitob House sahifasi SMM'dan alohida yuritiladi."
      showTabs={false}
    />
  );
}
