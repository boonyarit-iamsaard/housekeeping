import { build } from "esbuild";

const WORKSPACE_SCOPE = "@housekeeping/";

await build({
  entryPoints: [
    "src/server.ts",
    "src/reset-password-cli.ts",
    { in: "src/migrate-cli.ts", out: "migrate" },
  ],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  sourcemap: true,
  outdir: "dist",
  plugins: [
    {
      name: "external-node-modules",
      setup(buildContext) {
        buildContext.onResolve({ filter: /^[^./]/ }, (args) => {
          if (args.path.startsWith(WORKSPACE_SCOPE) || args.path.startsWith("node:")) {
            return undefined;
          }
          return { path: args.path, external: true };
        });
      },
    },
  ],
});
