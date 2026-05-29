import { redirect } from "next/navigation";
import { Sidebar } from "@/components/admin/Sidebar";
import { getSessionUser } from "@/lib/auth/session";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");

  return (
    <div className="flex min-h-screen">
      <Sidebar user={user} />
      <div className="flex-1 min-w-0">
        <div className="px-6 py-6 max-w-6xl mx-auto">{children}</div>
      </div>
    </div>
  );
}
