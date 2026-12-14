// 日本地圖（JapanMap 實際形狀／JapanTileMap 方塊）共用的 props：兩種圖可以互換，呼叫端只準備一份 cells。

export interface JapanMapCell {
  /** 填色（CSS 顏色，可以是 color-mix(var(--accent) …)） */
  fill: string;
  /** 讀屏與滑鼠提示的完整說明（例：「福岡縣：台灣人 13.9 萬人泊，占外國人 24.4%」） */
  tip: string;
  /** 填色夠深、方塊地圖上的字要用淺色 */
  dark?: boolean;
  /** 淡化（例：統計誤差大的估計值）；仍然可以點 */
  dim?: boolean;
  /** 沒有資料：灰色、不能點、鍵盤跳過 */
  nodata?: boolean;
}

export interface JapanMapProps {
  /** key＝JIS 代碼 "01"～"47" */
  cells: Record<string, JapanMapCell>;
  sel: string | null;
  onSelect: (code: string) => void;
  ariaLabel: string;
  /** 鍵盤操作說明（對焦在地圖上時顯示，也是讀屏的描述） */
  kbdHint?: string;
  className?: string;
}
