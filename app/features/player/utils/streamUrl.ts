import { isLocalStreamUrl } from '@/features/player/utils/localStream';

import type {
  StoredStreamTicket,
  StreamTicketResponse
} from '@/features/player/types/player.types';

let storedTicket: StoredStreamTicket | null = null;
let pendingTicket: Promise<string | null> | null = null;
let pendingOwner: string | null = null;

async function requestTicket(owner: string): Promise<string | null> {
  try {
    const response = await $fetch<StreamTicketResponse>(useApiUrl('/api/stream/ticket'));
    if (!response?.ticket) return null;
    storedTicket = {
      owner,
      value: response.ticket,
      refreshAt: Date.now() + response.expiresInMs / 2
    };
    return response.ticket;
  } catch {
    return null;
  }
}

async function getTicket(): Promise<string | null> {
  const user = useAuthStore().currentUser;
  if (!user || user.isDemo) return null;

  if (storedTicket?.owner === user.sub && Date.now() < storedTicket.refreshAt) {
    return storedTicket.value;
  }

  if (!pendingTicket || pendingOwner !== user.sub) {
    pendingOwner = user.sub;
    const request = requestTicket(user.sub).finally(() => {
      if (pendingTicket === request) pendingTicket = null;
    });
    pendingTicket = request;
  }
  return pendingTicket;
}

export function resetStreamTicket(): void {
  storedTicket = null;
  pendingTicket = null;
  pendingOwner = null;
}

export async function signStreamUrl(url: string): Promise<string> {
  if (isLocalStreamUrl(url)) return url;
  const unsignedUrl = url.replace(/&ticket=[^&]*/, '');
  const ticket = await getTicket();
  return ticket ? `${unsignedUrl}&ticket=${encodeURIComponent(ticket)}` : unsignedUrl;
}
