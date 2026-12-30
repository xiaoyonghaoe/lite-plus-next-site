import { ArrowLeftRight, Cloud, Cpu, KeyRound, Lock, Shield, ShieldAlert } from 'lucide-react';

export function ArchitectureSection() {
  return (
    <section id="architecture" className="py-20 sm:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12 space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
            <Shield className="h-3.5 w-3.5" />
            <span>最小权限与物理隔离架构</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            每一层都严守安全边界，单点失陷不扩散
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            主控平面、非 root 节点探针与 Cloudflare 边缘层采用单向受控通信与双 KV 物理隔离，彻底杜绝传统面板在节点侧明文存放云凭据的风险。
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 relative">
          {/* Layer 1: Control Plane */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/90 p-6 flex flex-col justify-between gap-5 shadow-sm">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
                  <Cpu className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  Control Plane
                </span>
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  主控面板（lite-panel）
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  纯 Go (<code className="font-mono">CGO_ENABLED=0</code>) 单二进制 + 嵌入式 SQLite 与 React 19 前端。集中保管加密主密钥、Cloudflare DNS-01 凭据与全量配置编排。
                </p>
              </div>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                  <span>WebAuthn Passkey + TOTP 双因素与阶梯认证</span>
                </li>
                <li className="flex items-center gap-2">
                  <KeyRound className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                  <span>HMAC 派生节点 Token + 24h 轮换宽限期</span>
                </li>
                <li className="flex items-center gap-2">
                  <ArrowLeftRight className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                  <span>内置 AI MCP Server 与分级只读/运维 Token</span>
                </li>
              </ul>
            </div>
            <div className="rounded-xl bg-slate-100/90 dark:bg-slate-900 p-3 text-[11px] font-mono text-slate-600 dark:text-slate-400">
              HTTPS 随机高位端口 · 自签或 ACME 证书
            </div>
          </div>

          {/* Layer 2: Agent Sandbox */}
          <div className="rounded-2xl border border-blue-500/35 dark:border-blue-500/30 bg-gradient-to-b from-blue-50/70 to-white dark:from-blue-950/25 dark:to-slate-950/90 p-6 flex flex-col justify-between gap-5 shadow-md shadow-blue-600/5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-600 dark:text-emerald-400">
                  <ShieldAlert className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  Non-Root Sandbox
                </span>
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  节点探针（lite-agent）
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  以无登录账号 <code className="font-mono">lite-agent</code> 运行，仅需单条出向多路复用 <code className="font-mono">WSS</code> 长连接回连主控，节点侧<strong>零 Cloudflare Token 落盘</strong>。
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['CAP_NET_ADMIN', 'CAP_NET_RAW', 'CAP_NET_BIND_SERVICE'].map((cap) => (
                  <span
                    key={cap}
                    className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[11px] font-mono text-emerald-700 dark:text-emerald-300"
                  >
                    {cap}
                  </span>
                ))}
              </div>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-2">
                  <Shield className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span>内置 sing-box + xray-core 双内核热同步</span>
                </li>
                <li className="flex items-center gap-2">
                  <Shield className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span>nftables 端口托管、防爆破联防与回环伪装站</span>
                </li>
              </ul>
            </div>
            <div className="rounded-xl bg-slate-100/90 dark:bg-slate-900 p-3 text-[11px] font-mono text-slate-600 dark:text-slate-400">
              单条 WSS 多路复用 · 无需在被控机开放面板端口
            </div>
          </div>

          {/* Layer 3: Cloudflare Worker Edge */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/90 p-6 flex flex-col justify-between gap-5 shadow-sm">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <Cloud className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  Edge Layer · Dual KV
                </span>
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Cloudflare Worker 边缘层
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  承载公开探针墙、只读订阅边缘分发与应急 SSH 2FA 敲门，面向公网隐藏真实主控源站 IP。
                </p>
              </div>
              <div className="space-y-2 text-xs">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 bg-slate-50 dark:bg-slate-900/60">
                  <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    PUBLIC_KV（公开只读域）
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    探针墙状态 + 动态 <code className="font-mono">theme_url</code> 主题缓存 + 只读用户订阅
                  </div>
                </div>
                <div className="rounded-xl border border-amber-500/30 p-2.5 bg-amber-500/5">
                  <div className="font-mono font-semibold text-amber-700 dark:text-amber-300">
                    SSH_SECRET_KV（物理隔离域）
                  </div>
                  <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                    独立高熵 UUID 路径 + 边缘 TOTP 防重放校验 + 临时放行队列
                  </div>
                </div>
              </div>
            </div>
            <div className="rounded-xl bg-slate-100/90 dark:bg-slate-900 p-3 text-[11px] font-mono text-slate-600 dark:text-slate-400">
              在线切换主题零重部署 · 公开页绝不渲染 SSH 入口
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
