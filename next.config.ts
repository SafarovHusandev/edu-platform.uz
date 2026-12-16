import type { NextConfig } from "next";

// Rasm optimizatori (/_next/image) faqat o'z serverimizdagi rasmlar uchun.
// Ilgari hostname "**" edi — har qanday saytdagi rasmni sayt orqali tortish mumkin edi
// (ochiq proksi/SSRF va Next.js image optimization zaifliklari uchun hujum yuzasi).
// Tashqi rasmlar (masalan, Telegram avatarlari) <Image unoptimized> yoki <img> bilan beriladi.
const ASSET_URL = process.env.NEXT_PUBLIC_ASSET_URL ?? "https://edu-server.husandev.uz";

function assetPattern(raw: string) {
  const url = new URL(raw);
  return {
    protocol: url.protocol.replace(":", "") as "http" | "https",
    hostname: url.hostname,
    ...(url.port ? { port: url.port } : {}),
    pathname: "/uploads/**",
  };
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      assetPattern(ASSET_URL),
      { protocol: "http", hostname: "localhost", port: "5000", pathname: "/uploads/**" },
    ],
  },
};

export default nextConfig;
