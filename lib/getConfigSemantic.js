import { createRequire } from "module";
import { pathToFileURL } from "url";
import semver from "semver";
import { WritableStreamBuffer } from "stream-buffers";
import { logger } from "./logger.js";
import signale from "signale";

const { Signale } = signale;
const require = createRequire(import.meta.url);

/**
 * Load semantic-release's config resolver for the installed semantic-release version.
 * semantic-release < 26 ships it as `lib/get-config.js`. From 26 it is `resolveConfig()` in `@semantic-release/core`,
 * which is resolved from semantic-release's own location because it is not a dependency of this package.
 *
 * @param {string} version The installed semantic-release version.
 * @returns {Promise<Function>} A function with the `(context, options)` signature of semantic-release's `getConfig()`.
 *
 * @internal
 */
async function loadSemanticGetConfig(version) {
	if (semver.lt(semver.coerce(version), "26.0.0")) {
		const { default: semanticGetConfig } = await import("semantic-release/lib/get-config.js");
		return semanticGetConfig;
	}

	const semrelRequire = createRequire(require.resolve("semantic-release/package.json"));
	const { resolveConfig } = await import(pathToFileURL(semrelRequire.resolve("@semantic-release/core")).href);
	const { SEMANTIC_RELEASE_DEFAULT_CONFIG } = await import("semantic-release/lib/definitions/constants.js");

	return (context, options) =>
		resolveConfig(context, options, { baseConfig: SEMANTIC_RELEASE_DEFAULT_CONFIG, buildPlugins: true });
}

let semanticGetConfigPromise;

/**
 * Get the release configuration options for a given directory.
 * Unfortunately we've had to copy this over from semantic-release, creating unnecessary duplication.
 *
 * @param {Object} context Object containing cwd, env, and logger properties that are passed to getConfig()
 * @param {Object} options Options object for the config.
 * @returns {Object} Returns what semantic-release's get config returns (object with options and plugins objects).
 *
 * @internal
 */
async function getConfigSemantic({ cwd, env, stdout, stderr }, options) {
	try {
		semanticGetConfigPromise ??= loadSemanticGetConfig(require("semantic-release/package.json").version);
		const semanticGetConfig = await semanticGetConfigPromise;

		// Blackhole logger (so we don't clutter output with "loaded plugin" messages).
		const blackhole = new Signale({ stream: new WritableStreamBuffer() });

		// Return semantic-release's getConfig script.
		return await semanticGetConfig({ cwd, env, stdout, stderr, logger: blackhole }, options);
	} catch (error) {
		// Log error and rethrow it.
		// istanbul ignore next (not important)
		logger.failure(`Error in semantic-release getConfig(): %0`, error);
		// istanbul ignore next (not important)
		throw error;
	}
}

// Exports.
export { loadSemanticGetConfig };
export default getConfigSemantic;
