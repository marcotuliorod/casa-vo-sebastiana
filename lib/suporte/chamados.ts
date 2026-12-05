// Regras dos chamados de suporte (botão "Relatar problema"). Sem dependências de
// servidor: também usadas nas telas e nos testes.

export type EstadoChamado = 'aberto' | 'andamento' | 'resolvido'
export type OrigemChamado = 'painel' | 'pagina'

export const ESTADOS_CHAMADO: Record<EstadoChamado, string> = {
  aberto: 'Aberto',
  andamento: 'Em andamento',
  resolvido: 'Resolvido',
}

/** Nome do setor que assina os e-mails e as telas de suporte (não o de uma pessoa). */
export const SETOR_SUPORTE = 'Suporte Calmarca'

/** Prazo de resposta prometido nos termos de uso. */
export const PRAZO_RESPOSTA = 'até 2 dias úteis'

/** Imagem da tela: até este tamanho depois de reduzida no navegador. */
export const PRINT_MAX_BYTES = 700 * 1024
/** Maior lado da imagem da tela, reduzida no navegador antes do envio. */
export const PRINT_MAIOR_LADO = 1600

/** Imagens da tela são apagadas este tempo depois de o chamado ser resolvido. */
export const RETENCAO_PRINT_DIAS = 30
/** Imagem de chamado nunca resolvido: apagada este tempo depois de aberto. */
export const RETENCAO_PRINT_MAXIMA_DIAS = 180
/** Chamados resolvidos são apagados depois deste tempo. */
export const RETENCAO_CHAMADO_DIAS = 365

/** "nº 7" vira "nº 0007": fácil de ditar e de achar no e-mail. */
export function numeroDoChamado(numero: number): string {
  return `nº ${String(numero).padStart(4, '0')}`
}

/** Resume o navegador a partir do User-Agent (ex.: "Chrome 131 · Android"), sem versão do sistema. */
export function resumirNavegador(ua: string | null | undefined): string | null {
  if (!ua) return null
  const navegador =
    ua.match(/Edg\/(\d+)/) ? `Edge ${ua.match(/Edg\/(\d+)/)![1]}` :
    ua.match(/SamsungBrowser\/(\d+)/) ? `Samsung Internet ${ua.match(/SamsungBrowser\/(\d+)/)![1]}` :
    ua.match(/OPR\/(\d+)/) ? `Opera ${ua.match(/OPR\/(\d+)/)![1]}` :
    ua.match(/Firefox\/(\d+)/) ? `Firefox ${ua.match(/Firefox\/(\d+)/)![1]}` :
    ua.match(/CriOS\/(\d+)/) ? `Chrome ${ua.match(/CriOS\/(\d+)/)![1]}` :
    ua.match(/Chrome\/(\d+)/) ? `Chrome ${ua.match(/Chrome\/(\d+)/)![1]}` :
    ua.match(/Version\/(\d+).*Safari/) ? `Safari ${ua.match(/Version\/(\d+).*Safari/)![1]}` :
    'Outro navegador'
  const sistema =
    /iPhone|iPad|iPod/.test(ua) ? 'iPhone/iPad' :
    /Android/.test(ua) ? 'Android' :
    /Windows/.test(ua) ? 'Windows' :
    /Mac OS X|Macintosh/.test(ua) ? 'Mac' :
    /Linux/.test(ua) ? 'Linux' :
    'outro sistema'
  return `${navegador} · ${sistema}`
}

/** Tipo da imagem pelos primeiros bytes (só JPEG, PNG e WebP). */
export function tipoDaImagem(bytes: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png'
  if (
    bytes.length > 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  )
    return 'image/webp'
  return null
}
