// Run with Node alone, before the project has any installed dependencies.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const windows = process.platform === "win32";
const python = windows ? ".venv\\Scripts\\python.exe" : ".venv/bin/python";
const [major, minor] = process.versions.node.split(".").map(Number);

function run(command, ...args) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.signal === "SIGINT") process.exit(130);
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function ensurePython() {
  const probe = ["-c", "import sys; sys.exit(sys.version_info < (3, 12))"];
  const usable = (cmd, ...args) =>
    spawnSync(cmd, [...args, ...probe], { stdio: "ignore" }).status === 0;
  if (existsSync(python)) {
    if (!usable(python)) {
      throw new Error("The existing .venv needs Python 3.12 or newer. Rename .venv and try again.");
    }
    return;
  }
  const candidates = windows
    ? [["py", "-3.12"], ["py", "-3"], ["python"]]
    : [["python3.12"], ["python3.13"], ["python3.14"], ["python3"], ["python"]];
  const interpreter = candidates.find(([cmd, ...args]) => usable(cmd, ...args));
  if (!interpreter) {
    throw new Error("Install Python 3.12 from https://www.python.org/downloads/ and reopen your terminal.");
  }
  const [cmd, ...args] = interpreter;
  console.log("Creating the app’s Python environment…");
  run(cmd, ...args, "-m", "venv", ".venv");
}

// Store completion markers only after each step succeeds. A git pull can
// change the inputs even when the old environment and build still exist.
function prepare(marker, inputs, action, output = marker) {
  const hash = createHash("sha256");
  for (const path of inputs) hash.update(path).update(readFileSync(path));
  const key = hash.digest("hex");
  if (existsSync(output) && existsSync(marker) && readFileSync(marker, "utf8") === key) return;
  action();
  writeFileSync(marker, key);
}

function npm(...args) {
  // Vite needs Node 20.19+ on the 20.x line, or 22.12+. Only fetch a
  // build runtime when needed, leaving the system Node installation alone.
  const compatible = (major === 20 && minor >= 19) || (major === 22 && minor >= 12) || major > 22;
  if (!compatible) {
    console.log(`Using Node 24 from npm for this step (installed: ${process.version}).`);
    args = ["exec", "--yes", "--package=node@24.24.0", "--", "npm", ...args];
  }
  // Windows ships npm as a command script. Only pass fixed arguments to cmd.
  if (windows) run("cmd.exe", "/d", "/c", "npm.cmd", ...args, "--prefix", "frontend");
  else run("npm", ...args, "--prefix", "frontend");
}

function main() {
  const mode = process.argv[2];
  if (process.argv.length > 3 || (mode && !["--setup", "--history", "--recent"].includes(mode))) {
    throw new Error("Usage: node start.mjs [--setup | --history | --recent]");
  }
  if (major < 20 || (major === 20 && minor < 11)) {
    throw new Error("Install Node.js 24 from https://nodejs.org/ and reopen your terminal.");
  }
  ensurePython();
  prepare(".venv/.lineup-requirements", ["requirements.lock.txt"], () => {
    console.log("Installing Python packages…");
    run(python, "-m", "pip", "install", "-r", "requirements.lock.txt");
  });
  if (mode === "--history" || mode === "--recent") {
    run(python, "-m", "backend.pipeline", mode);
    return;
  }

  const packages = ["frontend/package.json", "frontend/package-lock.json"];
  const sources = readdirSync("frontend/src", { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath ?? entry.path}/${entry.name}`)
    .sort();
  prepare("frontend/dist/.lineup-build", [
    ...packages, ...sources, "frontend/index.html", "frontend/tsconfig.json", "frontend/vite.config.ts",
  ], () => {
    prepare("frontend/node_modules/.lineup-packages", packages, () => {
      console.log("Installing the web app…");
      npm("ci", "--include=dev");
    });
    console.log("Building the web app…");
    npm("run", "build");
  }, "frontend/dist/index.html");

  if (mode === "--setup") return;

  console.log("\nOpen http://127.0.0.1:8000 in your browser. Press Ctrl+C here to stop.\n");
  run(python, "-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", "8000");
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
