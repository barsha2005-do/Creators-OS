import { redirect } from "next/navigation";
import { homeFor } from "@/lib/home";
import { requireSession } from "@/lib/session";

export default async function IndexPage() {
  redirect(homeFor(await requireSession()));
}
