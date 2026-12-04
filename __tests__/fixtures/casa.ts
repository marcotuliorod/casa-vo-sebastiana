// A Casa de Vó Sebastiana (negócio nº 1) como dados de teste: os mesmos valores
// gravados nas migrações 0010, 0012, 0016, 0017 e 0018. O código do sistema não
// conhece a Casa; ela é só um negócio no banco.
import type { Identidade, Termos } from '@/lib/negocio/identidade'

export const TERMOS_CASA: Termos = {
  profissional: 'médium',
  profissionais: 'médiuns',
  cliente: 'consulente',
  clientes: 'consulentes',
}

export const IDENTIDADE_CASA: Identidade = {
  nome: 'Casa de Vó Sebastiana',
  apelido: 'Casa',
  genero: 'f',
  descricao: 'Um espaço de acolhimento espiritual, fé e cura pela tradição da Umbanda.',
  segmento: 'Umbanda',
  tituloSite: 'Casa de Vó Sebastiana — Agendamento Espiritual',
  servicoSensivel: 'atendimento espiritual na Umbanda',
  despedida: 'Que a energia do Orixá abençoe você!',
  despedidaProfissional: 'Que a energia guie seu trabalho!',
  logoHorizontal: '/negocios/casa-vo-sebastiana/logo-horizontal.png',
  logoVertical: '/negocios/casa-vo-sebastiana/logo-vertical.png',
  corPrincipal: '#2D69AA',
  icone: '/negocios/casa-vo-sebastiana/icone-180.png',
  imagemCompartilhar: '/negocios/casa-vo-sebastiana/compartilhar.jpg',
  imagemCompartilharAlt:
    'Casa de Vó Sebastiana: ilustração de uma senhora segurando uma vela acesa, com o nome da Casa.',
  termos: TERMOS_CASA,
}
