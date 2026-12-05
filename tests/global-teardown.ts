// After a run on the fake GitHub: fails it when a request had no recording,
// which a new test or a changed request needs.
export default async function globalTeardown() {
  const missing = (await (
    await fetch("http://localhost:3499/__missing")
  ).json()) as string[];
  if (missing.length > 0)
    throw new Error(
      `Fake GitHub has no recording for:\n${missing.join("\n")}\nRun npm run e2e:record`,
    );
}
