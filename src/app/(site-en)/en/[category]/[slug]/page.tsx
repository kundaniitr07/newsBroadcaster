import { ArticleView, articleMetadata } from "@/components/site/ArticleView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;
  return articleMetadata("en", category, slug);
}

export default async function EnglishArticlePage({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;
  return <ArticleView locale="en" category={category} slug={slug} />;
}
