import type { Metadata } from "next";
import "../globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { fontClasses } from "@/components/site/SiteFonts";
import { getDictionary } from "@/lib/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary("hi");
  return {
    title: { default: dict.siteName, template: `%s — ${dict.siteName}` },
    description: dict.tagline,
  };
}

export default async function HindiSiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const dict = await getDictionary("hi");
  return (
    <html lang="hi" className={fontClasses}>
      <body className="min-h-screen flex flex-col bg-[var(--color-background)] text-[var(--color-foreground)]">
        <Header locale="hi" dict={dict} />
        <main className="flex-1">{children}</main>
        <Footer locale="hi" dict={dict} />
      </body>
    </html>
  );
}
