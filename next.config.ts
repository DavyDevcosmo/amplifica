import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

// MinIO local (docker-compose.dev.yml): só fora de produção.
const devStorage = process.env.NODE_ENV !== 'production'

const nextConfig: NextConfig = {
  images: {
    // o otimizador de imagens bloqueia localhost por padrão
    dangerouslyAllowLocalIP: devStorage,
    remotePatterns: [
      // avatares enviados pro R2 (upload direto do usuário)
      { protocol: 'https', hostname: '*.r2.dev' },
      { protocol: 'https', hostname: 'pub-*.r2.dev' },
      ...(devStorage
        ? [{ protocol: 'http' as const, hostname: 'localhost', port: '9000' }]
        : []),
      // fotos e capas enviadas para o Cloudinary
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      // foto de perfil do Google, quando o login é via OAuth
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
}

export default withNextIntl(nextConfig)
