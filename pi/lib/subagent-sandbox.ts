import {
  accessSync,
  constants,
  existsSync,
  lstatSync,
  realpathSync,
} from "node:fs";
import { resolve, relative, isAbsolute } from "node:path";
import {
  rootPath,
  sandboxPolicy,
  type Permissions,
} from "./subagent-policy.ts";

export type Roots = { workspace: string; temp: string };
export function locate(roots: Roots, token: string) {
  const [base, ...parts] = rootPath(token).split("/");
  const path = resolve(
    base === "$TEMP" ? roots.temp : roots.workspace,
    ...parts,
  );
  if (realpathSync(path) !== path) throw Error("Linked sandbox root");
  const entry = lstatSync(path);
  if (!entry.isDirectory() && (!entry.isFile() || entry.nlink !== 1))
    throw Error("Invalid sandbox resource");
  return path;
}
const quote = (s: string) => "'" + s.replaceAll("'", "'\\''") + "'";
const system = [
  "/bin",
  "/usr/bin",
  "/usr/lib",
  "/usr/lib64",
  "/lib",
  "/lib64",
  "/usr/share",
  "/sbin",
  "/usr/sbin",
];
export function launchPlan(
  p: Permissions,
  roots: Roots,
  platform: string = process.platform,
) {
  const { filesystem, network } = sandboxPolicy(p);
  const read = filesystem.read.map((s) => locate(roots, s)),
    write = filesystem.write.map((s) => locate(roots, s));
  if (!read.includes(roots.temp) || !write.includes(roots.temp))
    throw Error("Sandbox requires private scratch space");
  const cwd = read.includes(roots.workspace) ? roots.workspace : roots.temp;
  const env = {
    PATH: "/usr/bin:/bin:/usr/sbin:/sbin",
    HOME: roots.temp,
    TMPDIR: roots.temp,
    LANG: "C",
    CSL_TEMP: roots.temp,
  };
  if (platform === "darwin") {
    const paths = (paths: string[]) =>
      paths.map((path) => `(subpath ${JSON.stringify(path)})`).join(" ");
    const profile = [
      `(version 1)`,
      `(deny default)`,
      `(allow process-exec process-fork)`,
      `(allow signal (target self))`,
      `(allow sysctl-read file-read-metadata)`,
      `(allow file-read* (literal "/") ${paths([...system, "/System/Library", "/private/var/db/dyld", "/dev/null", "/dev/random", "/dev/urandom", "/private/etc/localtime", ...read])})`,
      `(allow file-write* (literal "/dev/null") ${paths(write)})`,
      ...(network === "allow" ? ["(allow network*)"] : []),
    ].join("\n");
    return {
      exe: "/usr/bin/sandbox-exec",
      args: ["-p", profile, "/bin/bash", "--noprofile", "--norc", "-c"],
      cwd,
      env,
    };
  }
  if (platform !== "linux") throw Error("Sandbox unavailable");
  const args = [
    "--die-with-parent",
    "--new-session",
    "--unshare-all",
    "--clearenv",
  ];
  if (network === "allow") args.push("--share-net");
  for (const [name, value] of Object.entries(env))
    args.push("--setenv", name, value);
  for (const path of [
    ...system,
    "/etc/ld.so.cache",
    ...(network === "allow"
      ? ["/etc/resolv.conf", "/etc/hosts", "/etc/ssl/certs"]
      : []),
  ])
    args.push("--ro-bind-try", path, path);
  args.push("--dev", "/dev", "--proc", "/proc", "--tmpfs", "/tmp");
  for (const path of read) args.push("--ro-bind", path, path);
  for (const path of write) args.push("--bind", path, path);
  args.push("--chdir", cwd, "--", "/bin/bash", "--noprofile", "--norc", "-c");
  return { exe: "/usr/bin/bwrap", args, cwd, env };
}
export function canonical(roots: Roots, path: string) {
  const absolute = resolve(roots.workspace, path);
  for (const [name, base] of [
    ["$TEMP", roots.temp],
    ["$WORKSPACE", roots.workspace],
  ]) {
    const rel = relative(base, absolute);
    if (rel === ".." || rel.startsWith("../") || isAbsolute(rel)) continue;
    let current = base;
    for (const part of rel.split("/").filter(Boolean)) {
      current = resolve(current, part);
      let stat;
      try {
        stat = lstatSync(current);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") break;
        throw e;
      }
      if (
        stat.isSymbolicLink() ||
        (!stat.isDirectory() && (!stat.isFile() || stat.nlink !== 1)) ||
        realpathSync(current) !== current
      )
        throw Error("Unsafe resource path");
    }
    return { absolute, token: rel ? `${name}/${rel}` : name };
  }
  throw Error("Outside authorized roots");
}
export async function sandboxTool(p: Permissions, roots: Roots) {
  const { createBashTool, createLocalBashOperations } =
    await import("@earendil-works/pi-coding-agent");
  const local = createLocalBashOperations({ shellPath: "/bin/bash" });
  return createBashTool(roots.workspace, {
    operations: {
      exec(command, _cwd, options) {
        const plan = launchPlan(p, roots);
        if (!existsSync(plan.exe)) throw Error("Sandbox unavailable");
        accessSync(plan.exe, constants.X_OK);
        return local.exec(
          "exec " + [plan.exe, ...plan.args, command].map(quote).join(" "),
          plan.cwd,
          { ...options, env: plan.env },
        );
      },
    },
  });
}
