# Lite-Plus Next 官方产品站与在线交互 Demo

本仓库是 **Lite-Plus Next** 的独立官方站点工程，与主仓库 `lite-plus-next` 彻底解耦，包含：

- **`site/`**：纯中文官方产品站（Hero + 内嵌实时 Demo 预览 + 核心能力矩阵 + 安全架构图 + 交互式一键安装生成器）。
- **`demo-runtime/`**：浏览器内嵌虚假后端（拦截 `/api/v1/*` 请求、单一数据源全链路联动、平滑随机游走遥测、轻便免密/一键登录壳与本地持久化）。
- **`demo-shell/`**：无侵入 Vite 组合构建层（通过 `virtual:demo-entry` 直接挂载主仓 `web/`，无需修改主仓业务代码）。
- **`scripts/sync-upstream.mjs`**：自动同步主仓 `web/` 至 `upstream-web/`（本地优先读取同级 `../lite-plus-next/web`，CI 远端自动 `sparse-checkout`）。

## 快速开始

```bash
# 1. 同步主仓库最新 web/ 前端（CI 或无本地同级目录时使用 npm run sync:remote）
npm run sync

# 2. 本地联调（官网 http://127.0.0.1:5174 + 在线 Demo http://127.0.0.1:5174/demo/）
npm run dev

# 3. 运行类型检查、Mock 后端单测与合并生产构建（输出至 dist/）
npm run typecheck
npm run test
npm run build
npm run preview
```

## 自动同步主仓改动（GitHub Actions）

1. 在主仓库 `lite-plus-next` 配置：
   - Repository Variable：`SITE_REPO` = `<owner>/lite-plus-next-site`
   - Repository Secret：`SITE_DISPATCH_TOKEN`（具备官网仓 `contents: write` 权限的 PAT）
2. 当主仓 `web/**` 更新或发布新 Release 时，主仓 `.github/workflows/notify-site.yml` 会自动向本仓库派发 `upstream-web-updated` 事件，触发本仓库 `.github/workflows/deploy.yml` 拉取最新前端、执行类型防漂移校验并重新部署静态产物。
