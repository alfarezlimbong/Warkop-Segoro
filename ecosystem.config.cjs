module.exports = {
  apps: [
    {
      name: "segoro-mysql",
      script: "C:\\xampp\\mysql\\bin\\mysqld.exe",
      args: "--defaults-file=C:\\xampp\\mysql\\bin\\my.ini --standalone",
      cwd: "C:\\xampp",
      interpreter: "none",
      windowsHide: true,
      autorestart: false,
    },
    {
      name: "segoro-ai",
      script: "./scripts/pm2-ai.cjs",
      windowsHide: true,
      autorestart: true,
      env: {
        SERVICE_API_KEY: "dev-local-key-segoro401",
      },
    },
    {
      name: "segoro-backend",
      cwd: "./backend-segoro401",
      script: "src/server.js",
      windowsHide: true,
      autorestart: true,
    },
  ],
};
