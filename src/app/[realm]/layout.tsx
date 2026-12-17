import { AdminShell } from "@/components/AdminShell";

export default async function RealmLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ realm: string }>;
}) {
  const { realm } = await params;
  return <AdminShell realm={decodeURIComponent(realm)}>{children}</AdminShell>;
}
