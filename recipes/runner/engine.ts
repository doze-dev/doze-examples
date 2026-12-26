// A containers engine for this run alone: its data, its socket and its virtual machine are in the run's own folder, it is
// started by hand, and only the process this file started is ever stopped.
import { existsSync, mkdirSync, openSync } from "node:fs";
import { join, resolve } from "node:path";

export class Engine {
  private child: ReturnType<typeof Bun.spawn> | null = null;
  readonly docker: string;

  constructor(
    private readonly home: string,
    /** The folder with `doze-containerd` and its files: libexec/doze-containers of a release. */
    private readonly set: string,
    private readonly env: Record<string, string>,
  ) {
    this.docker = join(home, "containers", "run", "docker.sock");
  }

  async start(): Promise<void> {
    mkdirSync(join(this.home, "containers"), { recursive: true });
    const log = openSync(join(this.home, "containers", "daemon.out"), "a");
    this.child = Bun.spawn([resolve(this.set, "doze-containerd"), "--home", this.home, "--assets", resolve(this.set), "--no-names", "--idle-exit-secs", "never"], { env: this.env, stdin: "ignore", stdout: log, stderr: log });
    for (const until = Date.now() + 60_000; Date.now() < until; await Bun.sleep(200)) {
      if (this.child.exitCode !== null) throw new Error(`the engine ended: see ${this.home}/containers/daemon.out`);
      if (existsSync(this.docker) && (await this.ask("GET", "/_ping").catch(() => null))?.ok) return;
    }
    throw new Error("the engine did not answer within a minute");
  }

  async stop(): Promise<void> {
    const child = this.child;
    this.child = null;
    if (!child) return;
    const helpers = Bun.spawnSync(["pgrep", "-P", String(child.pid)]).stdout.toString().split("\n").filter(Boolean).map(Number);
    child.kill("SIGTERM");
    if (!(await Promise.race([child.exited.then(() => true), Bun.sleep(40_000)]))) child.kill("SIGKILL");
    await child.exited;
    // Its virtual machine outlives it, to be taken over by the next engine; there is none.
    for (const pid of helpers) {
      try {
        process.kill(pid, "SIGTERM");
      } catch {
        // It has ended by itself.
      }
    }
  }

  ask(method: string, path: string): Promise<Response> {
    return fetch(`http://engine${path}`, { method, unix: this.docker });
  }

  async version(): Promise<string> {
    return ((await (await this.ask("GET", "/version")).json()) as { Version: string }).Version;
  }

  /** Takes away every container and volume it has, and the images. */
  async clean(images: boolean): Promise<void> {
    const list = async (path: string) => (await (await this.ask("GET", path)).json()) as never;
    for (const c of (await list("/containers/json?all=1")) as { Id: string }[]) await this.ask("DELETE", `/containers/${c.Id}?force=1&v=1`);
    for (const v of ((await list("/volumes")) as { Volumes: { Name: string }[] | null }).Volumes ?? []) await this.ask("DELETE", `/volumes/${v.Name}?force=1`);
    if (images) for (const i of (await list("/images/json?all=1")) as { Id: string }[]) await this.ask("DELETE", `/images/${i.Id}?force=1`);
  }
}
