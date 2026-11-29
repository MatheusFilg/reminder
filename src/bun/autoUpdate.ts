import { Updater } from "electrobun/bun";
import { join } from "path";

/**
 * Auto-update em duas fases (stable):
 * 1) Primeira abertura com update: baixa o .tar em background (app segue na versão atual).
 * 2) Próxima abertura (após Sair): se o .tar já existe, aplica antes da UI e reinicia.
 */
export async function maybeAutoUpdateOnStartup(): Promise<void> {
	try {
		const local = await Updater.getLocalInfo();
		if (!local.channel || local.channel === "dev") return;
		if (!local.baseUrl?.trim()) return;

		const check = await Updater.checkForUpdate();
		if (!check.updateAvailable) return;

		const appDataFolder = await Updater.appDataFolder();
		const latestTarPath = join(
			appDataFolder,
			"self-extraction",
			`${check.hash}.tar`,
		);
		const tarReady = await Bun.file(latestTarPath).exists();

		if (tarReady) {
			await Updater.downloadUpdate();
			await Updater.applyUpdate();
			return;
		}

		void Updater.downloadUpdate().catch((error) => {
			console.warn("[Reminder] Auto-update download:", error);
		});
	} catch (error) {
		console.warn("[Reminder] Auto-update:", error);
	}
}