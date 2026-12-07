import type { Metadata, Viewport } from "next";
import "./globals.css";

const title = "Fish Eat Fish — 海底寻宝大冒险";
const description = "操控中华鲟、扬子鳄等十位水域伙伴寻找秘宝。从浙江长兴和舟山出发，观察中国本土生物与远洋伙伴的外形，在图鉴中探究它们的家园。";

const deploymentUrl = process.env.VERCEL_URL
  ? new URL(`https://${process.env.VERCEL_URL}`)
  : undefined;

export const metadata: Metadata = {
  title,
  description,
  metadataBase: deploymentUrl,
  openGraph: {
    title,
    description,
    type: "website",
    images: [{ url: "/og.png", width: 1672, height: 1001, alt: "Fish Eat Fish 海底寻宝大冒险" }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
