import { redirect } from "next/navigation";

// Old placeholder URL: the buyer invoices page now lives at /my/invoices.
export default function Page() {
  redirect("/my/invoices");
}
