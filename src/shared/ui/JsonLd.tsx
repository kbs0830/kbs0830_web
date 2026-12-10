// SEO 結構化資料（schema.org），layout 的 Person、作品頁的麵包屑、文章頁的 BlogPosting 共用
// JSON 裡的 < 換成 <：資料萬一帶了 </script>（例如第三方開放資料進來的文字）也跳不出 script 標籤
export default function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll("<", "\\u003c") }} />;
}
