// 开发服务器启动器：本机直连 Supabase 被墙时自动走本地代理
// 规则：探测 PROXY_URL（默认 127.0.0.1:7897）端口是否存活，
// 存活则设置代理环境变量启动 next dev，否则直连启动。
import { spawn } from "node:child_process";
import net from "node:net";

const proxyUrl = process.env.DEV_PROXY_URL ?? "http://127.0.0.1:7897";
const { hostname, port } = new URL(proxyUrl);

function proxyAlive() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: hostname, port: Number(port), timeout: 1000 });
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("timeout", () => { socket.destroy(); resolve(false); });
    socket.once("error", () => resolve(false));
  });
}

const alive = await proxyAlive();
if (alive) {
  process.env.NODE_USE_ENV_PROXY = "1";
  process.env.HTTP_PROXY = proxyUrl;
  process.env.HTTPS_PROXY = proxyUrl;
  process.env.NO_PROXY = "localhost,127.0.0.1";
  console.log(`[dev] 使用本地代理 ${proxyUrl} 访问 Supabase`);
} else {
  console.log("[dev] 未检测到本地代理，直连启动");
}

const child = spawn("npx", ["next", "dev"], {
  stdio: "inherit",
  shell: true,
  env: process.env,
});
child.on("exit", (code) => process.exit(code ?? 0));
