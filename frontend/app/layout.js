import { Be_Vietnam_Pro } from 'next/font/google';
import Providers from './providers';
import { colors } from '@/theme/theme';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-be-vietnam-pro',
});

export const metadata = {
  title: 'MiniMall POS — Hệ thống quản lý bán hàng',
  description: 'Màn hình thu ngân và quản lý hàng hóa MiniMall',
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi" className={beVietnamPro.variable}>
      <body
        className={beVietnamPro.className}
        style={{ margin: 0, padding: 0, background: colors.pageBg }}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
