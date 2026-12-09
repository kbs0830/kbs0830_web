import { getAllPosts } from "@/features/blog/lib/blog";
import { apiJson, apiPost } from "@/features/developers/lib/public-api";


export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const post = apiPost((await params).slug);
  return post ? apiJson(post) : apiJson({ error: "not found" }, 404);
}
