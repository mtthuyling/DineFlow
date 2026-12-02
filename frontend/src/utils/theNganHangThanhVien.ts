export interface SavedBankCard {
  id: string;
  bankName: string;
  cardBrand: 'Visa' | 'Mastercard' | 'Napas';
  last4: string;
  holderName: string;
  expiry: string;
  addedAt: number;
}

const storageKey = (memberId: string) => `df_member_cards:${memberId}`;

export function getMemberCards(memberId: string): SavedBankCard[] {
  if (!memberId) return [];
  try {
    const raw = localStorage.getItem(storageKey(memberId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addMemberCard(
  memberId: string,
  input: {
    bankName: string;
    cardBrand: 'Visa' | 'Mastercard' | 'Napas';
    cardNumber: string;
    holderName: string;
    expiry: string;
  },
): SavedBankCard {
  const digitsOnly = input.cardNumber.replace(/\D/g, '');
  const last4 = digitsOnly.slice(-4).padStart(4, '0');
  const card: SavedBankCard = {
    id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    bankName: input.bankName.trim().slice(0, 60) || 'Ngân hàng nội địa',
    cardBrand: input.cardBrand,
    last4,
    holderName: input.holderName.trim().toUpperCase().slice(0, 60) || 'CHU THE',
    expiry: input.expiry.trim().slice(0, 5),
    addedAt: Date.now(),
  };

  const next = [card, ...getMemberCards(memberId)].slice(0, 5);
  try {
    localStorage.setItem(storageKey(memberId), JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return card;
}

export function removeMemberCard(memberId: string, cardId: string): SavedBankCard[] {
  const next = getMemberCards(memberId).filter(c => c.id !== cardId);
  try {
    localStorage.setItem(storageKey(memberId), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}
