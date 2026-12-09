"use client";

import { useState } from "react";
import { SAMPLE_TASK_XML, SAMPLE_TASK_XML_EN, readTask, type TaskItem } from "@/features/csp/lib/task-xml";
import CopyText from "@/shared/tool-kit/CopyText";
import type { Locale } from "@/shared/i18n/config";

// Windows 工作排程器 XML 解讀：貼上匯出的 XML，翻成白話、標出容易踩的設定（例如沒寫 ExecutionTimeLimit 的 72 小時）。
// 全部在瀏覽器算、不上傳。
const levelCls = { info: "border-(--border)", warn: "border-(--accent)", no: "border-(--warn) text-(--warn)" } as const;
const levelMark = { info: ["說明", "Note"], warn: ["注意", "Heads-up"], no: ["有誤", "Error"] } as const;

function Items({ title, items }: { title: string; items: TaskItem[] }) {
  if (!items.length) return null;
  return (
    <section className="space-y-3">
      <h3 className="text-[13px] text-(--muted) font-mono tracking-wide">{title}</h3>
      <ul className="space-y-3">
        {items.map((it, i) => (
          <li key={i} className="border border-(--border) rounded-sm bg-(--surface) px-4 py-3">
            <p className={`text-base text-(--text) ${it.disabled ? "line-through opacity-60" : ""}`}>{it.title}</p>
            {it.lines.map((l, j) => (
              <p key={j} className="mt-1 text-sm font-light text-(--muted) break-words">
                {l}
              </p>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function TaskXmlExplainer({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const lang = en ? "en" : "zh";
  const [xml, setXml] = useState("");
  const r = xml.trim() ? readTask(xml, lang) : null;
  const rep = r?.ok ? r.report : null;
  const summary = rep
    ? [
        rep.name,
        ...rep.triggers.map((t) => `${en ? "Trigger" : "觸發"}: ${t.title}`),
        ...rep.actions.map((a) => `${en ? "Action" : "動作"}: ${a.lines.join(" / ")}`),
        ...rep.flags.map((f) => `[${levelMark[f.level][en ? 1 : 0]}] ${f.text}`),
      ].join("\n")
    : "";
  const btn = "min-h-11 px-4 text-base sm:text-sm border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors";

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <label htmlFor="task-xml" className="text-[13px] text-(--muted) font-mono tracking-wide">
          {en ? "Task Scheduler XML (Export… or schtasks /query /xml)" : "工作排程器的 XML（匯出，或 schtasks /query /xml 的輸出）"}
        </label>
        <textarea
          id="task-xml"
          value={xml}
          onChange={(e) => setXml(e.target.value.slice(0, 200_000))}
          rows={9}
          spellCheck={false}
          autoComplete="off"
          placeholder={en ? "Paste the XML here" : "把 XML 貼在這裡"}
          aria-invalid={r ? !r.ok : false}
          aria-describedby="task-xml-out"
          className="w-full bg-transparent border border-(--field-border) rounded-sm px-3 py-2.5 text-base text-(--text) font-mono focus:outline-hidden focus:border-(--accent) resize-y"
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setXml(en ? SAMPLE_TASK_XML_EN : SAMPLE_TASK_XML)} className={btn}>
            {en ? "Try a sample" : "貼上範例"}
          </button>
          {xml && (
            <button type="button" onClick={() => setXml("")} className={btn}>
              {en ? "Clear" : "清除"}
            </button>
          )}
        </div>
        <p className="text-sm font-light text-(--muted)">
          {en ? "Everything is parsed in your browser; nothing is uploaded." : "全部在你的瀏覽器裡解析，不會上傳。"}
        </p>
      </div>

      <div id="task-xml-out" aria-live="polite" className="space-y-8">
        {r && !r.ok && <p className="text-base font-light text-(--warn)">{r.error}</p>}
        {rep && (
          <>
            {(rep.name || rep.description || rep.author) && (
              <div>
                {rep.name && <p className="text-xl font-light text-(--accent) break-all">{rep.name}</p>}
                {rep.description && <p className="mt-1 text-base font-light text-(--text)">{rep.description}</p>}
                {rep.author && <p className="mt-1 text-sm font-light text-(--muted)">{en ? "Author" : "建立者"}：{rep.author}</p>}
              </div>
            )}
            {rep.flags.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-[13px] text-(--muted) font-mono tracking-wide">{en ? "Things to check" : "容易踩到的地方"}</h3>
                <ul className="space-y-3">
                  {rep.flags.map((f, i) => (
                    <li key={i} className={`border-l-2 pl-4 py-1 text-base font-light leading-relaxed ${levelCls[f.level]}`}>
                      <span className="mr-2 text-[13px] font-mono text-(--muted)">{levelMark[f.level][en ? 1 : 0]}</span>
                      {f.text}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <Items title={en ? "Triggers: when it runs" : "觸發條件：什麼時候跑"} items={rep.triggers} />
            <Items title={en ? "Actions: what it runs" : "動作：跑什麼"} items={rep.actions} />
            {rep.runAs.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-[13px] text-(--muted) font-mono tracking-wide">{en ? "Run as" : "以誰的身分跑"}</h3>
                {rep.runAs.map((x) => (
                  <p key={x} className="text-base font-light text-(--text) break-words">
                    {x}
                  </p>
                ))}
              </section>
            )}
            {rep.settings.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-[13px] text-(--muted) font-mono tracking-wide">{en ? "Settings" : "設定"}</h3>
                <ul className="space-y-1">
                  {rep.settings.map((x) => (
                    <li key={x} className="text-base font-light text-(--text)">
                      {x}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <CopyText text={summary} locale={locale} label={en ? "Copy summary" : "複製解讀"} />
          </>
        )}
      </div>
    </div>
  );
}
