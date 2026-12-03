import MethodNote from "@/components/transport/MethodNote";

// 台鐵頁底的「怎麼算的・資料出處」（2026-12-03：從兩個 page.tsx 搬出來，中英共用一個檔；內容沒有改，只是收進 <MethodNote> 預設收起，頁長少約 3 屏）。
// 每一段是一個分頁的資料出處與算法：交會、即時誤點、車次、注音略號、車種。
export default function TraNotes({ en }: { en: boolean }) {
  return (
    <MethodNote summary={en ? "How it is worked out · data sources" : "怎麼算的・資料出處"}>
      {en ? (
        <>
        <p className="text-(--text)">Crossings</p>
        <p>
          The timetable is the <a href="https://data.gov.tw/dataset/6138" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA railway timetable</a> on data.gov.tw (Taiwan Railway Corporation, Open Government Data License v1.0, no API key): one JSON file a day with the scheduled arrival and departure of every train at every stop plus its class code, published about 60 days ahead.
          My server fetches it and works out the crossings there, so only the result reaches your phone (the file is about 2 MB). If TRA cannot be reached, the last successful copy is used, and the result shows the timetable date and the file’s update time.
          Class codes follow the CarClass table in TRA’s timetable developer manual. The manual only writes abbreviations such as <span lang="zh-Hant">“自強(太,障)”</span> and <span lang="zh-Hant">“自強(普,障)”</span>; reading <span lang="zh-Hant">太</span> as Taroko and <span lang="zh-Hant">普</span> as Puyuma is my own interpretation. Codes the manual lacks (currently 110K) are shown as “Code 110K” rather than guessed.
        </p>
        <p>
          <strong>Mileage is not estimated.</strong> It comes from <a href="https://data.gov.tw/dataset/6999" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA railway mileage</a> (official kilometre figures for each station on each line, same agency and licence); station names and codes come from the <a href="https://data.gov.tw/dataset/33425" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA station basic data set</a>.
          The timetable only lists stops, so the time a train passes a station in between is my interpolation by mileage (assuming constant speed between two stops).
        </p>
        <p>
          <strong>Coverage:</strong> the Western Trunk (including the Mountain Line, Coast Line and Chengzhui Line), the Eastern Trunk (Yilan, North-link and Taitung lines), the South-link Line, and the passenger branches Neiwan, Liujia, Pingxi, Shen’ao, Jiji, Shalun and Suaoxin–Su’ao. Freight, depot sidings and the old Mountain Line are not included. The Mountain and Coast lines are told apart with each train’s “via” field in the data.
        </p>
        <p>
          <strong>How it works:</strong> two opposite-direction trains cross when they are at the same point on the same stretch of track (being at the same station at the same time also counts as crossing there). Same-direction trains overtake when their departure order at two neighbouring stations swaps; if the front train is still in the station when the rear one arrives it is recorded at that station, otherwise between the two stations (an inference from the order, since a real overtake happens at a station, so read it as “nearby”).
          On single track (the branches above, plus Fangliao–Taitung on the South-link Line, which I treat as single track because the <a href="https://zh.wikipedia.org/wiki/南迴鐵路雙軌化暨提升為快鐵計畫" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Chinese Wikipedia article on the South-link double-tracking plan</a> says most of it is still single) trains can only meet at stations, so only stations are reported. I have no section-by-section data for the remaining single-track stretches of the east coast lines, so a crossing shown “between” two stations there most likely happens at one of them.
        </p>
        <p>
          <strong>Limits:</strong> other dates use the schedule only (a train today gets TDX live delays, see Live delays below), so extra trains and holiday extras that are not in the file are not reflected. Trains that run past midnight from the previous day are approximated with a copy of the same timetable and marked as such. For your trip, use the TRA website.
        </p>
        <p className="text-(--text)">Live delays</p>
        <p>
          Live data comes from the <a href="https://tdx.transportdata.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Ministry of Transportation and Communications TDX transport data service</a> (TRA live train board, v3/Rail/TRA/TrainLiveBoard): for every train running, the station it is at or just left, its status and its delay in minutes, refreshed about every 60 seconds at the source.
          TDX allows my key only 5 calls a minute, so only my server fetches it and caches it for 3 minutes: at most 1 call every 3 minutes for the whole site, however many people have the page open. Your browser never contacts TDX. If TDX cannot be reached the last copy is used, and data older than 10 minutes is dropped in favour of the schedule.
          I could not find TDX&apos;s licence text for reuse, so I do not rewrite the data, I only credit the source and show the data time.
        </p>
        <p>
          <strong>How the estimate works</strong>: estimated time = scheduled time + the train&apos;s current delay, added from the station it is at onward; stations already passed keep the schedule. It assumes the delay neither shrinks nor grows, so it is an estimate: a driver catching up, timetable changes or further delays are not reflected.
          Crossings use the same idea: for a train today, the train and the opposing and same-direction trains along the line each get their own delay before crossings are computed; trains not on the live board (not departed, missing data) use the schedule and the page says so.
          The station board does not call TDX&apos;s station board API; it is worked out from the same network-wide data plus today&apos;s timetable (TDX&apos;s quota is too small for a second API).
        </p>
        <p className="text-(--text)">Train numbers</p>
        <p>
          The rules are the numbering principles for the renumbering of 28 September 2011. I found two kinds of public sources: a compilation posted on PTT RailTimes in August 2011 (a forum post, <strong>not an official TRA document</strong>) and Wikipedia articles on <a href="https://zh.wikipedia.org/wiki/自強號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Tze-Chiang</a> and <a href="https://zh.wikipedia.org/wiki/莒光號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Chu-Kuang</a> (regular trains have 3 digits, irregular ones 4 digits with a leading 5) plus the <a href="https://taiwanrailwiki.miraheze.org/wiki/附件:臺鐵區間車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Taiwan Railway Wiki</a> (local trains are numbered by region; a train crossing regions takes the region it covers more of). The articles’ real examples (Nos. 1006, 1038 and 3005 are Fast Local; 3132 is Local) agree with the rules. The sources are in Chinese.
        </p>
        <p>
          The tool only applies those rules and <strong>does not read the timetable</strong>, so it cannot know whether a train runs today or was renumbered at a timetable change. Blocks the 2011 plan does not list (for example 4-digit numbers starting with 6) are reported as such rather than guessed. For your trip, use the timetable on the <a href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA website</a>.
        </p>
        <p className="text-(--text)">Station codes</p>
        <p>
          The “Guoyin” telegraph code is a TRA-only code that uses Bopomofo (Zhuyin) symbols, devised to replace the Japanese-era kana code so that staff schooled in Japanese could pick it up easily. It has been abolished, but still turns up in internal faxes and in the markings on freight wagons (source: <a href="https://zh.wikipedia.org/wiki/國音電報" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Chinese Wikipedia, Guoyin telegraph code</a>). Telegraph paper ran horizontally, so the symbol ㄧ is traditionally written as <span lang="zh-Hant">丨</span> in this code; you can type either.
        </p>
        <p>
          <strong>The TRA has not published an official code list.</strong> The station codes here come from a <a href="https://zh.wikiversity.org/wiki/台灣鐵路車站代碼對照表" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Wikiversity table</a> (CC BY-SA 4.0, retrieved 2026-12-02, community-maintained). I checked nine stations (Taipei, Taichung, Tainan, Taitung, Keelung, Qidu, Changhua, Kaohsiung, Hualien) against the main-station list in the Chinese Wikipedia article and they match; the rest are not checked one by one, so treat them as a reference. Stations the table marks N/A (no code) show “—”, mostly later stations; closed stations and signal stations are left out. Station names are shown in Chinese because they are the data; the symbols are Bopomofo, the phonetic script used in Taiwan.
        </p>
        <p className="text-(--text)">Train types</p>
        <p>
          The train data come from Chinese Wikipedia articles: <a href="https://zh.wikipedia.org/wiki/自強號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Tze-Chiang</a>, <a href="https://zh.wikipedia.org/wiki/莒光號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Chu-Kuang</a> and <a href="https://zh.wikipedia.org/wiki/臺鐵區間車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA Local trains</a>, plus the articles on the TEMU1000 (Taroko), TEMU2000 (Puyuma), EMU3000, push-pull, EMU700, Mingri and Blue Express (read on 2026-12-02, CC BY-SA 4.0; the sources are in Chinese). <strong>This is not an official TRA document</strong>; only what the articles say about looks and specifications is used.
        </p>
        <p>
          <strong>There are no photos</strong> on this page, because I have no train photographs I may use, so looks are described in words. Liveries change with repaints and special schemes: confirm the type from the “train class” on your ticket and the timetable on the <a href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA website</a>. To use the number instead, see <a href="#numbers" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA Train Numbers</a>.
        </p>
      
        </>
      ) : (
        <>
        <p className="text-(--text)">交會</p>
        <p>
          班表來自政府資料開放平臺的<a href="https://data.gov.tw/dataset/6138" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">鐵路時刻表</a>（國營臺灣鐵路股份有限公司，政府資料開放授權條款第 1 版，免金鑰）：每天一份 JSON，每班車每站的表定到離站時間與車種代碼，台鐵公布往後約 60 天。
          我的伺服器去抓、在伺服器算好交會才把結果傳給你（那份檔案約 2 MB，不會送到手機）；抓不到台鐵時用上次成功的那份，並在結果下面寫「資料日期」與台鐵檔案的更新時間。
          車種代碼對照台鐵〈鐵路時刻表開發手冊〉的 CarClass 代碼表；手冊只寫「自強(太,障)」「自強(普,障)」，「太」是太魯閣、「普」是普悠瑪是我讀簡稱的對應。手冊沒有的代碼（目前有 110K）顯示「代碼 110K」，不亂猜。
        </p>
        <p>
          <strong>里程不是估算</strong>：用<a href="https://data.gov.tw/dataset/6999" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">臺鐵鐵路里程</a>（各路線各站的官方公里數，同一家機關、同一授權），站名與車站代碼來自<a href="https://data.gov.tw/dataset/33425" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">臺鐵車站基本資料集</a>。
          時刻表只列有停的站，所以停靠站之間的「經過站」時間，是我依里程比例補上的（假設兩個停靠站之間速度固定），這是推算。
        </p>
        <p>
          <strong>涵蓋範圍</strong>：西部幹線（含山線、海線、成追線）、東部幹線（宜蘭線、北迴線、臺東線）、南迴線，以及內灣、六家、平溪、深澳、集集、沙崙、蘇澳新—蘇澳這幾條有客運的支線；貨運、基地側線與舊山線不收。
          山線與海線用資料裡每班車的「經由山線／海線」欄位區分。
        </p>
        <p>
          <strong>怎麼算</strong>：兩班車在同一段軌道上、方向相反，位置相同的那一刻算交會（兩車同一時間都在某站，也算在那一站交會）；方向相同、相鄰兩站離站順序對調算超車，後車到站時前車還在站就記在那一站（待避），否則記在兩站之間（那是從順序反推的位置，實際一定發生在車站，請當作附近）。
          單線區間（上面那幾條支線，加上我當成單線處理的南迴線枋寮—臺東，依<a href="https://zh.wikipedia.org/wiki/南迴鐵路雙軌化暨提升為快鐵計畫" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">維基百科〈南迴鐵路雙軌化暨提升為快鐵計畫〉</a>寫的「大部分路段仍是單軌」）只能在車站會車，所以只報車站；花東線其他仍有單線的區間我沒有逐段資料，那裡寫「兩站之間」的交會，實際多半在其中一站。
        </p>
        <p>
          <strong>限制</strong>：查其他日期只有表定（查今天的車會套上 TDX 即時誤點，見下面「即時誤點」）；臨時加班車、連假加開（檔案裡沒有的班次）都不會反映；前一天跨午夜的班次，用同一份班表的複本近似，結果會標「用前一天或後一天的班表近似」。要搭哪一班請以台鐵官網為準。
        </p>
        <p className="text-(--text)">即時誤點</p>
        <p>
          即時資料來自<a href="https://tdx.transportdata.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">交通部 TDX 運輸資料流通服務</a>的「台鐵列車即時動態」（v3/Rail/TRA/TrainLiveBoard）：全線在跑的每班車，目前所在或剛離開的車站、狀態與誤點分鐘，來源約每 60 秒更新。
          TDX 對我這把金鑰每分鐘只給 5 次呼叫，所以只有我的伺服器去抓、快取 3 分鐘，全站每 3 分鐘最多 1 次，不管多少人同時開；你的瀏覽器不連 TDX。抓不到時給上次的資料，超過 10 分鐘沒更新就不採用、改回表定。
          我沒查到 TDX 對再利用的授權條文，所以不改寫資料本身，只標示來源「交通部 TDX 運輸資料流通服務」，並在畫面寫出資料時間。
        </p>
        <p>
          <strong>推算方法</strong>：預計時間＝表定時間＋這班車目前的誤點分鐘，從目前所在的車站起往後每一站都加；已經過的站維持表定。這假設誤點不再縮短也不再擴大，所以只是推算：駕駛趕點、臨時改點、再延誤都不會反映。
          交會也是這樣算：查今天的車時，這班車與沿線對向、同向的車都先套上各自的誤點，再算交會；沒在即時看板上的車（還沒發車、資料缺漏）照表定，畫面會標示。
          車站看板沒有另外呼叫 TDX 的車站看板 API，而是用同一份全線資料加今天的班表推算（TDX 額度太少，一個 API 就夠）。
        </p>
        <p className="text-(--text)">車次</p>
        <p>
          車次規則是 2011 年 9 月 28 日台鐵全面重整車次時的編號原則。我找得到的公開整理有兩類：一是網友在 PTT RailTimes 版轉述的新車次命名原則（2011-08-13，<strong>不是台鐵官方文件</strong>），
          二是維基百科的 <a href="https://zh.wikipedia.org/wiki/自強號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">自強號列車</a>、<a href="https://zh.wikipedia.org/wiki/莒光號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">莒光號列車</a> 條目（定期列車 3 位數、不定期 4 位數、千位固定 5）與<a href="https://taiwanrailwiki.miraheze.org/wiki/附件:臺鐵區間車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">臺灣鐵道維基館</a>（區間車依行駛區域編號、跨區以里程較長者為準）。
          條目裡的實際班次（1006、1038、3005 是區間快車，3132 是區間車）跟規則一致。
        </p>
        <p>
          工具只依這些規則判讀，<strong>不連時刻表</strong>，所以不知道某班車現在有沒有開、這次改點有沒有換號。2011 年原則沒有列的號段（例如 6 開頭的 4 位數、8 或 9 開頭的 3 位數）會直接說「原則裡沒有」，不會亂猜。
          要搭車請看<a href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">台鐵官網</a>的時刻表。
        </p>
        <p className="text-(--text)">注音略號</p>
        <p>
          「國音電報」是台鐵專用的電報編碼，用注音符號當代號，是為了取代日治時期的日語假名電碼、讓受日本教育的員工容易上手；現在已廢止，但內部傳真仍不時看得到，貨車側面的諸元記號也還用得到（出處：<a href="https://zh.wikipedia.org/wiki/國音電報" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">中文維基百科〈國音電報〉</a>）。
          電報紙是橫式，所以「ㄧ」習慣寫成「丨」，輸入時兩種都可以。
        </p>
        <p>
          <strong>台鐵沒有公開官方的略號表</strong>。這裡的車站略號來自<a href="https://zh.wikiversity.org/wiki/台灣鐵路車站代碼對照表" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">維基學院〈台灣鐵路車站代碼對照表〉</a>（CC BY-SA 4.0，2026-12-02 擷取，社群整理），
          我用維基百科〈國音電報〉的主要車站列表核對了臺北、臺中、臺南、臺東、基隆、七堵、彰化、高雄、花蓮 9 站，結果一致；其餘沒有逐站核對，請當參考。
          來源表標示 N/A（沒有略號）的站，這裡顯示「—」，多半是較晚設立的車站；已廢止的站、號誌站不收。
        </p>
        <p className="text-(--text)">車種</p>
        <p>
          車種資料來自中文維基百科條目：<a href="https://zh.wikipedia.org/wiki/自強號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">自強號列車</a>、<a href="https://zh.wikipedia.org/wiki/莒光號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">莒光號列車</a>、<a href="https://zh.wikipedia.org/wiki/臺鐵區間車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">臺鐵區間車</a>，
          以及 TEMU1000（太魯閣）、TEMU2000（普悠瑪）、EMU3000、推拉式自強號、EMU700、鳴日號、藍皮解憂號各車型條目（2026-12-02 讀取，CC BY-SA 4.0）。<strong>這不是台鐵官方文件</strong>，只寫條目裡有講的外觀與規格。
        </p>
        <p>
          這個頁面<strong>沒有放照片</strong>：我沒有可以自己使用的車輛照片，所以用文字描述外觀。塗裝會因改色、彩繪活動而不同，車種請以車票上的「車種」欄與<a href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">台鐵官網</a>時刻表為準。
          想用車次判斷，到<a href="#numbers" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">台鐵車次秘密</a>。
        </p>
      
        </>
      )}
    </MethodNote>
  );
}
