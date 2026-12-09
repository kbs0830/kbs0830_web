import { projects } from "@/features/projects/lib/projects";
import { apiJson, apiProject } from "@/features/developers/lib/public-api";


export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const project = apiProject((await params).slug);
  return project ? apiJson(project) : apiJson({ error: "not found" }, 404);
}
