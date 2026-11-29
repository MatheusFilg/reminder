import {
	getAllReminders,
	getCompletedOccurrences,
	getSettings,
	listImportedInWindowDb,
} from "./db";
import { formatImportedEventTitle } from "./importedDisplay";
import { normalizeExternalUrl } from "./meetingUrl";
import {
	formatOccurrenceLabel,
	getListGroup,
	getNextOccurrence,
	isAllDay,
	startOfDay,
} from "./recurrence";
import { importedListWindow } from "./scheduler";
import type { AppSettings, ImportedEventRow, ReminderRow } from "./types";

export type NextUpcoming = {
	title: string;
	timeLabel: string;
	meetingUrl: string | null;
	startsAt: string;
};

function isOnceFinished(reminder: ReminderRow, now: Date): boolean {
	if (reminder.recurrence_type !== "once") return false;
	if (reminder.is_completed) return true;
	if (isAllDay(reminder)) {
		return (
			startOfDay(new Date(reminder.starts_at)).getTime() <
			startOfDay(now).getTime()
		);
	}
	return new Date(reminder.starts_at) <= now;
}

type Candidate = { startsAt: Date; upcoming: NextUpcoming };

function localCandidate(
	reminder: ReminderRow,
	now: Date,
	completedFor: (id: number) => Set<string>,
): Candidate | null {
	if (reminder.is_paused) return null;
	if (isOnceFinished(reminder, now)) return null;
	const completed = completedFor(reminder.id);
	const next = getNextOccurrence(reminder, completed, now);
	if (!next) return null;
	if (getListGroup(next, now) === "past") return null;
	return {
		startsAt: next,
		upcoming: {
			title: reminder.name,
			timeLabel: formatOccurrenceLabel(next, now, {
				allDay: isAllDay(reminder),
			}),
			meetingUrl: null,
			startsAt: next.toISOString(),
		},
	};
}

function importedCandidate(row: ImportedEventRow, now: Date): Candidate | null {
	const occurrence = new Date(row.starts_at);
	if (getListGroup(occurrence, now) === "past") return null;
	const display = formatImportedEventTitle(row.summary);
	const meetingUrl = row.meeting_url
		? normalizeExternalUrl(row.meeting_url)
		: null;
	return {
		startsAt: occurrence,
		upcoming: {
			title: display.title,
			timeLabel: formatOccurrenceLabel(occurrence, now, {
				allDay: row.all_day === 1,
			}),
			meetingUrl,
			startsAt: occurrence.toISOString(),
		},
	};
}

export type NextUpcomingDeps = {
	now?: Date;
	settings: AppSettings;
	getAllReminders: () => ReminderRow[];
	getCompletedOccurrences: (reminderId: number) => Set<string>;
	listImportedInWindowDb: (fromIso: string, toIso: string) => ImportedEventRow[];
};

function collectCandidates(deps: NextUpcomingDeps): Candidate[] {
	const now = deps.now ?? new Date();
	const candidates: Candidate[] = [];

	if (!deps.settings.pausedGlobally) {
		for (const reminder of deps.getAllReminders()) {
			const c = localCandidate(reminder, now, deps.getCompletedOccurrences);
			if (c) candidates.push(c);
		}
	}

	const { fromIso, toIso } = importedListWindow(
		now,
		deps.settings.missedAlertHours,
	);
	for (const row of deps.listImportedInWindowDb(fromIso, toIso)) {
		const c = importedCandidate(row, now);
		if (c) candidates.push(c);
	}

	return candidates;
}

export function findNextUpcoming(deps: NextUpcomingDeps): NextUpcoming | null {
	const now = deps.now ?? new Date();
	const candidates = collectCandidates({ ...deps, now });
	if (candidates.length === 0) return null;
	candidates.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
	return candidates[0]!.upcoming;
}

export function getNextUpcoming(now = new Date()): NextUpcoming | null {
	return findNextUpcoming({
		now,
		settings: getSettings(),
		getAllReminders,
		getCompletedOccurrences,
		listImportedInWindowDb,
	});
}

export function truncateTrayLabel(text: string, maxLen = 56): string {
	const trimmed = text.trim();
	if (trimmed.length <= maxLen) return trimmed;
	return `${trimmed.slice(0, maxLen - 1).trimEnd()}…`;
}