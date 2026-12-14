import "@fontsource-variable/inter";
import "./style.css";
export const metadata = {
  title: "MillFlow ERP • Rice Mill Management",
  description:
    "Explore connected rice mill operations with fictional business data.",
  manifest: "/manifest.webmanifest",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
