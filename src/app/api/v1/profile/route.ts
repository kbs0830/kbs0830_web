import { apiJson, apiProfile } from "@/features/developers/lib/public-api";


export function GET() {
  return apiJson(apiProfile());
}
