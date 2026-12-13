"use client";
import { useFormStatus } from "react-dom";

export default function SubmitButton({ children, pending, className }: { children: React.ReactNode; pending: string; className?: string }) {
  const { pending: p } = useFormStatus();
  return (
    <button type="submit" disabled={p} className={className} aria-busy={p}>
      {p ? pending : children}
    </button>
  );
}
