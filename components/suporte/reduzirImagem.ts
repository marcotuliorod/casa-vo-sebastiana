// Reduz a imagem da tela no navegador antes do envio: maior lado com até
// PRINT_MAIOR_LADO pixels, em JPEG. Também tira os dados escondidos da foto
// (local, aparelho), porque a imagem é redesenhada do zero.

import { PRINT_MAIOR_LADO, PRINT_MAX_BYTES } from '@/lib/suporte/chamados'

function carregar(arquivo: File): Promise<HTMLImageElement> {
  return new Promise((resolver, rejeitar) => {
    const url = URL.createObjectURL(arquivo)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolver(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      rejeitar(new Error('imagem inválida'))
    }
    img.src = url
  })
}

function paraBlob(canvas: HTMLCanvasElement, qualidade: number): Promise<Blob | null> {
  return new Promise((resolver) => canvas.toBlob(resolver, 'image/jpeg', qualidade))
}

/** Devolve a imagem reduzida, ou null se não deu para ler o arquivo como imagem. */
export async function reduzirImagem(arquivo: File): Promise<File | null> {
  let img: HTMLImageElement
  try {
    img = await carregar(arquivo)
  } catch {
    return null
  }
  const escala = Math.min(1, PRINT_MAIOR_LADO / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * escala))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * escala))
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  for (const qualidade of [0.82, 0.7, 0.55, 0.4]) {
    const blob = await paraBlob(canvas, qualidade)
    if (blob && blob.size <= PRINT_MAX_BYTES) return new File([blob], 'tela.jpg', { type: 'image/jpeg' })
  }
  return null
}
