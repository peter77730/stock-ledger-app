import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "股票收支",
    short_name: "股票收支",
    description: "可用金額試算、股票收支紀錄",
    start_url: "/",
    display: "standalone",
    background_color: "#f1f5f9",
    theme_color: "#047857",
    lang: "zh-Hant-TW",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
