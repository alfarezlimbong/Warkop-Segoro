const { spawn, execFileSync } = require("node:child_process");
const path = require("node:path");

const aiDir = path.resolve(__dirname, "..", "ai-segoro401");
const pythonExe = path.join(aiDir, ".venv", "Scripts", "python.exe");

const child = spawn(
  pythonExe,
  ["-u", "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
  {
    cwd: aiDir,
    stdio: ["ignore", "inherit", "inherit"],
    windowsHide: true,
    env: {
      ...process.env,
      PYTHONUNBUFFERED: "1",
    },
  }
);

function killTree() {
  if (!child.pid) return;
  try {
    if (process.platform === "win32") {
      execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      child.kill("SIGTERM");
    }
  } catch {
    // ignore if already exited
  }
}

process.on("SIGINT", () => {
  killTree();
  process.exit(0);
});

process.on("SIGTERM", () => {
  killTree();
  process.exit(0);
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.exit(1);
  }
  process.exit(code ?? 0);
});
