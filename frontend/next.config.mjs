const nextConfig = {
  allowedDevOrigins: ['localhost', '127.0.0.1', '*.*.*.*', '*.local'],
  // /admin mở tab Hàng hóa mặc định (307, không cache để sau này có thể đổi tab mặc định).
  redirects() {
    return [{ source: '/admin', destination: '/admin/products', permanent: false }];
  },
};

export default nextConfig;
