"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

export default function ShopSelect({ shops, current }: { shops: { id: string; name: string }[]; current: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <select
      value={current}
      style={{ width: "auto", minWidth: 200, fontWeight: 600 }}
      onChange={(e) => {
        const p = new URLSearchParams(sp.toString());
        p.set("dokon", e.target.value);
        router.push(`${pathname}?${p.toString()}`);
      }}
    >
      {shops.map((s) => (
        <option key={s.id} value={s.id}>
          🏪 {s.name}
        </option>
      ))}
    </select>
  );
}
