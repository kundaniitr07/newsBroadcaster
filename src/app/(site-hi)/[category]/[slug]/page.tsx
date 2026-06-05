import { ArticleView, articleMetadata } from "@/components/site/ArticleView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;
  return articleMetadata("hi", category, slug);
}

export default async function HindiArticlePage({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;
  return <ArticleView locale="hi" category={category} slug={slug} />;
}
