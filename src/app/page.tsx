import { redirect } from "next/navigation";
import { DEFAULT_REALM } from "@/lib/server/config";

export default function Home() {
  redirect(`/${encodeURIComponent(DEFAULT_REALM)}/clients`);
}
