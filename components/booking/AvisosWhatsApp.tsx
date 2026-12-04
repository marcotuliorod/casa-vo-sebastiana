'use client'

/**
 * Pedido opcional dos avisos pelo WhatsApp (confirmação, lembrete, remarcação e
 * cancelamento). Só aparece quando o negócio ligou os avisos; desmarcado por padrão,
 * porque o WhatsApp exige que a pessoa peça para receber.
 */
export function AvisosWhatsApp() {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-gray-200 bg-white p-3">
      <input type="hidden" name="whatsapp_oferecido" value="sim" />
      <input
        id="whatsapp"
        name="whatsapp"
        type="checkbox"
        value="sim"
        className="mt-0.5 h-5 w-5 flex-shrink-0 accent-brand-dark"
      />
      <label htmlFor="whatsapp" className="text-sm leading-relaxed text-gray-700">
        Quero receber os avisos deste agendamento também pelo WhatsApp, no telefone informado
        (confirmação, lembrete, mudança de horário e cancelamento). O envio usa o WhatsApp,
        serviço da Meta que fica fora do Brasil.
      </label>
    </div>
  )
}
