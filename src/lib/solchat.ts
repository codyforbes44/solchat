export type Profile = {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  wallet_address: string | null;
};

export type ChatMessage = {
  id: string;
  body: string;
  created_at: string;
  sender_id: string;
  reply_to: string | null;
};


export function shortAddress(address: string | null | undefined, size = 4) {
  if (!address) return "";
  if (address.length <= size * 2 + 3) return address;
  return `${address.slice(0, size)}…${address.slice(-size)}`;
}

export function messageTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();
  if (isToday) return "Today";
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

/** Deterministic gradient angle per person, so avatars stay recognisable. */
export function avatarSeed(id: string) {
  let sum = 0;
  for (const char of id) sum = (sum + char.charCodeAt(0)) % 360;
  return sum;
}
