import { Utils } from "electrobun/bun";
import {
	buildSnoozeActionGdbusArray,
	linuxSnoozeActionsAvailable,
	parseGdbusNotifyId,
	registerPendingNotification,
	type PendingNotificationContext,
} from "./linuxNotificationSnooze";

/**
 * Mostra notificação visual no Linux.
 * notify-send costuma falhar em alguns ambientes (ex.: libnotify desalinhada);
 * o app usa a API nativa do Electrobun e, se preciso, gdbus.
 */
export async function showLinuxDesktopNotification(
	title: string,
	body: string,
	subtitle = "Reminder",
): Promise<boolean> {
	try {
		Utils.showNotification({
			title,
			body,
			subtitle,
			silent: true,
		});
		return true;
	} catch {
		// continua para fallbacks
	}

	const gdbusId = await tryGdbusNotify(title, body);
	if (gdbusId !== null) return true;

	return tryNotifySend(title, body);
}

export async function showLinuxDesktopNotificationWithSnooze(
	title: string,
	body: string,
	ctx: PendingNotificationContext,
	subtitle = "Reminder",
): Promise<boolean> {
	if (!linuxSnoozeActionsAvailable()) {
		return showLinuxDesktopNotification(title, body, subtitle);
	}
	const actions = buildSnoozeActionGdbusArray();
	const notifyId = await tryGdbusNotify(title, body, actions);
	if (notifyId === null) {
		return showLinuxDesktopNotification(title, body, subtitle);
	}
	registerPendingNotification(notifyId, ctx);
	return true;
}

async function tryGdbusNotify(
	title: string,
	body: string,
	actionArgs: string[] = [],
): Promise<number | null> {
	try {
		const actionsJson = JSON.stringify(actionArgs);
		const proc = Bun.spawn(
			[
				"gdbus",
				"call",
				"--session",
				"--dest",
				"org.freedesktop.Notifications",
				"--object-path",
				"/org/freedesktop/Notifications",
				"--method",
				"org.freedesktop.Notifications.Notify",
				"Reminder",
				"0",
				"dialog-information",
				title,
				body,
				actionsJson,
				"{}",
				"-1",
			],
			{ stdout: "pipe", stderr: "pipe" },
		);
		const stdout = await new Response(proc.stdout).text();
		const code = await proc.exited;
		if (code !== 0) return null;
		return parseGdbusNotifyId(stdout);
	} catch {
		return null;
	}
}

async function tryNotifySend(title: string, body: string): Promise<boolean> {
	try {
		const proc = Bun.spawn(
			[
				"notify-send",
				"--app-name=Reminder",
				"--icon=dialog-information",
				"--urgency=normal",
				title,
				body,
			],
			{ stdout: "ignore", stderr: "pipe" },
		);
		const code = await proc.exited;
		return code === 0;
	} catch {
		return false;
	}
}
