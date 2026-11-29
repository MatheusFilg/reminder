import { snoozeReminder } from "./db";
import { runSchedulerTick } from "./scheduler";

/** Presets na notificação desktop (só lembretes locais). */
export const NOTIFICATION_SNOOZE_ACTIONS = [
	{ key: "snooze-5", label: "Adiar 5 min", minutes: 5 },
	{ key: "snooze-15", label: "Adiar 15 min", minutes: 15 },
	{ key: "snooze-60", label: "Adiar 1 h", minutes: 60 },
] as const;

export interface PendingNotificationContext {
	reminderId: number;
	occurrenceAt: string;
	minutesBefore: number;
}

const pendingByNotifyId = new Map<number, PendingNotificationContext>();

let listenerStarted = false;
let onSnoozed: (() => void) | null = null;

export function setNotificationSnoozeCallback(cb: (() => void) | null) {
	onSnoozed = cb;
}

export function registerPendingNotification(
	notifyId: number,
	ctx: PendingNotificationContext,
) {
	pendingByNotifyId.set(notifyId, ctx);
}

export function buildSnoozeActionGdbusArray(): string[] {
	const flat: string[] = [];
	for (const a of NOTIFICATION_SNOOZE_ACTIONS) {
		flat.push(a.key, a.label);
	}
	return flat;
}

export function parseGdbusNotifyId(stdout: string): number | null {
	const match = stdout.match(/\(uint32\s+(\d+)/);
	if (!match) return null;
	const id = Number(match[1]);
	return Number.isFinite(id) ? id : null;
}

function snoozeMinutesForAction(actionKey: string): number | null {
	for (const a of NOTIFICATION_SNOOZE_ACTIONS) {
		if (a.key === actionKey) return a.minutes;
	}
	return null;
}

export function handleNotificationActionInvoked(
	notifyId: number,
	actionKey: string,
): boolean {
	const snoozeMinutes = snoozeMinutesForAction(actionKey);
	if (snoozeMinutes === null) return false;
	const ctx = pendingByNotifyId.get(notifyId);
	pendingByNotifyId.delete(notifyId);
	if (!ctx) return false;
	snoozeReminder(
		ctx.reminderId,
		ctx.occurrenceAt,
		ctx.minutesBefore,
		snoozeMinutes,
	);
	runSchedulerTick();
	onSnoozed?.();
	return true;
}

/** Interpreta saída do dbus-monitor para ActionInvoked. */
export function parseDbusMonitorActionInvoked(lines: string[]): {
	notifyId: number;
	actionKey: string;
} | null {
	let member: string | null = null;
	const body: string[] = [];
	for (const line of lines) {
		const m = line.match(/member=([A-Za-z0-9]+)/);
		if (m) member = m[1];
		const str = line.match(/^\s+string "([^"]*)"/);
		if (str) body.push(str[1]);
		const num = line.match(/^\s+uint32 (\d+)/);
		if (num) body.unshift(num[1]);
	}
	if (member !== "ActionInvoked" || body.length < 2) return null;
	const notifyId = Number(body[0]);
	const actionKey = body[1];
	if (!Number.isFinite(notifyId) || !actionKey) return null;
	return { notifyId, actionKey };
}

export function linuxSnoozeActionsAvailable(): boolean {
	if (process.platform !== "linux") return false;
	try {
		const which = Bun.spawnSync(["which", "gdbus"], { stdout: "pipe" });
		if (which.exitCode !== 0) return false;
		const mon = Bun.spawnSync(["which", "dbus-monitor"], { stdout: "pipe" });
		return mon.exitCode === 0;
	} catch {
		return false;
	}
}

export function startLinuxNotificationActionListener() {
	if (listenerStarted || !linuxSnoozeActionsAvailable()) return;
	listenerStarted = true;
	const proc = Bun.spawn(
		[
			"dbus-monitor",
			"--session",
			"type='signal',interface='org.freedesktop.Notifications',member='ActionInvoked'",
		],
		{ stdout: "pipe", stderr: "ignore" },
	);
	const reader = proc.stdout.getReader();
	const decoder = new TextDecoder();
	let buffer = "";

	void (async () => {
		try {
			for (;;) {
				const { value, done } = await reader.read();
				if (done) break;
				buffer += decoder.decode(value, { stream: true });
				let idx: number;
				while ((idx = buffer.indexOf("\n\n")) !== -1) {
					const block = buffer.slice(0, idx);
					buffer = buffer.slice(idx + 2);
					const lines = block.split("\n");
					const parsed = parseDbusMonitorActionInvoked(lines);
					if (parsed) {
						handleNotificationActionInvoked(
							parsed.notifyId,
							parsed.actionKey,
						);
					}
				}
			}
		} catch {
			// listener encerrado
		} finally {
			reader.releaseLock();
		}
	})();
}