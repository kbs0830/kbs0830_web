import type { FaqItem } from "@/shared/registry/faq-sources";
import { SKI_RESORTS, type SkiResort } from "@/features/ski-weather/lib/ski-resorts";

// 滑雪場天氣頁的常見問答（FAQPage JSON-LD 用）。只寫頁面上本來就有、且不隨日期變的事實；數字（海拔、雪季）取自 ski-resorts.ts 同一份。
// 總覽頁的問答在 tool-faq.ts 的 TOOL_FAQ["ski-weather"]（llms.txt、Markdown 版讀得到），這裡是每個雪場頁自己的。

const OPEN_METEO = { label: "Open-Meteo", url: "https://open-meteo.com/en/docs" };

export function skiResortFaq(r: SkiResort): FaqItem[] {
  const items: FaqItem[] = [
    {
      q: `${r.zh}現在幾度？是山上還是市區的天氣？`,
      qEn: `What is the temperature in ${r.en} right now, on the mountain or in town?`,
      a: `這頁顯示的是山上的氣溫，不是市區：用 ${r.point.zh}（座標約北緯 ${r.lat}°、東經 ${r.lon}°）去抓 Open-Meteo 的預報模式，每 30 分鐘更新。雪場高處與低處差可達好幾度，這不是雪場官方的測站。`,
      aEn: `It is the temperature on the mountain, not in town: ${r.point.en} (about ${r.lat}°N, ${r.lon}°E), taken from the Open-Meteo forecast model and refreshed every 30 minutes. The top and bottom of a resort can differ by several degrees, and this is not an official resort station.`,
      source: OPEN_METEO,
    },
    {
      q: `${r.zh}滑雪季是幾月到幾月？`,
      qEn: `When is the ski season in ${r.en}?`,
      a: `一般年份大約是：${r.season.zh}。這是大約範圍，不是今年的開放日；今年哪天開、哪些雪道開放，請以${r.official.label.zh}公告為準。`,
      aEn: `In a typical year: ${r.season.en}. This is a rough range, not this year's opening date; check the ${r.official.label.en} for the actual dates and open runs.`,
      source: { label: r.official.label.zh, labelEn: r.official.label.en, url: r.official.url },
    },
    {
      q: `從台灣怎麼去${r.zh}滑雪？`,
      qEn: `How do I get to ${r.en} from Taiwan?`,
      a: r.transfer.zh,
      aEn: r.transfer.en,
    },
    {
      q: `${r.zh}的降雪量預報準嗎？`,
      qEn: `How accurate is the ${r.en} snowfall forecast?`,
      a: "降雪量是 Open-Meteo 的模式預報（降水量換算成雪），山區的誤差比平地大，也不是現場的積雪深度。要看哪些雪道可以滑、現場雪況，請看雪場官網的雪況公告。",
      aEn: "The snowfall figure is a model forecast from Open-Meteo (precipitation converted to snow). Errors are larger in the mountains, and it is not the snow depth on the ground. For open runs and on-site conditions, use the resort's own snow report.",
      source: OPEN_METEO,
    },
  ];
  if (r.id === "zao") {
    items.push({
      q: "藏王樹冰幾月看得到？",
      qEn: "When can you see the snow monsters at Zao?",
      a: "樹冰（霧冰）一般 12 月下旬開始成形，1 月下旬到 2 月中旬最完整，3 月起逐漸變少；每年狀況不同，是否能搭纜車上去看，請以纜車與藏王溫泉官方公告為準。",
      aEn: "The snow monsters (juhyo) usually start forming in late December, are at their fullest from late January to mid-February, and fade from March. It varies each year, so check the official ropeway and Zao Onsen notices before you go.",
      source: { label: "藏王溫泉官方網站", labelEn: "Zao Onsen official site", url: r.official.url },
    });
  }
  return items;
}

/** 總覽頁的問答（併進 TOOL_FAQ["ski-weather"]） */
export function skiOverviewFaq(): FaqItem[] {
  const names = SKI_RESORTS.map((r) => r.zh).join("、");
  const namesEn = SKI_RESORTS.map((r) => r.en).join(", ");
  return [
    {
      q: "日本滑雪場現在的天氣、降雪去哪看？",
      qEn: "Where can I see the current weather and snowfall for Japanese ski resorts?",
      a: `這頁列出${names}四個雪場現在的山上氣溫，以及今天起 3 天的降雪預報（cm），每個雪場另有自己的一頁，附穿著建議、雪季與從台灣去的交通。資料來自 Open-Meteo，每 30 分鐘更新。`,
      aEn: `This page lists the current mountain temperature and the next 3 days' snowfall forecast (cm) for ${namesEn}. Each resort has its own page with what to wear, the season and how to get there from Taiwan. Data comes from Open-Meteo and is refreshed every 30 minutes.`,
      source: OPEN_METEO,
    },
    {
      q: "這裡的氣溫是山上還是市區？",
      qEn: "Is the temperature here on the mountain or in town?",
      a: "是山上：每個雪場用雪場一帶的座標，加上山腰的取樣海拔（750～1,400 公尺）去算，每頁都寫了座標與海拔。它是預報模式的數字，不是雪場官方的測站，也不是現場實測。",
      aEn: "On the mountain: each resort uses coordinates around the ski area plus a mid-mountain sampling elevation (roughly 750 to 1,400 meters), and every page states both. It is a forecast-model value, not an official resort station or an on-site measurement.",
      source: OPEN_METEO,
    },
    {
      q: "日本滑雪季大約幾月到幾月？",
      qEn: "When is the ski season in Japan?",
      a: "大約 12 月到 3 月是主要雪季；北海道（二世谷）、長野（白馬）開得早、關得晚，11 月下旬到 5 月上旬都可能有雪道，輕井澤雪量少、開放期較短。每個雪場今年的開放日以各自官網為準。",
      aEn: "December to March is the main season. Hokkaido (Niseko) and Nagano (Hakuba) open earlier and close later, with runs possible from late November to early May; Karuizawa gets little snow and has a shorter season. Check each resort's official site for this year's dates.",
    },
  ];
}
