import { env } from "cloudflare:workers";
import * as v from 'valibot';

const FORBIDDEN_SLUGS = ['admin', 'api'];
const SlugSchema = v.pipe(
	v.string(),
	v.trim(),
	v.toLowerCase(),
	v.regex(/^[a-z0-9][a-z0-9_-]*$/),
	v.check((input) => !FORBIDDEN_SLUGS.includes(input)),
);

function respondWithUnknown(){
	return Response.json(
		{ error: 'Unknown', details: 'Internal Server Error' },
		{ status: 500 },
	);
}

function respondWithBadRequest(err: Error) {
	return Response.json(
		{ error: err.name, details: err.message },
		{ status: 400 },
	);
}

export default {
	async fetch(request: Request) {
		const { pathname } = new URL(request.url);
		const method = request.method;

		if (pathname === '/api/link') {
			if (method === 'GET') {
				try {
					const inputObject = v.safeParse(SlugSchema, new URL(request.url).searchParams.get('slug'));
					if (!inputObject.success)
						throw new Error('Uh oh! Invalid input. Please try again.');

					const existingRedirectUrl = await env.URL_PATH_MAP.get(inputObject.output, 'text');
					return Response.json(
						{ message: existingRedirectUrl === null ? 'Available' : 'Not Available' },
						{ status: 200 },
					);
				} catch (err) {
					if (err instanceof Error)
						return respondWithBadRequest(err);
					return respondWithUnknown();
				}
			}
		}

		return await env.ASSETS.fetch(request);
	},
} satisfies ExportedHandler;
