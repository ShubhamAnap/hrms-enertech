import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  reactStrictMode: false,
  // Hide the Next.js dev-tools indicator so demos/screenshots stay clean.
  devIndicators: false,
  // Keep PDF parsing libs as real Node dependencies so pdfjs can resolve
  // its worker files at runtime (avoids "fake worker" bundling issues).
  serverExternalPackages: ["pdf-parse", "pdfjs-dist", "mammoth", "word-extractor"],
};

export default nextConfig;
