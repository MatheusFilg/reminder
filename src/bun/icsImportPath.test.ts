import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { describe, expect, test } from "bun:test";
import { readIcsTextFromPath } from "./icsImportPath";

describe("icsImportPath", () => {
	test("readIcsTextFromPath lê arquivo existente", () => {
		const dir = mkdtempSync(join(tmpdir(), "reminder-ics-"));
		const file = join(dir, "cal.ics");
		writeFileSync(file, "BEGIN:VCALENDAR\nEND:VCALENDAR\n", "utf-8");
		expect(readIcsTextFromPath(file)).toContain("VCALENDAR");
	});

	test("readIcsTextFromPath erro se ausente", () => {
		expect(() => readIcsTextFromPath("/tmp/reminder-nope-ics-404.ics")).toThrow(
			/não encontrado/i,
		);
	});
});