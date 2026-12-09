import { apiJson, apiNow } from "@/features/developers/lib/public-api";


export function GET() {
  return apiJson(apiNow());
}
