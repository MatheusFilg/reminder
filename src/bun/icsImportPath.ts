import { existsSync, readFileSync } from "fs";
import { prepareIcsImport } from "./icsImport";
import { upsertImportedEvents } from "./importedEvents";
import type { Database } from "bun:sqlite";

export function readIcsTextFromPath(path: string): string {
	const trimmed = path.trim();
	if (!trimmed) {
		throw new Error("Caminho do arquivo vazio.");
	}
	if (!existsSync(trimmed)) {
		throw new Error("Arquivo não encontrado. Verifique o caminho.");
	}
	return readFileSync(trimmed, "utf-8");
}

export function importIcsTextIntoDb(
	database: Database,
	text: string,
	now = new Date(),
) {
	const prepared = prepareIcsImport(text, now);
	if (prepared.error) {
		return {
			imported: 0,
			skipped: prepared.skipped,
			error: prepared.error,
		};
	}
	const { imported, updated } = upsertImportedEvents(database, prepared.events);
	return {
		imported: imported + updated,
		skipped: prepared.skipped,
		error: undefined as string | undefined,
	};
}

export async function pickIcsFilePathWithZenity(): Promise<string | null> {
	try {
		const proc = Bun.spawn(
			[
				"zenity",
				"--file-selection",
				"--title=Importar calendário (.ics)",
				"--file-filter=Arquivo iCalendar | *.ics",
			],
			{ stdout: "pipe", stderr: "ignore" },
		);
		const stdout = await new Response(proc.stdout).text();
		const code = await proc.exited;
		if (code !== 0) return null;
		const path = stdout.trim();
		return path || null;
	} catch {
		return null;
	}
}