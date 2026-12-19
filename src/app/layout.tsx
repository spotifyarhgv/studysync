import "@fontsource-variable/vazirmatn";
import "@fontsource-variable/geist-mono";
import "./globals.css";
export const metadata = {
  title: "StudySync | همراه مطالعه",
  description: "مستقل درس بخون، با دوستات در ارتباط باش.",
};
export const viewport = { themeColor: "#0b0d15", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
