import {
  ArrowRight,
  ChevronDown,
  Cloud,
  Cpu,
  Layers,
  Moon,
  Network,
  Play,
  ShieldCheck,
  Sun,
  Terminal,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { ArchitectureSection } from './components/ArchitectureSection';
import { DemoPreviewSection } from './components/DemoPreviewSection';
import { InstallGeneratorSection } from './components/InstallGeneratorSection';

const GITHUB_URL = 'https://github.com/xiaoyonghaoe/lite-plus-next';

function Github({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11.02 11.02 0 0 1 5.78 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.58.24 2.75.12 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

const FEATURES = [
  {
    icon: Layers,
    title: '双内核协同编排',
    badge: 'sing-box + xray-core',
    desc: '原生统一管理双代理内核，支持跨内核路由一致性校验、同节点防端口撞车检测、虚拟入站权密分离与就地改名不断网。',
    color: 'text-blue-600 dark:text-blue-400 bg-blue-500/10',
  },
  {
    icon: Network,
    title: '无限网络拓扑画布',
    badge: 'Canvas 联动',
    desc: '在无限画布上直观查看入口、中转、家宽落地节点关系，支持拖拽布局、路由组 1:1 绑定及一键下发防火墙自动放行。',
    color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10',
  },
  {
    icon: ShieldCheck,
    title: '非 root 探针与联防防火墙',
    badge: 'nftables · 防爆破',
    desc: '最小权限无登录探针自动托管 nftables 端口规则，支持跨节点防爆破联防组广播封禁，以及回环伪装站与 ACME 证书自动化。',
    color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
  },
  {
    icon: Cloud,
    title: 'Cloudflare Worker 边缘层',
    badge: '双 KV 隔离',
    desc: '内置 LuminaPlus 探针主题与在线 theme_url 动态代理换肤、只读用户订阅分发，以及独立 KV 隔离的 SSH TOTP 2FA 应急敲门。',
    color: 'text-amber-600 dark:text-amber-400 bg-amber-500/10',
  },
  {
    icon: Wallet,
    title: '三网监控与成本中心',
    badge: 'CN2 / 9929 · 账单',
    desc: '内置全国 31 省三网延迟与回程切线探测、Telegram Bot 告警静默策略，同时提供多币种实付账单、汇率换算与月度续费预测。',
    color: 'text-rose-600 dark:text-rose-400 bg-rose-500/10',
  },
  {
    icon: Terminal,
    title: 'AI 原生控制层与 CLI',
    badge: 'MCP · lite-ctl',
    desc: '内置标准 MCP Server 与 lite-ctl 命令行工具（支持 --json 与 --dry-run），配合分级只读/运维 API Token 与全链路审计日志。',
    color: 'text-violet-600 dark:text-violet-400 bg-violet-500/10',
  },
];

const FAQS = [
  {
    q: '在线 Demo 中的操作会影响别人或上传到服务器吗？',
    a: '不会。在线 Demo 直接复用真实 lite-plus-next/web 前端，并在浏览器内挂载了轻量模拟后端。你新增的节点、入站、路由等状态仅保存在你自己的浏览器 localStorage（约 40 KB），探针遥测指标由前端平滑随机游走算法实时生成，完全零服务器存储，随时可点击顶部「重置演示数据」恢复初始状态。',
  },
  {
    q: '在 Demo 中新增一条入站后，其他页面能直接用到吗？',
    a: '可以！Demo 内部采用单一数据源状态机。你在「入站管理」新增入站后，会立即联动到「出站管理（从入站一键生成）」、「路由与规则（来源入站与命中测试）」、「网络拓扑画布」、「用户授权」以及「防火墙托管规则」。',
  },
  {
    q: '实际部署对服务器配置有什么要求？',
    a: '主控 lite-panel 与探针 lite-agent 均为纯 Go 静态单二进制（CGO_ENABLED=0），支持 Linux amd64 与 arm64。主控与探针在常规多节点场景下内存占用极低，512 MB ~ 1 GB 内存的轻量 VPS 即可稳定运行。',
  },
  {
    q: '官网独立仓库如何保证 Demo 前端始终与主仓库同步？',
    a: '本官网仓库通过 sync-upstream.mjs 与 GitHub Actions repository_dispatch 与 lite-plus-next 主仓联动：主仓 web/ 更新后会自动触发官网仓拉取最新前端、执行 TypeScript 契约防漂移校验并自动重新构建发布。',
  },
];

export function App() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    window.localStorage.setItem('lite_site_theme', next ? 'dark' : 'light');
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#070b14]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5 group shrink-0">
            <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold text-sm flex items-center justify-center shadow-md shadow-blue-600/25 shrink-0">
              L+
            </span>
            <div className="leading-tight whitespace-nowrap">
              <div className="font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5 whitespace-nowrap">
                <span>Lite-Plus Next</span>
                <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  v2.0
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                sing-box + Xray 一体化控制面板
              </div>
            </div>
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
            <a href="#preview" className="whitespace-nowrap hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              在线预览
            </a>
            <a href="/probe" className="whitespace-nowrap hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              探针墙 Demo
            </a>
            <a href="#features" className="whitespace-nowrap hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              核心特性
            </a>
            <a href="#architecture" className="whitespace-nowrap hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              安全架构
            </a>
            <a href="#install" className="whitespace-nowrap hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              一键安装
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="切换明暗主题"
              className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:border-blue-400/60 transition-colors shrink-0"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-400/60 transition-colors whitespace-nowrap shrink-0"
            >
              <Github className="h-4 w-4 shrink-0" />
              <span>GitHub</span>
            </a>
            <a
              href="/demo/"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3.5 text-xs sm:text-sm font-semibold shadow-sm shadow-blue-600/25 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-current shrink-0" />
              <span>体验 Demo</span>
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden hero-grid-bg border-b border-slate-200/80 dark:border-slate-800/80">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[780px] rounded-full bg-gradient-to-r from-blue-600/20 via-indigo-500/15 to-cyan-400/15 blur-3xl"
          />
          <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-20 sm:pt-28 sm:pb-24 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 px-3.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 shadow-sm mb-6">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>纯 Go 单二进制 · React 19 · Cloudflare Worker 边缘增强</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.16]">
              面向多节点运维与自建线路的
              <br />
              <span className="bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-500 bg-clip-text text-transparent">
                新一代一体化控制面板
              </span>
            </h1>

            <p className="mt-6 max-w-2xl mx-auto text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
              原生协同 <strong className="text-slate-800 dark:text-slate-200 font-semibold">sing-box + xray-core</strong> 双内核，搭配非 root 最小权限探针、可视化无限网络拓扑画布、自动化伪装站与双 KV 物理隔离 SSH 应急敲门。
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <a
                href="/demo/"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-6 py-3.5 text-sm sm:text-base font-semibold shadow-xl shadow-blue-600/25 transition-all hover:-translate-y-0.5"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>立即进入在线 Demo（免密直达）</span>
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#install"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-500 dark:hover:border-blue-500 text-slate-800 dark:text-slate-100 px-6 py-3.5 text-sm sm:text-base font-semibold transition-all"
              >
                <Terminal className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>生成一键安装命令</span>
              </a>
            </div>

            {/* Key Metrics Strip */}
            <div className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl mx-auto">
              {[
                { val: 'CGO=0', label: '纯 Go 单二进制交付' },
                { val: '16 视图', label: '全栈运维与拓扑编排' },
                { val: '3 Capabilities', label: '非 root 最小权限探针' },
                { val: 'MIT 开源', label: '支持 amd64 / arm64' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/70 backdrop-blur px-4 py-3"
                >
                  <div className="text-base sm:text-lg font-bold font-mono text-slate-900 dark:text-white">
                    {stat.val}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Live Operable Demo Preview */}
        <DemoPreviewSection />

        {/* Bento Features */}
        <section id="features" className="py-20 sm:py-24 bg-slate-100/60 dark:bg-slate-900/35 border-y border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12 space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/25 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                <Cpu className="h-3.5 w-3.5" />
                <span>全链路运维能力矩阵</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                从节点部署到线路编排、安全防护与成本核算
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
                告别拼凑多套面板与脚本的割裂体验，一套轻量化控制面覆盖多节点自建线路的全生命周期。
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="group rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-950/90 p-6 transition-all hover:border-blue-400/60 dark:hover:border-blue-500/50 hover:shadow-lg hover:shadow-blue-600/5"
                  >
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${feat.color}`}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200/70 dark:border-slate-800">
                        {feat.badge}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {feat.title}
                    </h3>
                    <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Security & Architecture Blueprint */}
        <ArchitectureSection />

        {/* Interactive Install Generator */}
        <InstallGeneratorSection />

        {/* Deployment Comparison & FAQ */}
        <section id="faq" className="py-20 sm:py-24">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10 space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                常见问题解答
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                关于在线演示机制、资源占用与双仓库自动同步的说明
              </p>
            </div>

            <div className="space-y-3">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/80 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-sm font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-800/70 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Bottom CTA Banner */}
            <div className="mt-16 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 p-8 sm:p-10 text-center text-white shadow-xl shadow-blue-600/20">
              <h3 className="text-xl sm:text-2xl font-bold">
                准备好上手体验 Lite-Plus Next 了吗？
              </h3>
              <p className="mt-2 text-sm text-blue-100 max-w-xl mx-auto">
                无需准备服务器，立即在浏览器打开完整可操作面板，体验新增入站、拓扑连线与规则命中测试。
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="/demo/"
                  className="inline-flex items-center gap-2 rounded-xl bg-white text-blue-700 hover:bg-blue-50 px-6 py-3 text-sm font-bold shadow-md transition-colors"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>打开在线交互 Demo</span>
                </a>
                <a
                  href={`${GITHUB_URL}/releases`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 text-white px-5 py-3 text-sm font-semibold transition-colors"
                >
                  <Github className="h-4 w-4" />
                  <span>查看 GitHub Releases</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#050810] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span className="h-6 w-6 rounded-md bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center">
              L+
            </span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">Lite-Plus Next</span>
            <span>· MIT 开源协议</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="/demo/" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
              在线 Demo
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              GitHub 仓库
            </a>
            <a
              href={`${GITHUB_URL}/blob/main/docs/CLOUDFLARE_WORKER_DEPLOY.md`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              CF Worker 部署指南
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
