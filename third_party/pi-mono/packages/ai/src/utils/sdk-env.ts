const HEADER_VARIABLES = ["ANTHROPIC_CUSTOM_HEADERS", "OPENAI_CUSTOM_HEADERS"];
const OPENAI_ACCOUNT_VARIABLES = ["OPENAI_ORG_ID", "OPENAI_PROJECT_ID", "OPENAI_ADMIN_KEY"];

function isOpenAIHost(baseUrl: string): boolean {
	try {
		return new URL(baseUrl).hostname === "api.openai.com";
	} catch {
		return false;
	}
}

/**
 * Builds an SDK client without the environment variables the SDKs turn into request headers for
 * whatever host the client points at. `create` must be synchronous: the variables are back when this returns.
 */
export function createWithoutEnvHeaders<T>(baseUrl: string, create: () => T): T {
	const env = globalThis.process?.env;
	if (!env) return create();
	const saved: [string, string][] = [];
	for (const name of isOpenAIHost(baseUrl) ? HEADER_VARIABLES : [...HEADER_VARIABLES, ...OPENAI_ACCOUNT_VARIABLES]) {
		const value = env[name];
		if (value === undefined) continue;
		saved.push([name, value]);
		delete env[name];
	}
	try {
		return create();
	} finally {
		for (const [name, value] of saved) env[name] = value;
	}
}
