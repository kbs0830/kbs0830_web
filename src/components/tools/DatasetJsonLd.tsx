import JsonLd from "@/components/ui/JsonLd";
import { datasetLd } from "@/lib/site/dataset-ld";
import type { Locale } from "@/lib/i18n/config";

// 開放資料頁的 Dataset 結構化資料（Google 資料集搜尋用）。欄位與說明見 lib/site/dataset-ld.ts
export default function DatasetJsonLd({ tool, locale = "zh-Hant" }: { tool: Parameters<typeof datasetLd>[0]; locale?: Locale }) {
  return <JsonLd data={datasetLd(tool, locale)} />;
}
