import Link from "next/link";
import { logoutAction } from "@/lib/auth/actions";
import type { SessionUser } from "@/lib/auth/session";

interface Props {
  user: SessionUser;
}

export function Sidebar({ user }: Props) {
  return (
    <aside className="w-60 bg-white border-r border-[var(--color-border)] flex flex-col min-h-screen">
      <div className="px-4 py-4 border-b border-[var(--color-border)]">
        <Link href="/admin" className="flex items-center gap-2 hover:no-underline">
          <span className="inline-block bg-[var(--color-accent)] text-white px-2 py-1 text-sm font-bold">
            GS
          </span>
          <span className="font-bold">Admin</span>
        </Link>
      </div>

      <nav className="flex-1 px-2 py-3 text-sm">
        <SidebarLink href="/admin">Dashboard</SidebarLink>
        <SidebarLink href="/admin/articles">Articles</SidebarLink>
        <SidebarLink href="/admin/articles/new">+ New article</SidebarLink>
        <SidebarLink href="/admin/articles/scrape">+ Scrape URL</SidebarLink>
        <SidebarLink href="/admin/review">Review queue</SidebarLink>
        {(user.role === "admin" || user.role === "editor") && (
          <SidebarLink href="/admin/sources">Sources (RSS)</SidebarLink>
        )}
      </nav>

      <div className="border-t border-[var(--color-border)] px-4 py-3 text-sm">
        <div className="text-[var(--color-foreground)] font-medium">{user.name}</div>
        <div className="text-[var(--color-muted)] text-xs">
          {user.username} · {user.role}
        </div>
        <form action={logoutAction} className="mt-3">
          <button
            type="submit"
            className="w-full text-left px-3 py-1.5 rounded hover:bg-[var(--color-surface)] text-[var(--color-accent)]"
          >
            Sign out
          </button>
        </form>
        <Link
          href="/hi"
          target="_blank"
          className="block mt-1 px-3 py-1.5 rounded hover:bg-[var(--color-surface)] text-[var(--color-muted)] text-xs"
        >
          View public site →
        </Link>
      </div>
    </aside>
  );
}

function SidebarLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="block px-3 py-1.5 rounded hover:bg-[var(--color-surface)]"
    >
      {children}
    </Link>
  );
}
