// @hey-api/openapi-ts imports the TypeScript JS compiler API (ts.SyntaxKind),
// which TypeScript 7 removes. Convert its `typescript` peerDependency to a
// direct TS 6 dependency so the workspace stays on TypeScript 7.
function readPackage(pkg) {
  if (pkg.name === "@hey-api/openapi-ts") {
    const { typescript: _ignored, ...peerDependencies } = pkg.peerDependencies ?? {};
    return {
      ...pkg,
      peerDependencies,
      dependencies: {
        ...pkg.dependencies,
        typescript: "6.0.3",
      },
    };
  }
  return pkg;
}

module.exports = { hooks: { readPackage } };
