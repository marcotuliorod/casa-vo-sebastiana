// Content Security Policy (aplicada, não só reportada). Validada com o build de
// produção percorrendo as páginas públicas e todo o painel admin: nenhuma violação.
// 'unsafe-inline' em script-src é necessário porque o Next injeta scripts inline
// sem nonce. Ao adicionar recurso externo (fonte, script, imagem de outro domínio),
// liberar o domínio aqui ou ele será bloqueado.
const csp = [
  "default-src 'self'",
  // PostHog (estatísticas, lib/analise/config.ts): envio e scripts de gravação, Europa e EUA
  "script-src 'self' 'unsafe-inline' https://eu-assets.i.posthog.com https://us-assets.i.posthog.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' https://eu.i.posthog.com https://us.i.posthog.com https://eu-assets.i.posthog.com https://us-assets.i.posthog.com",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Bundle mínimo para a imagem Docker (self-hosted, sem Vercel)
  output: 'standalone',
  poweredByHeader: false,
  // Endereços antigos, com o vocabulário da Casa, continuam funcionando: links do
  // portal já enviados por e-mail e favoritos do painel. Permanentes (308).
  async redirects() {
    return [
      { source: '/admin/casa', destination: '/admin/negocio', permanent: true },
      { source: '/admin/mediuns', destination: '/admin/profissionais', permanent: true },
      { source: '/admin/consulentes', destination: '/admin/clientes', permanent: true },
      { source: '/mediuns/:token', destination: '/portal/:token', permanent: true },
      { source: '/:slug/mediuns/:token', destination: '/:slug/portal/:token', permanent: true },
    ]
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          // Só em produção: o dev server do Next usa eval e quebraria a política
          ...(process.env.NODE_ENV === 'production'
            ? [{ key: 'Content-Security-Policy', value: csp }]
            : []),
        ],
      },
    ]
  },
  experimental: {
    serverActions: {
      allowedOrigins: [
        'localhost:3000',
        process.env.NEXT_PUBLIC_BASE_URL?.replace('https://', '').replace('http://', '') ?? '',
      ].filter(Boolean),
    },
    // Desabilita o Router Cache (client-side) para páginas dinâmicas.
    // Sem isso, Next.js 14 mantém o HTML renderizado em memória por 30s,
    // fazendo a navegação por Link servir dados desatualizados até um hard refresh.
    staleTimes: {
      dynamic: 0,
    },
  },
}

export default nextConfig
