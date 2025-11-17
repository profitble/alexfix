import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.fbcdn.net',
      },
      {
        protocol: 'https',
        hostname: '*.cdninstagram.com',
      },
      {
        protocol: 'https',
        hostname: 'instagram.com',
      },
      {
        protocol: 'https',
        hostname: '*.instagram.com',
      },
      // Specific pattern for Instagram CDN subdomains like instagram.fagc3-2.fna.fbcdn.net
      {
        protocol: 'https',
        hostname: 'instagram.*.fna.fbcdn.net',
      },
      // TikTok CDN patterns
      {
        protocol: 'https',
        hostname: '*.tiktokcdn-us.com',
      },
      {
        protocol: 'https',
        hostname: '*.tiktokcdn.com',
      },
      {
        protocol: 'https',
        hostname: 'p*.tiktokcdn-us.com',
      },
    ],
  },
};

export default nextConfig;
