// Traffic (views, clones, popular paths and referrers) is private to a
// repository's admins, so it is never recorded: the fake makes it up.

const DAYS = 14;
const DAY = 24 * 60 * 60 * 1000;

function series(key: "views" | "clones") {
  const today = Date.UTC(
    new Date().getUTCFullYear(),
    new Date().getUTCMonth(),
    new Date().getUTCDate(),
  );
  const days = Array.from({ length: DAYS }, (_, i) => ({
    timestamp: new Date(today - (DAYS - i) * DAY)
      .toISOString()
      .replace(".000", ""),
    count: 5 + ((i * 3) % 7),
    uniques: 2 + (i % 3),
  }));
  return {
    count: days.reduce((sum, d) => sum + d.count, 0),
    uniques: days.reduce((sum, d) => sum + d.uniques, 0),
    [key]: days,
  };
}

// The answer for a traffic path, or undefined when the path is not one.
export function traffic(pathname: string): unknown {
  const match = /^\/repos\/([^/]+)\/([^/]+)\/traffic\/(.+)$/.exec(pathname);
  if (!match) return undefined;
  const [, owner, repo, what] = match;
  if (what === "views") return series("views");
  if (what === "clones") return series("clones");
  if (what === "popular/paths")
    return [
      {
        path: `/${owner}/${repo}`,
        title: `${owner}/${repo}`,
        count: 12,
        uniques: 6,
      },
    ];
  if (what === "popular/referrers")
    return [{ referrer: "example.com", count: 9, uniques: 4 }];
  return undefined;
}
