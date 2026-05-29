import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-20 text-center">
      <h1 className="text-3xl font-bold">404</h1>
      <p className="mt-2 text-[var(--color-muted)]">
        पृष्ठ नहीं मिला / Page not found
      </p>
      <Link
        href="/hi"
        className="inline-block mt-6 text-[var(--color-accent)] underline"
      >
        होम / Home
      </Link>
    </div>
  );
}
