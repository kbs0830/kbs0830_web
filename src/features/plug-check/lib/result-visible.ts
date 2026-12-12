// 點電器後，結果在按鈕上方：判斷結果區塊是不是完整落在畫面內（扣掉頂端固定導覽列）。不在就要捲回來。
export function resultOutOfView(rect: { top: number; bottom: number }, viewportHeight: number, topInset = 80): boolean {
  return rect.top < topInset || rect.bottom > viewportHeight;
}
