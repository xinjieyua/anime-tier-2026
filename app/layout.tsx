import "./globals.css";
export const metadata = {
  title: "番top20 · 2026 年度动画从夯到拉",
  description: "从一月到十月，选出看过的番，排出你的年度动画榜。",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
