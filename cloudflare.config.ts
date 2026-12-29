import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "url-shortener",
		compatibilityDate: "2026-12-17",
		entrypoint,
		observability: {
			enabled: true,
			logs: { enabled: true },
			traces: { enabled: true, headSamplingRate: 0.05 },
			issues: { enabled: true },
		},
		env: {
			ASSETS: bindings.assets(),
			URL_PATH_MAP: bindings.kv({
				id: '28b6cd9f013f4158a5bf89acdb16d159',
				dev: { remote: true },
			}),
		},
		assets: {
			htmlHandling: 'drop-trailing-slash',
			notFoundHandling: '404-page',
			runWorkerFirst: ['/*'],
		},
	},
});
