import { LandingSections } from '@/components/home/sections';
import { getPublicTemplateCatalog } from '@/server/template-catalog';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { templates, categories } = await getPublicTemplateCatalog();
  return <LandingSections templates={templates} categories={categories} />;
}
