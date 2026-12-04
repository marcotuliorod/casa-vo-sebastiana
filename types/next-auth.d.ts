// Campo extra na sessão: true quando quem entrou administra algum negócio
// (lib/negocio/membros.ts). Lido pelo proxy.ts, que não consulta o banco.
import 'next-auth'
import 'next-auth/jwt'

declare module 'next-auth' {
  interface User {
    membro?: boolean
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    membro?: boolean
  }
}
