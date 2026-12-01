// 只為了載入文章頁專用的樣式（article.css：內文行寬、閱讀進度、列印）
import "./article.css";

export default function ArticleLayout({ children }: { children: React.ReactNode }) {
  return children;
}
