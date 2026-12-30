import {
  Activity,
  ArrowDownToLine,
  ExternalLink,
  GitBranch,
  LayoutDashboard,
  Network,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';

interface PreviewTab {
  key: string;
  label: string;
  route: string;
  hint: string;
  icon: typeof LayoutDashboard;
}

const PREVIEW_TABS: PreviewTab[] = [
  {
    key: 'dashboard',
    label: '仪表盘总览',
    route: '/demo/dashboard',
    hint: '实时平滑遥测心跳、今日流量趋势与本月账单总览',
    icon: LayoutDashboard,
  },
  {
    key: 'topology',
    label: '网络拓扑画布',
    route: '/demo/topology',
    hint: '无限画布可视化编排中转链路、防火墙与路由组绑定',
    icon: Network,
  },
  {
    key: 'inbounds',
    label: '双内核入站',
    route: '/demo/inbounds',
    hint: '新增入站/虚拟入站后，立即同步至出站、路由与拓扑页',
    icon: ArrowDownToLine,
  },
  {
    key: 'routes',
    label: '路由与命中测试',
    route: '/demo/routes',
    hint: '输入 chatgpt.com 等域名，体验真实规则链命中测试',
    icon: GitBranch,
  },
  {
    key: 'firewall',
    label: '防火墙与联防',
    route: '/demo/firewall',
    hint: 'nftables 端口托管、防爆破联防组与 SSH 2FA 临时敲门',
    icon: ShieldCheck,
  },
  {
    key: 'billing',
    label: '成本中心',
    route: '/demo/billing',
    hint: '多币种汇率换算、月度续费预算规划与实付消费流水',
    icon: Wallet,
  },
  {
    key: 'monitor',
    label: '网络监控',
    route: '/demo/monitor',
    hint: '全国 31 省三网延迟测速与 CN2 GIA / 9929 回程监测',
    icon: Activity,
  },
];

export function DemoPreviewSection() {
  const [activeKey, setActiveKey] = useState<string>('dashboard');
  const activeTab = PREVIEW_TABS.find((t) => t.key === activeKey) ?? PREVIEW_TABS[0]!;
  const iframeSrc = `${activeTab.route}?embed=1`;

  return (
    <section id="preview" className="relative py-20 sm:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/25 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-600 dark:text-blue-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>真实前端 · 零后端沙箱实时可操作</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              无需部署，直接在浏览器体验完整 16 个管理视图
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              下方嵌入的正是 <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-800 dark:text-slate-200">lite-plus-next/web</code> 真实管理端。所有新增节点、入站、出站与路由变更都会保存在你的浏览器本地缓存（约 40 KB）并实时跨页联动，支持随时一键重置。
            </p>
          </div>
          <a
            href={activeTab.route}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 text-sm font-semibold shadow-lg shadow-blue-600/20 transition-all shrink-0"
          >
            <span>全屏打开完整 Demo</span>
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>

        {/* Module quick-switcher pills */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {PREVIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.key === activeKey;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveKey(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all border ${
                  isActive
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-white dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-400/60 dark:hover:border-blue-500/50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Browser Frame Container */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0b1120] shadow-2xl shadow-slate-900/10 dark:shadow-black/50 overflow-hidden">
          <div className="h-11 px-4 border-b border-slate-200 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-900/90 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 shrink-0">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400/90" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/90" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/90" />
            </div>

            <div className="flex-1 max-w-xl mx-auto hidden sm:flex items-center justify-between rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
              <span className="truncate">https://lite-plus-next.66660511.xyz{activeTab.route}</span>
              <span className="text-emerald-600 dark:text-emerald-400 shrink-0 ml-2">● 实时可交互</span>
            </div>

            <a
              href={activeTab.route}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline shrink-0"
            >
              <span>新窗全屏</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="px-4 py-2 bg-blue-50/70 dark:bg-blue-950/30 border-b border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>当前视图说明：{activeTab.hint}</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              提示：支持直接点击左侧菜单切换全部 16 个页面，也可体验轻便登录与一键重置
            </span>
          </div>

          <div className="relative w-full h-[640px] sm:h-[720px] bg-slate-50 dark:bg-[#090d16]">
            <iframe
              key={iframeSrc}
              src={iframeSrc}
              title={`Lite-Plus Next 在线演示 · ${activeTab.label}`}
              className="w-full h-full border-0"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
