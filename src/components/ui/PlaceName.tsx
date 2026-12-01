import { Fragment } from "react";

// 航班表的城市名（/airports、/airports/khh 共用，2026-12-02）：320px 時表格自動排版把城市名擠到剩一個字寬，
// 「名古／屋」「札幌／新千／歲」。外層 td 加 break-keep（詞中間不斷），這裡在「/」後面留 <wbr>，
// 長的「札幌/新千歲」「首爾/仁川」只會在斜線後面折成兩行。
// 有假名的（福岡國內線沒對應到、原樣顯示的日文）不要 break-keep，不然一整串不能斷、把表格撐寬——用 keepClass 判斷
export const placeKeepClass = (place: string) => (/[\u3040-\u30ff]/.test(place) ? "" : "break-keep");

export default function PlaceName({ place }: { place: string }) {
  const parts = place.split("/");
  return parts.map((p, i) => (
    <Fragment key={i}>
      {i > 0 && (
        <>
          /<wbr />
        </>
      )}
      {p}
    </Fragment>
  ));
}
