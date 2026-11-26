const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  devIndicators: false,
  allowedDevOrigins: ['84.247.137.178'],
  experimental: { agentUpgrade: 'security' },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'DENY' },
    ] }];
  },
};
export default nextConfig;
