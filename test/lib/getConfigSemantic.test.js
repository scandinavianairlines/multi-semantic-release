import { createRequire } from "module";
import getConfigSemantic, { loadSemanticGetConfig } from "../../lib/getConfigSemantic.js";
import { gitInit } from "../helpers/git.js";
import { copyDirectory } from "../helpers/file.js";

const require = createRequire(import.meta.url);
const { version: semrelVersion } = require("semantic-release/package.json");

// Tests.
describe(`getConfigSemantic() with semantic-release ${semrelVersion}`, () => {
	test("Resolves the config file and builds its plugins", async () => {
		const cwd = gitInit();
		copyDirectory(`test/fixtures/yarnWorkspaces/`, cwd);

		const { options, plugins } = await getConfigSemantic({ cwd, env: {} }, {});

		expect(options.plugins).toEqual([
			"@semantic-release/commit-analyzer",
			"@semantic-release/release-notes-generator",
		]);
		expect(options.noCi).toBe(true);
		expect(plugins.analyzeCommits).toBeInstanceOf(Function);
		expect(plugins.generateNotes).toBeInstanceOf(Function);
	});

	test("Falls back to the default plugins without a config file", async () => {
		const cwd = gitInit();

		const { options, plugins } = await getConfigSemantic({ cwd, env: {} }, {});

		expect(options.plugins).toEqual([
			"@semantic-release/commit-analyzer",
			"@semantic-release/release-notes-generator",
			"@semantic-release/npm",
			"@semantic-release/github",
		]);
		expect(plugins.analyzeCommits).toBeInstanceOf(Function);
	});

	test("Lets the given options override the config file", async () => {
		const cwd = gitInit();
		copyDirectory(`test/fixtures/yarnWorkspaces/`, cwd);

		const { options } = await getConfigSemantic(
			{ cwd, env: {} },
			{ plugins: ["@semantic-release/commit-analyzer"], tagFormat: "pkg@${version}" }
		);

		expect(options.plugins).toEqual(["@semantic-release/commit-analyzer"]);
		expect(options.tagFormat).toBe("pkg@${version}");
	});

	test("Loads a config resolver for the installed version", async () => {
		const semanticGetConfig = await loadSemanticGetConfig(semrelVersion);

		expect(semanticGetConfig).toBeInstanceOf(Function);
	});
});
