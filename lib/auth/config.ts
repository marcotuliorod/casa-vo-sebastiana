// Configuração completa do Auth.js (Node.js runtime) — usada por Server
// Actions, Server Components e pela rota de API do Auth.js. NÃO importar isto
// em middleware.ts (ver lib/auth/config.edge.ts).

import NextAuth from 'next-auth'
import Resend from 'next-auth/providers/resend'
import { DrizzleAdapter } from '@auth/drizzle-adapter'
import { db } from '@/lib/db'
import { authUsers, authAccounts, authSessions, authVerificationTokens } from '@/lib/db/schema'
import { authConfig } from './config.edge'
import { emailAutorizado } from './emails'
import { negociosDoMembro } from '@/lib/negocio/membros'
import { enviarLinkDeAcesso } from './link-email'
import { podeEntrarNoPainel } from './acesso-login'
import { LIMITES, consumirLimite, ipDaRequisicao } from '@/lib/rate-limit'

/**
 * Resposta para pedido de link acima do limite por IP: a mesma tela de "confira seu
 * e-mail" que o Auth.js mostra depois do envio (basePath /api/auth, provider "resend";
 * se um dos dois mudar, mude aqui também).
 */
export const DESTINO_PEDIDO_DE_LINK = '/api/auth/verify-request?provider=resend&type=email'

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: DrizzleAdapter(db, {
    usersTable: authUsers,
    accountsTable: authAccounts,
    sessionsTable: authSessions,
    verificationTokensTable: authVerificationTokens,
  }),
  providers: [
    Resend({
      apiKey: process.env.RESEND_API_KEY,
      from: process.env.AUTH_EMAIL_FROM,
      sendVerificationRequest: enviarLinkDeAcesso,
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    // Entra quem é da plataforma (allowlist, lib/auth/emails.ts) ou quem foi
    // convidado para administrar um negócio ativo (lib/negocio/membros.ts)
    async signIn({ user, email }) {
      const pedidoDeLink = email?.verificationRequest === true
      if (pedidoDeLink && !consumirLimite(`login-ip:${await ipDaRequisicao()}`, LIMITES.loginPorIp)) {
        console.warn('[Login] Limite de pedidos de link por IP atingido; pedido ignorado.')
        return DESTINO_PEDIDO_DE_LINK
      }
      // Pedido de link: segue igual para qualquer e-mail (o Auth.js grava o token e
      // responde no mesmo tempo); quem decide se o e-mail sai é enviarLinkDeAcesso.
      // Assim a tela de login não revela quais e-mails são donos de negócio. Um link
      // de quem não tem acesso não serve: ao abri-lo, cai na conferência abaixo.
      if (pedidoDeLink) return true
      return podeEntrarNoPainel(user.email)
    },
    // Marca no token, uma vez no login, se a pessoa é dona de algum negócio: o
    // proxy.ts não consulta o banco e usa essa marca para deixar passar no /admin
    async jwt({ token, user }) {
      if (user) token.membro = !emailAutorizado(user.email) && (await negociosDoMembro(user.email)).length > 0
      return token
    },
  },
})
