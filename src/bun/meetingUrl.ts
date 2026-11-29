const HTTP_URL_RE = /https?:\/\/[^\s<>"')\]]+/i;

const MEETING_HOST_RE =
	/(?:meet\.google\.com|zoom\.us|teams\.microsoft\.com|webex\.com)/i;

export function normalizeExternalUrl(
	raw: string | undefined | null,
): string | null {
	if (!raw?.trim()) return null;
	const trimmed = raw.trim();
	const embedded = trimmed.match(HTTP_URL_RE);
	const candidate = embedded?.[0] ?? (HTTP_URL_RE.test(trimmed) ? trimmed : null);
	if (!candidate) return null;
	try {
		const u = new URL(candidate);
		if (u.protocol !== "http:" && u.protocol !== "https:") return null;
		return u.href;
	} catch {
		return null;
	}
}

export interface GoogleMeetingSource {
	hangoutLink?: string;
	location?: string;
	description?: string;
	conferenceData?: {
		entryPoints?: { entryPointType?: string; uri?: string }[];
	};
}

/** Prioridade: vídeo em conferenceData → hangoutLink → location URL → URL de reunião na descrição. */
export function extractMeetingUrlFromGoogleEvent(
	ev: GoogleMeetingSource,
): string | null {
	const entryPoints = ev.conferenceData?.entryPoints ?? [];
	for (const ep of entryPoints) {
		if (ep.entryPointType === "video" && ep.uri) {
			const u = normalizeExternalUrl(ep.uri);
			if (u) return u;
		}
	}
	for (const ep of entryPoints) {
		if (ep.uri) {
			const u = normalizeExternalUrl(ep.uri);
			if (u) return u;
		}
	}
	const hangout = normalizeExternalUrl(ev.hangoutLink);
	if (hangout) return hangout;
	const loc = normalizeExternalUrl(ev.location);
	if (loc) return loc;
	const desc = ev.description ?? "";
	const urls = desc.match(new RegExp(HTTP_URL_RE.source, "gi")) ?? [];
	for (const candidate of urls) {
		const u = normalizeExternalUrl(candidate);
		if (u && MEETING_HOST_RE.test(u)) return u;
	}
	return null;
}