import { sendLeadFallbackEmail } from './email';
import { kabariAdminLead, sendFonnteMessage } from './fonnte';
import type { DepsKabarLead } from './kabarLead';

/**
 * Efek samping sungguhan untuk kabariLead(). Saat ini hanya dipakai route
 * chat-lead; route pendaftaran bootcamp sengaja dibiarkan karena
 * pendaftarannya sudah ditutup.
 */
export const depsKabarLead: DepsKabarLead = {
  kirimWaTerbatas: kabariAdminLead,
  kirimWa: sendFonnteMessage,
  kirimEmail: sendLeadFallbackEmail,
  log: (pesan, err) => console.error(pesan, err ?? ''),
};
