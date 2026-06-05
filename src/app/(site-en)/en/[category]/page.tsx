import { CategoryView, categoryMetadata } from "@/components/site/CategoryView";
import { CATEGORY_IDS } from "@/lib/types";

export async function generateStaticParams() {
  return CATEGORY_IDS.map((category) => ({ category }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  return categoryMetadata("en", category);
}

export default async function EnglishCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  return <CategoryView locale="en" category={category} />;
}
