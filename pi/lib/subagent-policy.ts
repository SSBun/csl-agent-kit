import { matchesGlob, posix } from "node:path";

export type Effect = "allow" | "deny" | "ask";
export type Rules = Effect | Readonly<Record<string, Effect>>;
export type Sandbox = {
  mode: "sandbox";
  filesystem: { read: readonly string[]; write: readonly string[] };
  network: "allow" | "deny";
};
export type Policy = {
  tools: Readonly<Record<string, Rules | Sandbox>>;
  skills?: Rules;
  rules?: Effect;
  mcp?: Rules;
  // Resource ceilings apply across all native tools, including shell mounts.
  filesystem?: { read: Rules; write: Rules };
};
export type Permissions = Readonly<{ layers: readonly Policy[] }>;
const effects = new Set(["allow", "deny", "ask"]);
function object(value: unknown): asserts value is Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  )
    throw Error("Invalid permission object");
}
function keys(value: unknown, allowed: string[]) {
  object(value);
  if (Object.keys(value).some((k) => !allowed.includes(k)))
    throw Error("Unknown permission field");
}
function valid(value: unknown) {
  if (typeof value === "string" && effects.has(value)) return;
  object(value);
  for (const [key, effect] of Object.entries(value))
    if (
      !key ||
      /[\x00-\x1f\\]/.test(key) ||
      typeof effect !== "string" ||
      !effects.has(effect)
    )
      throw Error("Invalid permission rule");
}
export function rootPath(path: string) {
  if (
    !/^\$(WORKSPACE|TEMP)(\/[^/]+)*$/.test(path) ||
    /[\x00-\x1f\\*?\[\]{}]/.test(path) ||
    posix.normalize(path) !== path
  )
    throw Error("Expected a canonical sandbox root");
  return path;
}
function validate(p: Policy) {
  if (!p || typeof p !== "object") throw Error("Invalid policy");
  keys(p, ["tools", "skills", "rules", "mcp", "filesystem"]);
  object(p.tools);
  for (const [k, v] of Object.entries(p.tools)) {
    if (
      !/^[a-zA-Z][\w.:-]*$/.test(k) ||
      ["constructor", "prototype", "__proto__"].includes(k)
    )
      throw Error("Expected exact tool name");
    if (k !== "bash" || v === "deny") {
      valid(v);
      continue;
    }
    keys(v, ["mode", "filesystem", "network"]);
    const b = v as Sandbox;
    if (b.mode !== "sandbox" || !["deny", "allow"].includes(b.network))
      throw Error("Bash requires an explicit sandbox");
    keys(b.filesystem, ["read", "write"]);
    for (const paths of [b.filesystem.read, b.filesystem.write]) {
      if (!Array.isArray(paths)) throw Error("Expected sandbox paths");
      paths.forEach(rootPath);
    }
  }
  if (p.filesystem) {
    keys(p.filesystem, ["read", "write"]);
    valid(p.filesystem.read);
    valid(p.filesystem.write);
  }
  if (p.skills !== undefined) valid(p.skills);
  if (p.mcp !== undefined) valid(p.mcp);
  if (p.rules !== undefined && !effects.has(p.rules))
    throw Error("Invalid rules permission");
}
function freeze<T>(v: T): T {
  if (v && typeof v === "object") {
    for (const child of Object.values(v)) freeze(child);
    Object.freeze(v);
  }
  return v;
}
// Pi may load a separate module instance per extension in a single host.
const issuerKey = Symbol.for("csl.subagent.permissions.v1");
const shared = globalThis as typeof globalThis & {
  [issuerKey]?: WeakSet<object>;
};
const issued = (shared[issuerKey] ??= new WeakSet<object>());
// Call only from the trusted dispatch adapter. Compiling to a conjunction keeps
// ordered exceptions intact; flattening or concatenating globs can widen access.
export function intersect(...sources: (Policy | Permissions)[]): Permissions {
  const layers = sources.flatMap((p) =>
    "layers" in p ? [...assertSnapshot(p).layers] : [structuredClone(p)],
  );
  if (!layers.length) throw Error("Missing permission policy");
  layers.forEach(validate);
  const snapshot = freeze({ layers });
  issued.add(snapshot);
  return snapshot;
}
export function assertSnapshot(p: Permissions) {
  if (!issued.has(p)) throw Error("Untrusted permission snapshot");
  return p;
}
export function exclude(
  p: Permissions,
  names: readonly string[] = [],
): Permissions {
  assertSnapshot(p);
  if (!names.length) return p;
  const excluded = new Set(names);
  const [first, ...rest] = p.layers;
  return intersect(
    {
      ...first,
      tools: Object.fromEntries(
        Object.entries(first.tools).filter(([name]) => !excluded.has(name)),
      ),
    },
    ...rest,
  );
}
export function match(r: Rules | undefined, value: string): Effect {
  if (!r) return "deny";
  if (typeof r === "string") return r;
  let result: Effect = "deny";
  for (const [pattern, effect] of Object.entries(r))
    if (
      pattern === "*" ||
      pattern === value ||
      (pattern.endsWith("/**") && below(value, pattern.slice(0, -3))) ||
      matchesGlob(value, pattern)
    )
      result = effect;
  return result;
}
function combine(values: Effect[]): Effect {
  return values.includes("deny")
    ? "deny"
    : values.includes("ask")
      ? "ask"
      : "allow";
}
export function decision(
  p: Permissions,
  tool: string,
  resource = "",
  access?: "read" | "write",
): Effect {
  return combine(
    assertSnapshot(p).layers.flatMap((layer) => {
      const rule = Object.hasOwn(layer.tools, tool)
        ? layer.tools[tool]
        : undefined;
      const result =
        tool === "bash"
          ? typeof rule === "object"
            ? "allow"
            : "deny"
          : match(rule as Rules, resource);
      return access && layer.filesystem
        ? [
            result,
            match(layer.filesystem[access], resource),
            ...(tool === "edit"
              ? [match(layer.filesystem.read, resource)]
              : []),
          ]
        : [result];
    }),
  );
}
export function permitted(p: Permissions, tool: string) {
  return assertSnapshot(p).layers.every(
    (l) => Object.hasOwn(l.tools, tool) && l.tools[tool] !== "deny",
  );
}
export function resourceDecision(
  p: Permissions,
  key: "skills" | "rules" | "mcp",
  name: string,
) {
  return combine(assertSnapshot(p).layers.map((l) => match(l[key], name)));
}
export const below = (path: string, root: string) =>
  path === root || path.startsWith(root + "/");
// Recursive native searches and OS mounts need a proof for the entire subtree.
// Reject an ambiguous tree rather than returning filtered sensitive results.
export function covers(r: Rules, root: string) {
  if (typeof r === "string") return r === "allow";
  let ok = false;
  for (const [pattern, action] of Object.entries(r)) {
    if (
      pattern === "*" ||
      (pattern.endsWith("/**") && below(root, pattern.slice(0, -3)))
    )
      ok = action === "allow";
    else if (action !== "allow") {
      const prefix = pattern.split(/[?*\[\]{}()!+@|]/)[0];
      if (prefix.startsWith(root) || root.startsWith(prefix)) ok = false;
    }
  }
  return ok;
}
export function sandboxPolicy(p: Permissions): Sandbox {
  if (!permitted(p, "bash")) throw Error("Bash denied");
  const layers = p.layers.map((l) => l.tools.bash as Sandbox);
  function roots(key: "read" | "write") {
    const paths = [...new Set(layers.flatMap((l) => l.filesystem[key]))];
    return paths.filter(
      (path) =>
        layers.every((l) => l.filesystem[key].some((r) => below(path, r))) &&
        p.layers.every((l) => !l.filesystem || covers(l.filesystem[key], path)),
    );
  }
  const read = roots("read"),
    write = roots("write").filter((path) => read.some((r) => below(path, r)));
  return {
    mode: "sandbox",
    filesystem: { read, write },
    network: layers.every((l) => l.network === "allow") ? "allow" : "deny",
  };
}
