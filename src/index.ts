import { env } from "cloudflare:workers";

export default {
	async fetch(request: Request) {
		return await env.ASSETS.fetch(request);
	},
} satisfies ExportedHandler;
