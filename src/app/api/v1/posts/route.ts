import { apiJson, apiPosts } from "@/features/developers/lib/public-api";

// 全部文章（不含全文，全文在 /api/v1/posts/{slug}）

export function GET() {
  return apiJson({ posts: apiPosts() });
}
