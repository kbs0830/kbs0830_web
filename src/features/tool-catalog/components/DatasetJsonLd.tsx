import JsonLd from "@/shared/ui/JsonLd";
import { datasetLd } from "@/features/tool-catalog/lib/dataset-ld";
import type { Locale } from "@/shared/i18n/config";

// 開放資料頁的 Dataset 結構化資料（Google 資料集搜尋用）。欄位與說明見 features/tool-catalog/lib/dataset-ld.ts
export default function DatasetJsonLd({ tool, locale = "zh-Hant" }: { tool: Parameters<typeof datasetLd>[0]; locale?: Locale }) {
  return <JsonLd data={datasetLd(tool, locale)} />;
}
