"use client";

import { useState } from "react";
import ChoiceGroup from "@/components/transport/ChoiceGroup";
import StatusPill from "@/components/transport/StatusPill";

// 「この列車、悠遊カードで乗れる？」（日文版 /ja/tools/tra，2026-12-09）。
// 規定：国営台湾鉄路株式会社「多卡通電子票證乘車營運規定」（2025-06-23 施行、2026-12-09 確認）第 2 條（乗れない列車）・第 3 條（運賃）。
// 区間快車・復興号は第 3 條に名前がない → 「乗れる（除外されていない）が、運賃の扱いは規定に書かれていない」とそのまま書く（推測しない）。
type Train = "local" | "fastLocal" | "chukuang" | "tzechiang" | "emu3000" | "puyuma" | "taroko";

const TRAINS: readonly { value: Train; label: string }[] = [
  { value: "local", label: "区間車" },
  { value: "fastLocal", label: "区間快車" },
  { value: "chukuang", label: "莒光（きょこう）号" },
  { value: "tzechiang", label: "自強号" },
  { value: "emu3000", label: "自強3000型" },
  { value: "puyuma", label: "普悠瑪（プユマ）号" },
  { value: "taroko", label: "太魯閣（タロコ）号" },
];

const NO = "乗れません。カードで乗るときっぷなしと同じ扱いになり、運賃の50%が加算されます。指定席のきっぷを買ってください。";
const ANSWER: Record<Train, { ok: boolean; text: string }> = {
  local: { ok: true, text: "乗れます。区間車の運賃がカードから引かれます。各駅に止まる普通列車で、座席の指定はありません。" },
  fastLocal: { ok: true, text: "乗れます（利用不可の列車には該当しません）。運賃の計算方法は規定に書かれていないので、気になる場合は公式の運賃計算で確認してください。" },
  chukuang: { ok: true, text: "乗れます。区間車と同じ運賃で、座席は指定されません。" },
  tzechiang: { ok: true, text: "乗れます。乗車距離50km以内は区間車と同じ運賃、50kmを超えた分は自強号の運賃です（乗り換えた場合も合計距離で判定）。座席は指定されません。" },
  emu3000: { ok: false, text: NO },
  puyuma: { ok: false, text: `${NO}立ち席（無座）のきっぷも売っていません。` },
  taroko: { ok: false, text: `${NO}立ち席（無座）のきっぷも売っていません。` },
};

export default function CardCheckJa() {
  const [train, setTrain] = useState<Train>("tzechiang");
  const a = ANSWER[train];
  return (
    <section aria-labelledby="card-check-title" className="mt-8">
      <h2 id="card-check-title" className="font-serif text-xl font-light text-(--text)">
        この列車、悠遊カードで乗れる？
      </h2>
      <p className="mt-2 text-xs font-light leading-relaxed text-(--muted)">
        悠遊カード（EasyCard）・一卡通（iPASS）・icash が対象。駅の発車案内に出ている列車の種類を選んでください。
      </p>
      <div className="mt-4">
        <ChoiceGroup id="card-train" label="列車の種類" options={TRAINS} value={train} onChange={setTrain} cols={4} />
      </div>
      <div aria-live="polite" className="mt-5 border-l-2 border-(--accent) pl-4">
        <StatusPill tone={a.ok ? "ok" : "bad"}>{a.ok ? "乗れる" : "乗れない"}</StatusPill>
        <p className="mt-2 text-[15px] sm:text-sm font-light leading-[1.8] text-(--text)">{a.text}</p>
      </div>
    </section>
  );
}
