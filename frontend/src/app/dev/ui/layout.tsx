import { notFound } from "next/navigation";

/** Component showcase: development only. */
export default function DevUiLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}
