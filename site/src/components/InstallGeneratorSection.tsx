import { Check, Container, Copy, Server, Terminal } from 'lucide-react';
import { useMemo, useState } from 'react';

type InstallMode = 'panel' | 'agent' | 'docker';

export function InstallGeneratorSection() {
  const [mode, setMode] = useState<InstallMode>('panel');
  const [useFixedPort, setUseFixedPort] = useState(false);
  const [port, setPort] = useState('27902');
  const [domain, setDomain] = useState('');
  const [useGithubProxy, setUseGithubProxy] = useState(false);
  const [agentPanelUrl, setAgentPanelUrl] = useState('https://panel.example.com:27902');
  const [agentIgnoreCert, setAgentIgnoreCert] = useState(true);
  const [agentNoTuning, setAgentNoTuning] = useState(false);
  const [copied, setCopied] = useState(false);

  const command = useMemo(() => {
    const proxyPrefix = useGithubProxy ? 'https://ghfast.top/' : '';

    if (mode === 'panel') {
      const base = `curl -fsSL ${proxyPrefix}https://raw.githubusercontent.com/xiaoyonghaoe/lite-plus-next/main/scripts/install-panel.sh | sudo bash`;
      const flags: string[] = [];
      if (useFixedPort && port.trim()) flags.push(`--port ${port.trim()}`);
      if (domain.trim()) flags.push(`--domain ${domain.trim()}`);
      if (useGithubProxy) flags.push('--github-proxy https://ghfast.top/');
      return flags.length > 0 ? `${base} -s -- \\\n  ${flags.join(' \\\n  ')}` : base;
    }

    if (mode === 'agent') {
      const base = `curl -fsSL ${proxyPrefix}https://raw.githubusercontent.com/xiaoyonghaoe/lite-plus-next/main/scripts/install-agent.sh | sudo bash -s --`;
      const flags = [
        `--panel ${agentPanelUrl.trim() || 'https://panel.example.com:27902'}`,
        '--token <YOUR_AGENT_TOKEN>',
      ];
      if (agentIgnoreCert) flags.push('--ignore-cert');
      if (agentNoTuning) flags.push('--no-tuning');
      if (useGithubProxy) flags.push('--github-proxy https://ghfast.top/');
      return `${base} \\\n  ${flags.join(' \\\n  ')}`;
    }

    return [
      '# 1. 启动主控面板（linux/amd64 & linux/arm64 双架构镜像）',
      'docker run -d \\',
      '  --name lite-panel \\',
      '  --restart unless-stopped \\',
      `  -p ${useFixedPort && port.trim() ? port.trim() : '28888'}:8080 \\`,
      '  -v "$(pwd)/lite-panel-data:/data" \\',
      '  ghcr.io/xiaoyonghaoe/lite-plus-next-panel:latest',
      '',
      '# 2. 启动非 root 最小权限探针（仅授予 3 项必要 Capabilities）',
      'docker run -d \\',
      '  --name lite-agent \\',
      '  --restart unless-stopped \\',
      '  --network host \\',
      '  --cap-drop ALL \\',
      '  --cap-add NET_ADMIN --cap-add NET_RAW --cap-add NET_BIND_SERVICE \\',
      `  -e LITE_AGENT_ENDPOINT=${agentPanelUrl.trim() || 'https://panel.example.com:27902'} \\`,
      '  -e LITE_AGENT_TOKEN=<YOUR_AGENT_TOKEN> \\',
      '  ghcr.io/xiaoyonghaoe/lite-plus-next-agent:latest',
    ].join('\n');
  }, [
    mode,
    useFixedPort,
    port,
    domain,
    useGithubProxy,
    agentPanelUrl,
    agentIgnoreCert,
    agentNoTuning,
  ]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignored
    }
  };

  return (
    <section id="install" className="py-20 sm:py-24 bg-slate-100/70 dark:bg-slate-900/40 border-y border-slate-200/80 dark:border-slate-800/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10 space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <Terminal className="h-3.5 w-3.5" />
            <span>1 分钟部署 · 自动校验 SHA256</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            交互式一键安装命令生成器
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            原生支持 Linux <code className="font-mono text-xs">amd64</code> / <code className="font-mono text-xs">arm64</code>。按需勾选下方参数，实时生成可复制的生产级部署脚本。
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Mode & options */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/90 p-5 space-y-5 shadow-sm">
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
              {(
                [
                  { id: 'panel', label: '主控面板', icon: Server },
                  { id: 'agent', label: '节点探针', icon: Terminal },
                  { id: 'docker', label: 'Docker', icon: Container },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {mode === 'panel' && (
              <div className="space-y-4">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useFixedPort}
                    onChange={(e) => setUseFixedPort(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div className="text-xs">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      指定固定监听端口
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">
                      不勾选时默认自动持久化随机高位端口（20000–59999）
                    </div>
                  </div>
                </label>

                {useFixedPort && (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      监听端口
                    </label>
                    <input
                      type="text"
                      value={port}
                      onChange={(e) => setPort(e.target.value)}
                      placeholder="27902"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    绑定 HTTPS 域名（可选）
                  </label>
                  <input
                    type="text"
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    placeholder="panel.example.com"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            )}

            {mode === 'agent' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    主控面板地址
                  </label>
                  <input
                    type="text"
                    value={agentPanelUrl}
                    onChange={(e) => setAgentPanelUrl(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={agentIgnoreCert}
                    onChange={(e) => setAgentIgnoreCert(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>跳过主控自签证书校验（<code className="font-mono">--ignore-cert</code>）</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={agentNoTuning}
                    onChange={(e) => setAgentNoTuning(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>跳过 BBR / sysctl / swap 系统调优（<code className="font-mono">--no-tuning</code>）</span>
                </label>
              </div>
            )}

            {mode === 'docker' && (
              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
                <p>
                  GHCR 官方多架构镜像随每次 Release 自动构建推送，主控数据持久化挂载于宿主机 <code className="font-mono text-slate-800 dark:text-slate-200">./lite-panel-data</code>。
                </p>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700 dark:text-slate-300">
                    探针连接主控地址
                  </label>
                  <input
                    type="text"
                    value={agentPanelUrl}
                    onChange={(e) => setAgentPanelUrl(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            )}

            {mode !== 'docker' && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={useGithubProxy}
                    onChange={(e) => setUseGithubProxy(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>启用 GitHub 下载镜像加速（<code className="font-mono">ghfast.top</code>）</span>
                </label>
              </div>
            )}
          </div>

          {/* Right: Terminal block */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0b1120] text-slate-100 overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-slate-800 bg-slate-900/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
                <Terminal className="h-3.5 w-3.5 text-blue-400" />
                <span>
                  {mode === 'panel'
                    ? 'install-panel.sh (systemd)'
                    : mode === 'agent'
                      ? 'install-agent.sh (非 root 探针)'
                      : 'docker-run (GHCR amd64/arm64)'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1 text-xs font-medium transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-400">已复制</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>复制命令</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-5 overflow-x-auto text-xs sm:text-[13px] leading-relaxed font-mono text-sky-100">
              <code>{command}</code>
            </pre>
            <div className="px-5 py-3 border-t border-slate-800/80 bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>支持 <code className="text-slate-200">--upgrade</code> 原地平滑升级，保留现有配置与数据库</span>
              <span>MIT 开源协议</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
