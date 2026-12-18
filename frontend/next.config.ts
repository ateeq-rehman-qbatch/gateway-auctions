import type { NextConfig } from "next";

// Hosts that serve lot photos: the API (local filesystem media) and the object-storage/CDN host.
// NEXT_PUBLIC_MEDIA_URL is the public base of the media bucket or CDN, e.g. https://cdn.example.com
function remotePattern(raw: string | undefined) {
  if (!raw) return [];
  try {
    const u = new URL(raw);
    return [{ protocol: u.protocol.replace(":", "") as "http" | "https", hostname: u.hostname, port: u.port, pathname: "/**" }];
  } catch {
    return [];
  }
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [...remotePattern(process.env.NEXT_PUBLIC_MEDIA_URL), ...remotePattern(process.env.NEXT_PUBLIC_API_URL)],
  },
};

export default nextConfig;
