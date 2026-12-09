import type { Metadata, Viewport } from "next";
import "./globals.css";
import { brand } from "./brand";

const title = `${brand.name} — ${brand.subtitle}`;
const description = brand.description;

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
    images: [{ url: "/og.png", width: 1672, height: 1001, alt: `${brand.name}：${brand.tagline}` }],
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
