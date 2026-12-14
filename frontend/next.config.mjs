/** When deployed, the browser calls /api on the same address and Next forwards it to the Python API. */
const nextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: "http://127.0.0.1:8000/:path*" }];
  },
  // Uploading a long video over mobile data takes far longer than the 30 s default.
  experimental: { proxyTimeout: 900_000 },
};

export default nextConfig;
