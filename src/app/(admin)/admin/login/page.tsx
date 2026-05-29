import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/LoginForm";
import { getSessionUser } from "@/lib/auth/session";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect("/admin");

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-white p-6 rounded shadow-sm border border-[var(--color-border)]">
        <div className="mb-6 text-center">
          <div className="inline-block bg-[var(--color-accent)] text-white px-3 py-1 text-lg font-bold mb-2">
            GS
          </div>
          <h1 className="text-xl font-bold">Admin sign in</h1>
          <p className="text-sm text-[var(--color-muted)] mt-1">
            Gram Samachar content management
          </p>
        </div>
        <LoginForm />
        <p className="mt-6 text-xs text-[var(--color-muted)] text-center">
          Default seed users: admin / editor / author / reviewer
          <br />
          (password = username + 123)
        </p>
      </div>
    </div>
  );
}
