import { describe, expect, test } from "bun:test";
import {
	buildSnoozeActionGdbusArray,
	handleNotificationActionInvoked,
	parseDbusMonitorActionInvoked,
	parseGdbusNotifyId,
} from "./linuxNotificationSnooze";

describe("linuxNotificationSnooze", () => {
	test("buildSnoozeActionGdbusArray alterna id e rótulo", () => {
		const arr = buildSnoozeActionGdbusArray();
		expect(arr).toContain("snooze-5");
		expect(arr).toContain("Adiar 5 min");
	});

	test("parseGdbusNotifyId", () => {
		expect(parseGdbusNotifyId("(uint32 42,)")).toBe(42);
		expect(parseGdbusNotifyId("()")).toBeNull();
	});

	test("parseDbusMonitorActionInvoked", () => {
		const block = [
			"signal ... member=ActionInvoked",
			"   uint32 7",
			'   string "snooze-15"',
		];
		expect(parseDbusMonitorActionInvoked(block)).toEqual({
			notifyId: 7,
			actionKey: "snooze-15",
		});
	});

	test("handleNotificationActionInvoked ignora ação desconhecida", () => {
		expect(handleNotificationActionInvoked(1, "unknown")).toBe(false);
	});

	test("handleNotificationActionInvoked sem contexto pendente", () => {
		expect(handleNotificationActionInvoked(404, "snooze-5")).toBe(false);
	});
});