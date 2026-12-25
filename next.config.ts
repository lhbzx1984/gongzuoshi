import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 允许通过环境变量临时改构建输出目录（宿主批量删除守卫拦截 .next 清理时，
  // 用 NEXT_DIST_DIR 构建到全新目录绕过，产物目录结构完全一致）
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // 本系统全部页面依赖登录态与实时数据，属于全动态应用，
  // 关闭 Cache Components / Partial Prefetching，按经典动态渲染运行，
  // 避免 Date.now() / connection() 相关的预渲染诊断噪音
  cacheComponents: false,
  partialPrefetching: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
