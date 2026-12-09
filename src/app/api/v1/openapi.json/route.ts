import { apiJson } from "@/features/developers/lib/public-api";
import { openapi } from "@/features/developers/lib/openapi";

// OpenAPI 3.1 規格（TODO A10）；內容在 features/developers/lib/openapi.ts

export function GET() {
  return apiJson(openapi);
}
