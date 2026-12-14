import App from "@/components/app";
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  return <App initial={(await params).path?.[0] || "home"} />;
}
