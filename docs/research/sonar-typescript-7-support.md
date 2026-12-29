# Whether SonarQube can analyze this repository on TypeScript 7

Researched 2026-12-27 for [#98](https://github.com/boonyarit-iamsaard/housekeeping/issues/98), against SonarSource's docs, source and forum, Microsoft's release posts, and the local `sonarqube:community` image. No scan was run. Text marked **Inference** is ours; **Measured** means we ran it on this repository.

## Verdict

**Yes, we expect it to work, with type information.** SonarJS does not load the project's `typescript` package. It carries its own TypeScript 6.0.3, which reads our `tsconfig.json` files and type-checks our source. That compiler accepts this repository today: all seven configs parse, and all seven projects type-check with no errors.

For #98:

- Go ahead with the scan as specified. It needs no TypeScript downgrade, second TypeScript install or special `tsconfig`.
- Still check the first scan's log with the [checklist below](#first-scan-checklist). Most type-information problems do not fail the scan.
- The risk is later, not now. A TypeScript 7.1-only option, `lib` value or syntax would pass `tsc` here and break or weaken the Sonar analysis.

## 1. Which TypeScript Sonar uses

**Its own.** The analyzer [imports `typescript`](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/packages/analysis/src/analyzeWithProgram.ts#L23), which the [build bundles](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/esbuild-common.mjs) into one file, and it is [pinned to 6.0.3](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/package.json#L157).

| Item                             | Version                                                                                                 | How we know                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Local `sonarqube:community`      | 26.12.0.136340, digest `sha256:94ee8e78…`                                                               | Image metadata                                   |
| Newest Community Build           | [26.12.0.136340](https://github.com/SonarSource/sonarqube/releases/tag/26.12.0.136340)                  | GitHub releases; same version as the local image |
| SonarJS in that image            | [14.6.0.46571](https://github.com/SonarSource/SonarJS/releases/tag/14.6.0.46571)                        | Plugin jar name and manifest                     |
| TypeScript in that SonarJS       | 6.0.3                                                                                                   | Version string in the jar's `server.cjs`         |
| Newest SonarJS, not in the image | [14.7.0.46738](https://github.com/SonarSource/SonarJS/blob/14.7.0.46738/package.json), TypeScript 6.0.3 | `package.json` at the tag; same on `master`      |

**The local image is not the current push.** Docker Hub [re-pushed this same version on 2026-12-16](https://hub.docker.com/v2/repositories/library/sonarqube/tags/26.12.0.136340-community) with digest `sha256:823d10b1…`; the local image dates from 2026-12-03. **Inference:** the version is unchanged, so the bundled SonarJS should be too. We did not pull the new image to check.

**The project's version is read only as text.** SonarJS looks up the `typescript` range in `package.json`, and if it is [definitely below 6](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/packages/analysis/src/jsts/program/tsconfig/options.ts#L192) it applies the old non-strict defaults. Ours is `~7.1.2`, so it does not. We set `strict` anyway.

**Inference:** the `typescript` 6.0.3 that `.pnpmfile.cjs` gives `@hey-api/openapi-ts` plays no part in the scan. Neither does the choice of `@sonar/scan`: the scanner [downloads what it runs from the server](https://docs.sonarsource.com/sonarqube-community-build/analyzing-source-code/scanners/npm/introduction), so the image decides the analyzer version.

## 2. What Sonar says it supports

- **The docs claim TypeScript 7.** The Community Build page says ["All versions up to TypeScript 7 are supported"](https://docs.sonarsource.com/sonarqube-community-build/analyzing-source-code/languages/javascript-typescript-css). It does not mention 7.1, the native compiler, or that the bundled compiler is 6.0.3.
- **In September, support was still planned.** A Sonar employee [wrote on 2026-09-17](https://community.sonarsource.com/t/188109) that TypeScript 7 was on the roadmap for Q3. Until then, code using TypeScript 6 or 7 features could crash the parser or hide issues.
- **The ESLint plugin is a separate case.** A Sonar developer [wrote on 2026-12-07](https://community.sonarsource.com/t/192599) that `eslint-plugin-sonarjs` does not support TypeScript 7 yet. That report is about running rules on the native compiler, which the SonarQube scan does not do. We do not use that plugin.
- **Moving the analyzer to TypeScript 7 is unfinished.** The [benchmark](https://github.com/SonarSource/SonarJS/pull/8184), [compiler abstraction](https://github.com/SonarSource/SonarJS/pull/8206), [in-process](https://github.com/SonarSource/SonarJS/pull/8209) and [native IPC](https://github.com/SonarSource/SonarJS/pull/8219) pull requests are all open. The first two say TypeScript 6 stays the default.

**Inference:** the docs' claim means "code written for TypeScript 7", analyzed by a TypeScript 6 compiler. Microsoft supports that reading for 7.0, which it says is [made to be compatible with 6.0's type-checking](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/). We found no Sonar statement about 7.1.

## 3. This repository's configs and types

**Measured** with the `typescript` 6.0.3 already in `node_modules`, the same version Sonar bundles:

- **Configs:** all seven `tsconfig.json` files parse with no errors, using the same parse call and overrides as SonarJS.
- **Types:** `tsc --noEmit` reports no errors in any project. That includes dependency types, with `skipLibCheck` on as configured.
- **Coverage:** every tracked JavaScript and TypeScript file belongs to at least one project, except `.pnpmfile.cjs`.

| Project             | Files in program |
| ------------------- | ---------------: |
| `apps/server`       |            1,302 |
| `apps/web`          |            1,623 |
| `packages/auth`     |            1,171 |
| `packages/database` |              769 |
| `packages/domain`   |              292 |
| `packages/seed`     |            1,183 |
| Root                |              388 |

**Options.** TypeScript 7 [changed defaults and removed options](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) such as `baseUrl` and `moduleResolution: node`. We use none of the removed ones, and we set `strict`, `target`, `module`, `moduleResolution`, `lib` and `types` ourselves.

**Standard types.** SonarJS [copies TypeScript's `lib` files next to its bundle](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/esbuild-common.mjs#L283) and [asks its own compiler for their location](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/packages/analysis/src/jsts/program/compilerHost.ts#L72). The jar holds 108 of them. **Inference:** TypeScript 7's own `lib` files are never read.

**What would break later.** [TypeScript 7.1](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/) added things that 6.0.3 does not know. The reactions are **measured** on 6.0.3; the effects are **inference** from the code in [section 4](#4-how-failures-show-up).

| If we adopt                                      | 6.0.3's reaction             | Effect on the scan                                                |
| ------------------------------------------------ | ---------------------------- | ----------------------------------------------------------------- |
| `target` or `lib` of `es2026`                    | Config error                 | Configs using it are skipped                                      |
| `disableDynamicImportExtensionRewriting`         | Unknown option               | Configs using it are skipped                                      |
| `import source x from "…"`                       | Syntax error                 | That file is not analyzed                                         |
| `declare module "*" with { … }`                  | Syntax error                 | That file is not analyzed; in a dependency, its types may be lost |
| New `esnext` methods, such as `Promise.allKeyed` | Missing from its `lib` files | The result has no usable type, with no log message                |

The first two matter most. Compiler options are shared through `tsconfig.base.json`, so one change there could make every config that extends it fail at once. If no config parses, every file is analyzed with Sonar's default options, without our `strict` setting or the `@/*` path alias.

## 4. How failures show up

None of the type-information problems below stops the scan by default. The messages are quoted from SonarJS 14.6.0.46571.

**A config that does not parse** is [logged and skipped](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/packages/analysis/src/analyzeWithProgram.ts#L386-L393). The second message is also [shown as a warning in SonarQube](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/sonar-plugin/sonar-javascript-plugin/src/main/java/org/sonar/plugins/javascript/analysis/WebSensor.java#L691).

```text
Failed to parse tsconfig <path>: <error>
Failed to parse TSConfig file <path>. Highest TypeScript supported version is 6.0.3
```

Its files are not dropped. Any that no other config claims are analyzed [with options merged from the configs that did parse](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/packages/analysis/src/analyzeWithProgram.ts#L311-L336), or default options if none did. **Inference:** rules still get types, but possibly wrong ones.

```text
Analyzing <n> file(s) using merged compiler options [lib: …]
Analyzing <n> file(s) using default options [lib: …]
```

**A base config that cannot be found** is replaced by an empty one, with this [warning](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/packages/analysis/src/common/analysis-warnings.ts#L22):

```text
At least one referenced/extended tsconfig.json could not be resolved after trying multiple lookup paths.
```

**No type information at all** gives a [summary line](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/packages/analysis/src/analyzeProject.ts#L270) and a [warning per file](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/packages/analysis/src/analyzeWithoutProgram.ts#L62). Files outside every config normally get a program of their own, so expect this only if that is turned off.

```text
Found <n> JS/TS file(s) not part of any tsconfig.json: they will be analyzed without type information
JS/TS file analyzed without type-checking (not part of any tsconfig.json): <path>
```

**A file that does not parse** is [logged](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/sonar-plugin/sonar-javascript-plugin/src/main/java/org/sonar/plugins/javascript/analysis/AnalysisProcessor.java#L156-L160) and the scan continues, unless the internal `sonar.internal.analysis.failFast` setting is on.

```text
Failed to parse file [<path>] at line <n>: <error>
Failed to analyze file [<path>] from TypeScript: <error>
Failed to analyze file [<path>]: <error>
```

**Silent case.** SonarJS builds the program but does not report its type errors: we found no call in the scan path that reads them. **Inference:** if an import does not resolve, for example because `node_modules` is missing, its types quietly become `any` and type-based rules find less. The only clue is a low file count in the program.

## 5. Settings and workarounds

| Setting                                                                                                                                                                                                       | Use                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [`sonar.typescript.tsconfigPaths`](https://docs.sonarsource.com/sonarqube-community-build/analyzing-source-code/languages/javascript-typescript-css)                                                          | List the seven configs, as bookkeeping does. Without it, Sonar searches for every `tsconfig.json`.             |
| A separate `tsconfig.sonar.json`                                                                                                                                                                              | If we adopt a 7.1-only option, point the setting above at configs that 6.0.3 accepts. The docs show this name. |
| [`sonar.javascript.node.maxspace`](https://docs.sonarsource.com/sonarqube-community-build/analyzing-source-code/languages/javascript-typescript-css)                                                          | Raise the Node.js heap limit if the log says the process is running out of memory.                             |
| `sonar.javascript.createTSProgramForOrphanFiles`                                                                                                                                                              | Leave at `true`, so files outside every config still get types.                                                |
| [`sonar.javascript.disableTypeChecking`](https://github.com/SonarSource/SonarJS/blob/14.6.0.46571/sonar-plugin/sonar-javascript-plugin/src/main/java/org/sonar/plugins/javascript/JavaScriptPlugin.java#L156) | Last resort. The scan completes, but without type information.                                                 |

We found no setting that makes SonarJS use the project's own TypeScript.

## First scan checklist

Run `pnpm install` first, then check the log for:

1. `Found 7 tsconfig.json file(s)`, listing the seven configs.
2. `Creating TypeScript(6.0.3) program with configuration file …` for each config. Sonar stops early once every file is claimed, so a missing last config can be normal.
3. `Analyzing <n> file(s) from tsconfig <path> (<total> total files in program)`, with totals close to the [table above](#3-this-repositorys-configs-and-types). Much lower totals mean imports did not resolve. `No files to analyze from tsconfig …` is normal when an earlier project already claimed them.
4. No `Failed to parse`, `Failed to analyze` or `could not be resolved`.
5. No `without type information` or `without type-checking`.
6. No `merged compiler options` or `default options` line, unless `.pnpmfile.cjs` is in scope.
7. No analysis warnings on the project page in SonarQube.

## Open unknowns

- **The scan itself.** The local type-check used the same compiler version, but not SonarJS's file handling or rules. Only the first scan proves the whole path.
- **TypeScript 7.1 support.** Sonar documents "TypeScript 7" and says nothing about 7.1.
- **Rule accuracy.** No source says whether any rule reports differently because it sees 6.0.3 types instead of 7.1 types.
- **Timing of the switch.** No published date for SonarJS moving to a TypeScript 7 compiler. The scan pins its SonarQube image, so the analyzer changes only when that pin does; repeat step 2 of the checklist after an upgrade.
