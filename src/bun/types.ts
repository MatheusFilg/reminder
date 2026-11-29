export type RecurrenceType = "once" | "daily" | "weekly" | "monthly";
export type RecurrenceEndType = "never" | "until";
export type ReminderFilter = "active" | "completed";
export type ListGroup = "today" | "tomorrow" | "upcoming" | "past";

export interface ReminderRow {
	id: number;
	name: string;
	description: string;
	recurrence_type: RecurrenceType;
	starts_at: string;
	weekly_days: string | null;
	recurrence_end_type: RecurrenceEndType;
	recurrence_end_date: string | null;
	is_paused: number;
	is_completed: number;
	all_day: number;
	created_at: string;
	updated_at: string;
}

export interface ReminderInput {
	name: string;
	description: string;
	recurrenceType: RecurrenceType;
	startsAt: string;
	weeklyDays: number[];
	recurrenceEndType: RecurrenceEndType;
	recurrenceEndDate: string | null;
	alertOffsetsMinutes: number[];
	allDay: boolean;
}

export type ImportedEventSource = "ics" | "google";

export interface ImportedEventRow {
	id: number;
	external_id: string;
	summary: string;
	description: string;
	starts_at: string;
	ends_at: string | null;
	all_day: number;
	source: ImportedEventSource;
	imported_at: string;
	raw_snippet: string | null;
	meeting_url: string | null;
}

export interface ReminderListItem {
	id: number;
	name: string;
	description: string;
	recurrenceType: RecurrenceType;
	nextOccurrence: string;
	nextOccurrenceLabel: string;
	group: ListGroup;
	alertOffsetsMinutes: number[];
	isPaused: boolean;
	allDay: boolean;
	source?: "local" | "ics" | "google";
	readOnly?: boolean;
	/** Título original importado (tooltip). */
	nameFull?: string;
	/** Tags de contexto (ex.: Feriado). */
	displayTags?: string[];
	/** Link de videoconferência (eventos importados). */
	meetingUrl?: string;
}

export type ThemeMode = "system" | "light" | "dark";
export type ThemePackId = "default" | "paradox";

export const GOOGLE_CALENDAR_SYNC_INTERVAL_MINUTES = [5, 15, 30, 60] as const;
export type GoogleCalendarSyncIntervalMinutes =
	(typeof GOOGLE_CALENDAR_SYNC_INTERVAL_MINUTES)[number];

export interface AppSettings {
	autostart: boolean;
	pausedGlobally: boolean;
	missedAlertHours: number;
	pinned: boolean;
	theme: ThemeMode;
	themePack: ThemePackId;
	googleCalendarSyncIntervalMinutes: GoogleCalendarSyncIntervalMinutes;
	/** Último arquivo .ics importado por caminho (reimportar). */
	lastIcsFilePath: string;
}

export interface AlertPreset {
	label: string;
	minutes: number;
}

export interface SnoozePreset {
	label: string;
	minutes: number;
}

export const ALERT_PRESETS: AlertPreset[] = [
	{ label: "Na hora", minutes: 0 },
	{ label: "15 minutos antes", minutes: 15 },
	{ label: "30 minutos antes", minutes: 30 },
	{ label: "1 hora antes", minutes: 60 },
	{ label: "2 horas antes", minutes: 120 },
	{ label: "1 dia antes", minutes: 1440 },
	{ label: "2 dias antes", minutes: 2880 },
	{ label: "1 semana antes", minutes: 10080 },
];

export const SNOOZE_PRESETS: SnoozePreset[] = [
	{ label: "5 min", minutes: 5 },
	{ label: "15 min", minutes: 15 },
	{ label: "30 min", minutes: 30 },
	{ label: "1 hora", minutes: 60 },
	{ label: "1 dia", minutes: 1440 },
];

export const WEEKDAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
