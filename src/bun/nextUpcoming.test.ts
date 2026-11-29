import { describe, expect, test } from "bun:test";
import {
	findNextUpcoming,
	truncateTrayLabel,
	type NextUpcomingDeps,
} from "./nextUpcoming";
import type { AppSettings, ImportedEventRow, ReminderRow } from "./types";

const defaultSettings: AppSettings = {
	autostart: false,
	pausedGlobally: false,
	missedAlertHours: 4,
	pinned: false,
	theme: "system",
	themePack: "default",
	googleCalendarSyncIntervalMinutes: 30,
};

function importedRow(
	overrides: Partial<ImportedEventRow> & { starts_at: string },
): ImportedEventRow {
	return {
		id: 1,
		external_id: "e1",
		summary: "Reunião",
		description: "",
		starts_at: overrides.starts_at,
		ends_at: null,
		all_day: 0,
		source: "google",
		raw_snippet: null,
		meeting_url: null,
		created_at: "2026-01-01T00:00:00.000Z",
		updated_at: "2026-01-01T00:00:00.000Z",
		...overrides,
	};
}

function reminderRow(
	overrides: Partial<ReminderRow> & { starts_at: string; name: string },
): ReminderRow {
	return {
		id: 1,
		name: overrides.name,
		description: "",
		recurrence_type: "once",
		starts_at: overrides.starts_at,
		weekly_days: null,
		recurrence_end_type: "never",
		recurrence_end_date: null,
		is_paused: 0,
		is_completed: 0,
		all_day: 0,
		created_at: "2026-01-01T00:00:00.000Z",
		updated_at: "2026-01-01T00:00:00.000Z",
		...overrides,
	};
}

function deps(
	partial: Partial<NextUpcomingDeps> & {
		completedByReminderId?: Map<number, Set<string>>;
	},
): NextUpcomingDeps {
	const completed = partial.completedByReminderId ?? new Map<number, Set<string>>();
	return {
		now: partial.now ?? new Date("2026-06-15T14:00:00.000Z"),
		settings: partial.settings ?? defaultSettings,
		getAllReminders: partial.getAllReminders ?? (() => []),
		getCompletedOccurrences:
			partial.getCompletedOccurrences ??
			((id) => completed.get(id) ?? new Set()),
		listImportedInWindowDb: partial.listImportedInWindowDb ?? (() => []),
	};
}

describe("nextUpcoming", () => {
	test("escolhe o compromisso mais cedo entre local e importado", () => {
		const now = new Date("2026-06-15T14:00:00.000Z");
		const next = findNextUpcoming(
			deps({
				now,
				getAllReminders: () => [
					reminderRow({
						id: 1,
						name: "Local",
						starts_at: "2026-06-15T16:00:00.000Z",
					}),
				],
				listImportedInWindowDb: () => [
					importedRow({
						id: 2,
						summary: "Call",
						starts_at: "2026-06-15T15:00:00.000Z",
						meeting_url: "https://meet.google.com/abc-defg-hij",
					}),
				],
			}),
		);
		expect(next?.title).toBe("Call");
		expect(next?.meetingUrl).toBe("https://meet.google.com/abc-defg-hij");
	});

	test("pausa global exclui lembretes locais", () => {
		const next = findNextUpcoming(
			deps({
				settings: { ...defaultSettings, pausedGlobally: true },
				getAllReminders: () => [
					reminderRow({
						name: "Local",
						starts_at: "2026-06-15T15:00:00.000Z",
					}),
				],
				listImportedInWindowDb: () => [
					importedRow({
						summary: "ICS",
						starts_at: "2026-06-15T18:00:00.000Z",
					}),
				],
			}),
		);
		expect(next?.title).toBe("ICS");
	});

	test("lembrete pausado não entra na disputa", () => {
		const next = findNextUpcoming(
			deps({
				getAllReminders: () => [
					reminderRow({
						name: "Pausado",
						is_paused: 1,
						starts_at: "2026-06-15T15:00:00.000Z",
					}),
					reminderRow({
						id: 2,
						name: "Ativo",
						starts_at: "2026-06-15T17:00:00.000Z",
					}),
				],
			}),
		);
		expect(next?.title).toBe("Ativo");
	});

	test("truncateTrayLabel encurta títulos longos", () => {
		const long = "A".repeat(80);
		expect(truncateTrayLabel(long)).toHaveLength(56);
		expect(truncateTrayLabel(long).endsWith("…")).toBe(true);
	});
});