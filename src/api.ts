const configured = (import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/+$/, "");
const API_BASE = configured
  ? configured.endsWith("/api")
    ? configured
    : `${configured}/api`
  : "/api";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function apiMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Не удалось связаться с сервером";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init.headers },
  });

  if (!response.ok) {
    let code = "INTERNAL";
    let message = "Не удалось выполнить запрос";
    try {
      const body = (await response.json()) as { error?: { code?: string; message?: string } };
      code = body.error?.code ?? code;
      message = body.error?.message ?? message;
    } catch {
      // response has no JSON body
    }
    throw new ApiError(response.status, code, message);
  }

  return (await response.json()) as T;
}

export function api<T>(path: string): Promise<T> {
  return request<T>(path);
}

export function post<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method: "POST",
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

export function patch<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: "PATCH", body: JSON.stringify(body) });
}

export function getUnread(): Promise<UnreadOverview> {
  return api<UnreadOverview>("/messages/unread");
}

export function markMessagesRead(matchId: number): Promise<{ id: number; read: boolean }> {
  return post<{ id: number; read: boolean }>(`/matches/${matchId}/read`);
}

export interface BlindMessage {
  id: number;
  mine: boolean;
  body: string;
  is_system: boolean;
  created_at: string;
}

export interface BlindDatePartner {
  id: number;
  name: string;
  age: number;
  zodiac: string | null;
  city: string | null;
  gender: string | null;
  goal: string | null;
  about: string | null;
  quote: string | null;
  photo_url: string | null;
  interests: string[];
  is_demo: boolean;
}

export interface BlindDateView {
  id: number;
  status: "active" | "revealed" | "closed" | "reported";
  my_rating: "like" | "end" | null;
  their_rating: "like" | "end" | null;
  partner: BlindDatePartner | null;
  match_id: number | null;
  created_at: string;
}

export interface BlindDateState {
  status: "none" | "waiting" | "active" | "revealed" | "closed" | "reported";
  date: BlindDateView | null;
  messages: BlindMessage[];
}

export function getBlindDate(): Promise<BlindDateState> {
  return api<BlindDateState>("/blind-date");
}

export function startBlindDate(): Promise<BlindDateState> {
  return post<BlindDateState>("/blind-date/start");
}

export function leaveBlindDateQueue(): Promise<{ ok: true }> {
  return request<{ ok: true }>("/blind-date", { method: "DELETE" });
}

export function sendBlindMessage(body: string): Promise<{
  message: BlindMessage;
  reply: BlindMessage | null;
}> {
  return post("/blind-date/messages", { body });
}

export function rateBlindDate(rating: "like" | "end"): Promise<BlindDateState> {
  return post<BlindDateState>("/blind-date/rate", { rating });
}

export function reportBlindDate(reason: string): Promise<BlindDateState> {
  return post<BlindDateState>("/blind-date/report", { reason });
}

export function uploadPhoto(blob: Blob): Promise<Me> {
  return request<Me>("/me/photo", {
    method: "POST",
    body: blob,
    headers: { "Content-Type": "image/webp" },
  });
}

export function photoSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("/api/photos/")) {
    const origin = API_BASE.slice(0, -"/api".length);
    return `${origin}${url}`;
  }
  return url;
}

export interface ReferenceItem {
  id: number;
  name_ru: string;
  name_en: string;
}

export interface Reference {
  cities: ReferenceItem[];
  interests: ReferenceItem[];
}

export interface AuthResult {
  token: string;
  user: { id: number; email: string; name: string };
}

export interface Me {
  id: number;
  email: string;
  name: string;
  birth_date: string;
  phone: string | null;
  gender: string | null;
  goal: "relationships" | "friends" | "interests" | null;
  about: string | null;
  quote: string | null;
  zodiac: string | null;
  looking_for: string | null;
  photo_url: string | null;
  is_hidden: boolean;
  accept_cupid_arrows: boolean;
  city: ReferenceItem | null;
  interests: ReferenceItem[];
}

export interface DiscoverItem {
  id: number;
  name: string;
  age: number;
  gender: string | null;
  goal: "relationships" | "friends" | "interests" | null;
  about: string | null;
  quote: string | null;
  zodiac: string | null;
  photo_url: string | null;
  online: boolean;
  accepts_cupid_arrows: boolean;
  interests: string[];
  city: ReferenceItem | null;
  shared_interests_count: number;
  incoming_arrow?: {
    id: number;
    body: string;
    from_name: string;
    created_at: string;
  } | null;
}

export interface DiscoverPage {
  items: DiscoverItem[];
  next_cursor: string | null;
}

export interface ArrowView {
  id: number;
  body: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
  from: { id: number; name: string; photo_url: string | null; city: string | null };
}

export interface CupidOverview {
  limit: number;
  remaining: number;
  incoming: ArrowView[];
}

export interface ArrowResult {
  arrow: { id: number; to_user_id: number; body: string; status: string; created_at: string };
  remaining: number;
}

export interface ArrowResponse {
  status: "accepted" | "declined";
  match: { id: number } | null;
}

export function getCupid(): Promise<CupidOverview> {
  return api<CupidOverview>("/cupid");
}

export function acceptArrow(arrowId: number): Promise<ArrowResponse> {
  return post<ArrowResponse>(`/cupid/${arrowId}/accept`);
}

export function declineArrow(arrowId: number): Promise<ArrowResponse> {
  return post<ArrowResponse>(`/cupid/${arrowId}/decline`);
}

export type ReportContext = "profile" | "chat" | "blind_date" | "cupid";

export function sendReport(
  reportedId: number,
  reason: string,
  context: ReportContext = "profile",
): Promise<{ reported: true; id: number }> {
  return post<{ reported: true; id: number }>("/reports", {
    reported_id: reportedId,
    reason,
    context,
  });
}

export function blockUser(blockedId: number): Promise<{ blocked: true }> {
  return post<{ blocked: true }>("/blocks", { blocked_id: blockedId });
}

export interface Person {
  id: number;
  name: string;
  age: number;
  city: string;
  job: string;
  zodiac: string;
  quote: string;
  gender: "Женщины" | "Мужчины" | "Другое" | "Не указан";
  goal: string;
  interests: string[];
  distance: number;
  online: boolean;
  color: string;
  photo?: string;
}

export const goalLabels: Record<string, string> = {
  relationships: "Серьёзные отношения",
  friends: "Дружба",
  interests: "Общение и интересы",
};

export interface MatchProfile {
  age: number;
  zodiac: string | null;
  city: string | null;
  gender: string | null;
  goal: string | null;
  about: string | null;
  quote: string | null;
  interests: string[];
  shared_interests_count: number;
}

export interface UnreadOverview {
  senders: number;
  messages: number;
  chats: Array<{ match_id: number; unread_count: number }>;
}

export interface MatchListItem {
  id: number;
  created_at: string;
  is_new: boolean;
  unread_count: number;
  user: {
    id: number;
    name: string;
    photo_url: string | null;
    online: boolean;
    last_seen_at: string;
  };
  profile: MatchProfile;
  last_message: {
    id: number;
    sender_id: number;
    body: string;
    is_system: boolean;
    created_at: string;
  } | null;
}

export interface ChatMessage {
  id: number;
  match_id: number;
  sender_id: number;
  body: string;
  is_system: boolean;
  created_at: string;
}

export interface ListMessagesOptions {
  search?: string;
  limit?: number;
  before?: number;
}

export function listMatches(search?: string): Promise<MatchListItem[]> {
  const query = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  return api<MatchListItem[]>(`/matches${query}`);
}

export function listMessages(
  matchId: number,
  options: ListMessagesOptions = {},
): Promise<ChatMessage[]> {
  const params = new URLSearchParams();
  if (options.search?.trim()) params.set("search", options.search.trim());
  if (options.limit !== undefined) params.set("limit", String(options.limit));
  if (options.before !== undefined) params.set("before", String(options.before));
  const query = params.toString();
  return api<ChatMessage[]>(`/matches/${matchId}/messages${query ? `?${query}` : ""}`);
}

const avatarPalette = [
  "var(--avatar-1)",
  "var(--avatar-2)",
  "var(--avatar-3)",
  "var(--avatar-4)",
  "var(--avatar-5)",
];

export function matchToPerson(match: MatchListItem, index = 0): Person {
  const { profile, user } = match;
  const gender =
    profile.gender === "female"
      ? "Женщины"
      : profile.gender === "male"
        ? "Мужчины"
        : profile.gender === "other"
          ? "Другое"
          : "Не указан";

  return {
    id: user.id,
    name: user.name,
    age: profile.age,
    city: profile.city ?? "Без города",
    job: profile.about ?? "",
    zodiac: profile.zodiac ?? "",
    quote: profile.quote ?? "",
    gender,
    goal: profile.goal ? (goalLabels[profile.goal] ?? profile.goal) : "",
    interests: profile.interests,
    distance: 0,
    online: user.online,
    color: avatarPalette[index % avatarPalette.length],
    photo: photoSrc(user.photo_url) ?? undefined,
  };
}

export function getProfileCompletion(user: {
  phone?: string | null;
  city?: unknown;
  about?: string | null;
  interests?: unknown[];
  photo_url?: string | null;
  looking_for?: string | null;
  goal?: string | null;
}): number {
  return Math.min(
    100,
    40 +
      [
        Boolean(user.phone),
        Boolean(user.city),
        Boolean(user.about?.trim()),
        Boolean(user.interests && user.interests.length > 0),
        Boolean(user.photo_url),
        Boolean(user.looking_for?.trim()),
        Boolean(user.goal),
      ].filter(Boolean).length *
        10,
  );
}
