/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
    dangerouslyAllowLocalIP: true,
    remotePatterns: [
      {
        protocol: 'http',
        hostname: '**',
      },
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  output: 'standalone',
  async rewrites() {
    return [
      {
        source: '/connexion',
        destination: '/login',
      },
      {
        source: '/espace-locataire/:path*',
        destination: '/locataire/:path*',
      },
      {
        source: '/espace-proprietaire/:path*',
        destination: '/proprietaire/:path*',
      },
    ]
  },
  async headers() {
    return [
      {
        // Applique ces règles de sécurité sur toutes les routes
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self' *; script-src 'self' 'unsafe-eval' 'unsafe-inline' blob: *; script-src-elem 'self' 'unsafe-inline' 'unsafe-eval' blob: *; worker-src 'self' blob:; child-src 'self' blob:; style-src 'self' 'unsafe-inline' *; img-src 'self' data: blob: *; connect-src 'self' *;"
          }
        ]
      }
    ]
  }
}

export default nextConfig
