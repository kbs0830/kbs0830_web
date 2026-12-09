import type { FaqItem } from "@/shared/registry/faq-sources";
import { SRC } from "./sources";

// 捷運三個工具頁的常見問答（2026-12-02）。只寫讀過出處的事實；放這支是因為多個 session 同時改 tool-faq.ts。
const s = (x: (typeof SRC)[keyof typeof SRC]): FaqItem["source"] => ({ label: x.label, labelEn: x.labelEn, url: x.url });

export const MRT_CODES_FAQ: FaqItem[] = [
  {
    q: "台北捷運的站號 BL12、R10 是什麼意思？",
    a: "前面的字母是路線：BL 板南線、R 淡水信義線、G 松山新店線、O 中和新蘆線、BR 文湖線；字母取自路線代表色的英文首字母。後面的數字由南往北、由西向東編，例如 G01 是新店、BL01 是頂埔。台北車站同時是板南線 BL12 和淡水信義線 R10。",
    qEn: "What do Taipei Metro codes like BL12 and R10 mean?",
    aEn: "The letters are the line: BL Bannan, R Tamsui–Xinyi, G Songshan–Xindian, O Zhonghe–Xinlu, BR Wenhu, taken from the English initial of the line colour. The digits run south to north and west to east, so G01 is Xindian and BL01 is Dingpu. Taipei Main Station is BL12 on the Bannan Line and R10 on the Tamsui–Xinyi Line.",
    source: s(SRC.trtcCodeRule),
  },
  {
    q: "高雄捷運的站號怎麼編？跟台北一樣嗎？",
    a: "不一樣。高雄用紅線 R、橘線 O、環狀輕軌 C，數字不補零（R3、O5，不是 R03）。官網站號表紅線從 R3 開始、橘線沒有 O3，R4A、R22A、C21A 是插在兩個號碼之間的站。美麗島是紅線 R10 和橘線 O5 的轉乘站。",
    qEn: "How are Kaohsiung MRT station codes numbered? Is it the same as Taipei?",
    aEn: "No. Kaohsiung uses R for the Red Line, O for the Orange Line and C for the Circular Light Rail, and does not pad the number with a zero (R3, O5, not R03). On the official list the Red Line starts at R3 and there is no O3; R4A, R22A and C21A are stations added between two numbers. Formosa Boulevard is the Red Line R10 and Orange Line O5 interchange.",
    source: s(SRC.krtcStations),
  },
  {
    q: "R10 是哪一站？",
    a: "要看城市：在台北捷運 R10 是淡水信義線的台北車站（也是板南線 BL12），在高雄捷運 R10 是紅線的美麗島（也是橘線 O5）。兩個城市的站號會重複，所以要連城市一起看。",
    qEn: "Which station is R10?",
    aEn: "It depends on the city: on Taipei Metro R10 is Taipei Main Station on the Tamsui–Xinyi Line (also BL12 on the Bannan Line); on Kaohsiung MRT R10 is Formosa Boulevard on the Red Line (also O5 on the Orange Line). Codes repeat between the two cities, so always check the city.",
    source: s(SRC.krtcStations),
  },
  {
    q: "台北捷運的路線有數字編號嗎？",
    a: "有。2014 年松山線通車時北捷公布依通車順序編 1～5：文湖線 1（棕）、淡水信義線 2（紅）、松山新店線 3（綠）、中和新蘆線 4（橘）、板南線 5（藍）；中和新蘆線往迴龍是 4A、往蘆洲是 4B。",
    qEn: "Do Taipei Metro lines have numbers?",
    aEn: "Yes. When the Songshan Line opened in 2014 Taipei Metro numbered the lines 1 to 5 in order of opening: Wenhu 1 (brown), Tamsui–Xinyi 2 (red), Songshan–Xindian 3 (green), Zhonghe–Xinlu 4 (orange), Bannan 5 (blue). On the Zhonghe–Xinlu Line the Huilong branch is 4A and the Luzhou branch 4B.",
    source: s(SRC.trtcLineNumber),
  },
];

export const MRT_PLATFORMS_FAQ: FaqItem[] = [
  {
    q: "高雄捷運美麗島站是什麼月台？",
    a: "高捷官網寫美麗島站是地下車站，月台形式為「島式月台／側式月台」，順序對應紅線／橘線：紅線島式、橘線側式（維基百科美麗島站條目也這樣寫）。兩條線十字交岔，在月台間上下樓轉乘，不用出站。",
    qEn: "What kind of platforms does Formosa Boulevard Station have?",
    aEn: "The Kaohsiung MRT website lists it as an underground station with an island platform and side platforms, in the order of the Red and Orange lines: island for the Red Line, side for the Orange Line. The lines cross one above the other and you change between platforms by going up or down, without leaving the fare gates.",
    source: s(SRC.krtcStations),
  },
  {
    q: "高雄捷運哪些車站是側式月台？",
    a: "依高捷官網逐站頁：紅線的世運（R17）、油廠國小（R18）、後勁（R20）、岡山車站（RK1）是高架側式月台，橘線大東（O13）是「側疊式月台」；環狀輕軌多數車站是側式月台，龍華國小（C23）、聯合醫院（C22）是島式。其餘捷運站多為島式。",
    qEn: "Which Kaohsiung MRT stations have side platforms?",
    aEn: "According to the operator's station pages: on the Red Line World Games (R17), Oil Refinery Elementary School (R18), Houjing (R20) and Gangshan Station (RK1) have elevated side platforms, and on the Orange Line Dadong (O13) has stacked side platforms. Most Circular Light Rail stations have side platforms, except Longhua Elementary School (C23) and Kaohsiung Municipal United Hospital (C22), which are island. Other MRT stations are mostly island.",
    source: s(SRC.krtcStations),
  },
  {
    q: "台北捷運的轉乘站是島式還是側式月台？",
    a: "依各站條目：古亭、中正紀念堂、東門、西門是上下兩層的島式疊式月台；中山、民權西路、忠孝新生、南港展覽館兩條線都是島式；大安、忠孝復興、南京復興的文湖線是側式、另一條線是島式；松江南京中和新蘆線是島式、松山新店線是側式。台北車站這裡沒有查到可靠資料，請看站內指標。",
    qEn: "Do Taipei Metro interchanges have island or side platforms?",
    aEn: "According to the station articles: Guting, Chiang Kai-Shek Memorial Hall, Dongmen and Ximen have stacked island platforms on two levels; Zhongshan, Minquan W. Rd., Zhongxiao Xinsheng and Nangang Exhibition Center have island platforms on both lines; at Daan, Zhongxiao Fuxing and Nanjing Fuxing the Wenhu Line has side platforms and the other line an island; at Songjiang Nanjing the Zhonghe–Xinlu Line is island and the Songshan–Xindian Line side. For Taipei Main Station no reliable source was found: follow the signs.",
    source: s(SRC.crossPlatform),
  },
];

export const MRT_CROSS_FAQ: FaqItem[] = [
  {
    q: "台北捷運哪些站可以同月台轉乘？",
    a: "古亭、中正紀念堂、東門、西門 4 站是同月台平行轉乘站：上層月台是上行方向、下層月台是下行方向，兩條線各停在同一座島式月台的兩側。其他轉乘站（例如忠孝復興、民權西路、台北車站）要換月台。",
    qEn: "Which Taipei Metro stations allow same-platform transfers?",
    aEn: "Guting, Chiang Kai-Shek Memorial Hall, Dongmen and Ximen. The upper platform serves the up direction and the lower platform the down direction, and the two lines stop on either side of the same island platform. At other interchanges such as Zhongxiao Fuxing, Minquan W. Rd. and Taipei Main Station you change platforms.",
    source: s(SRC.crossPlatform),
  },
  {
    q: "古亭站怎麼換線？要不要換樓層？",
    a: "古亭有松山新店線（G09）和中和新蘆線（O05）。地下二樓一座島式月台：松山新店線往松山、中和新蘆線往蘆洲／迴龍，同方向的兩線在月台兩側，走到對面就能換；地下三樓：往新店（台電大樓）與往南勢角同理。要換成相反方向就得上下一層樓。",
    qEn: "How do I change lines at Guting, and do I change floors?",
    aEn: "Guting has the Songshan–Xindian Line (G09) and the Zhonghe–Xinlu Line (O05). On B2 one island platform serves Songshan–Xindian trains to Songshan on one side and Zhonghe–Xinlu trains to Luzhou / Huilong on the other, so you cross the platform; on B3 trains to Xindian and to Nanshijiao work the same way. To change to the opposite direction you go up or down one level.",
    source: s(SRC.crossPlatform),
  },
  {
    q: "東門站的同月台轉乘跟古亭不一樣嗎？",
    a: "不一樣。東門的同一層兩側不是同一個行車方向：地下二樓是中和新蘆線往迴龍／蘆洲與淡水信義線往淡水／北投，地下四樓是中和新蘆線往南勢角與淡水信義線往象山。其他方向互轉要上下樓。",
    qEn: "Is the same-platform transfer at Dongmen different from Guting?",
    aEn: "Yes. At Dongmen the two sides of a level do not run in the same direction. On B2 the Zhonghe–Xinlu Line to Huilong / Luzhou shares the island with the Tamsui–Xinyi Line to Tamsui / Beitou; on B4 the Zhonghe–Xinlu Line to Nanshijiao shares it with the Tamsui–Xinyi Line to Xiangshan. Other combinations need a change of level.",
    source: s(SRC.crossPlatform),
  },
  {
    q: "高雄捷運美麗島站是同月台轉乘嗎？",
    a: "不是。紅線（島式）和橘線（側式）在美麗島十字交岔，月台上下交疊，不用出站，但要在月台之間上下樓轉乘。",
    qEn: "Is Formosa Boulevard in Kaohsiung a same-platform interchange?",
    aEn: "No. The Red Line (island) and Orange Line (side platforms) cross one above the other, and you change by going up or down between the platforms, without leaving the fare gates.",
    source: s(SRC.krtcStations),
  },
];

// 一頁三分頁共用一組問答（規定 3～8 題）：每個分頁挑最常被問的
export const MRT_FAQ: FaqItem[] = [
  MRT_CODES_FAQ[0], // 北捷站號
  MRT_CODES_FAQ[1], // 高捷站號
  MRT_CODES_FAQ[2], // R10
  MRT_PLATFORMS_FAQ[0], // 美麗島月台
  MRT_PLATFORMS_FAQ[2], // 北捷轉乘站月台
  MRT_CROSS_FAQ[0], // 哪些站同月台
  MRT_CROSS_FAQ[1], // 古亭
  MRT_CROSS_FAQ[2], // 東門
];
