import type { FaqItem } from "@/shared/registry/faq-sources";

export const JPY_FAQ: FaqItem[] = [
  {
    q: "日幣換匯哪一家銀行最划算？",
    a: "輸入要換的台幣，工具會比較台灣銀行、玉山、兆豐、永豐、華南今天公告的日幣牌價（現鈔／帳戶），算出各家能換到多少日圓，換到最多的排在最上面。五家都有日圓現鈔牌價（華南官網的牌價資料有「日圓現鈔」買入、賣出）。",
    qJa: "日本円への両替は、どの銀行がお得？",
    aJa: "両替したい台湾ドルを入力すると、台湾銀行・玉山・兆豊・永豊・華南が今日公表している日本円レート（現金・即期）を比べ、それぞれ受け取れる円の金額を計算します。いちばん多く受け取れる銀行が一番上に並びます。5行とも日本円の現金レートがあります（華南の公式レートデータにも「日圓現鈔」の買値・売値があります）。",
  },
  {
    q: "日幣牌價多久更新一次？",
    a: "每 10 分鐘更新一次；哪一家當下抓不到，就不顯示那一家。實際換匯以銀行櫃台、網銀當下的價格為準。",
    qJa: "日本円のレートはどのくらいの頻度で更新されますか？",
    aJa: "10分ごとに更新されます。その時点で取得できなかった銀行は表示しません。実際の両替は、銀行の窓口やネットバンキングのその時点のレートが適用されます。",
  },
  {
    q: "這裡的牌價是買入還是賣出？",
    a: "是銀行公告的「本行賣出」價，也就是你拿台幣跟銀行買日幣的價格。走勢圖用的是 Yahoo Finance 的市場中價，用來判斷現在算便宜還是貴，不是銀行牌價。回台灣把剩下的日幣換回台幣，銀行用的是較低的「買入」價，所以來回換會有價差。",
    qEn: "Is this the bank's buy or sell rate?",
    aEn: "This is the bank's \"selling\" rate: the price you pay when buying yen from the bank with NT$. The chart uses Yahoo Finance's market mid-rate to show whether yen is relatively cheap or expensive, not the bank's rate. When you exchange leftover yen back to NT$ in Taiwan, the bank uses its lower \"buying\" rate, so you lose the spread on a round trip.",
    qJa: "ここのレートは、買いレートですか、売りレートですか？",
    aJa: "銀行が公表している「売りレート」で、台湾ドルで銀行から日本円を買うときのレートです。推移のグラフは Yahoo Finance の市場の仲値で、いまが円安か円高かを見る目安です（銀行のレートではありません）。余った円を台湾ドルに戻すときは銀行の低めの「買いレート」が適用されるため、往復すると差額の分だけ目減りします。",
  },
  {
    q: "為什麼沒有國泰、中信、台新、富邦？",
    a: "這幾家的牌價是網頁用 JavaScript 算出來的，或有防爬機制，目前沒有找到穩定的資料來源，所以沒放。",
    qJa: "国泰・中信・台新・富邦が載っていないのはなぜですか？",
    aJa: "これらの銀行はレートを JavaScript で計算していたり、スクレイピングを防ぐ仕組みがあったりして、安定して取得できる情報源が見つからなかったため、載せていません。",
  },
  {
    q: "1000 日幣等於多少台幣？",
    a: "頁面上方的「常用金額對照表」用現在的銀行現鈔賣出牌價，列出 ¥100、500、1,000、3,000、5,000、10,000、30,000、50,000、100,000 各要多少台幣，可以切換成台幣換日幣；數字旁寫明用的是哪一家、哪一種牌價與更新時間。這是你向銀行買日幣的價格，不是網路上看到的市場中價，實際以銀行當下為準。",
    qJa: "1000円は台湾ドルでいくらですか？",
    aJa: "ページ上部の「よく使う金額の早見表」に、現在の銀行の現金売りレートで100円・500円・1,000円・3,000円・5,000円・1万円・3万円・5万円・10万円が台湾ドルでいくらになるかを一覧で表示します。台湾ドルから円への換算にも切り替えられ、使っている銀行・レートの種類・更新時刻も添えています。台湾ドルで銀行から円を買うときの価格で、ネットで見かける市場の仲値ではありません。実際のレートはその時点の銀行が優先されます。",
    qEn: "How much is ¥1,000 in Taiwan dollars?",
    aEn: "The quick-amount table near the top lists what ¥100, 500, 1,000, 3,000, 5,000, 10,000, 30,000, 50,000 and 100,000 cost in NT$ at the bank's current cash selling rate, and can be switched to NT$ into yen. The bank, rate type and update time are shown beside the numbers. This is the price you pay the bank for yen, not the mid-market rate you see online, and the bank's actual rate at that moment applies.",
  },
  {
    q: "日圓速算卡的匯率是哪來的？",
    a: "取台灣銀行、玉山、兆豐、永豐、華南 5 家現金賣出價裡最低的那一家，跟日幣換匯比價是同一份資料。",
  },
  {
    q: "速算卡可以做什麼？",
    a: "把今天最優惠的匯率做成手機桌布：日圓標價換台幣、台幣換日圓的對照表，下載 PNG，在日本逛街不用一直開計算機。",
  },
  {
    q: "存下來的圖卡匯率會更新嗎？",
    a: "不會，存下來之後匯率就固定了，出發前一天重新做一張比較準。實際換匯、刷卡的價格以當下為準。",
  },
  {
    q: "圖卡會上傳到伺服器嗎？",
    a: "不會，圖卡在你的瀏覽器裡畫成 PNG。",
  },
];
