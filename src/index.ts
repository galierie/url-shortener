import { env } from "cloudflare:workers";
import * as v from 'valibot';

const LINK_DURATION = 60 * 60 * 24 * 7; // 1 week

const FORBIDDEN_SLUGS = ['admin', 'api'];
const SlugSchema = v.pipe(
	v.string(),
	v.trim(),
	v.toLowerCase(),
	v.regex(/^[a-z0-9][a-z0-9_-]*$/),
	v.check((input) => !FORBIDDEN_SLUGS.includes(input)),
);
const SubmissionSchema = v.object({
	slug: SlugSchema,
	redirectUrl: v.pipe(v.string(), v.url()),
});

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
			} else if (method === 'POST') {
				try {
					const formData = await request.formData();

					const inputObject = v.safeParse(SubmissionSchema, {
						slug: formData.get('slug'),
						redirectUrl: formData.get('redirect-url'),
					});
					if (!inputObject.success)
						throw new Error('Uh oh! Invalid input. Please try again.');

					const { slug, redirectUrl } = inputObject.output;

					// not atomic but I hope it does its job
					const existingRedirectUrl = await env.URL_PATH_MAP.get(slug, 'text');
					if (existingRedirectUrl !== null)
						throw new Error('Uh oh! Someone got here first. Please try again with a new link.');

					await env.URL_PATH_MAP.put(slug, redirectUrl, { expirationTtl: LINK_DURATION });
					return Response.json({ message: 'Successfully created link!' }, { status: 201 });
				} catch (err) {
					if (err instanceof Error)
						return respondWithBadRequest(err);
					return respondWithUnknown();
				}
			} else {
				const err = new Error('Uh oh! Invalid method.');
				return Response.json(
					{ error: err.name, details: err.message },
					{ status: 405 },
				);
			}
		} else if (pathname !== '/') {
			try {
				const redirectUrl = await env.URL_PATH_MAP.get(pathname.slice(1), { type: 'text', cacheTtl: 240 });
				if (redirectUrl !== null)
					return Response.redirect(redirectUrl, 308);
			} catch {
				return respondWithUnknown();
			}
		}

		return await env.ASSETS.fetch(request);
	},
} satisfies ExportedHandler;
