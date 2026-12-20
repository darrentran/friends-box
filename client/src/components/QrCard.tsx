import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCardProps {
  code: string;
  lanIp: string | null;
}

const TILE_COLORS = ['#FF5C8A', '#FFC947', '#A970FF', '#4EA8FF'];

export function QrCard({ code, lanIp }: QrCardProps) {
  const [useLan, setUseLan] = useState(false);
  const [customOrigin, setCustomOrigin] = useState<string>(() => {
    try {
      return window.sessionStorage.getItem('friends-box-public-origin') ?? '';
    } catch {
      return '';
    }
  });
  const [showTunnelInput, setShowTunnelInput] = useState(false);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const isLocalHost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  const normalizedCustom = customOrigin.trim().replace(/\/+$/, '');
  const hasValidCustom =
    normalizedCustom.startsWith('https://') || normalizedCustom.startsWith('http://');

  const activeOrigin = hasValidCustom
    ? normalizedCustom
    : useLan && lanIp && isLocalHost
      ? `${window.location.protocol}//${lanIp}${window.location.port ? `:${window.location.port}` : ''}`
      : window.location.origin;

  const joinUrl = `${activeOrigin}/join/${code}`;
  const displayHost = activeOrigin.replace(/^https?:\/\//, '');

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(joinUrl, {
      type: 'svg',
      margin: 1,
      width: 196,
      color: {
        dark: '#131126',
        light: '#FFFFFF',
      },
    })
      .then((svg) => {
        if (!cancelled) setQrSvg(svg);
      })
      .catch(() => {
        if (!cancelled) setQrSvg('');
      });

    return () => {
      cancelled = true;
    };
  }, [joinUrl]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  }

  return (
    <aside className="arcade-panel rounded-3xl p-5 sm:p-6 flex flex-col items-center text-center relative overflow-hidden">
      {/* Subtle decorative top accent bar */}
      <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#FF5C8A] via-[#FFC947] to-[#4EA8FF]" />

      <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[#FFD56B] mt-1">
        JOIN ON YOUR PHONE
      </h2>

      <p className="text-sm text-[#C7C2E6] mt-1.5 break-all">
        Go to <span className="font-bold text-white">{displayHost}/join</span>
      </p>

      <div className="mt-4 w-full">
        <span className="block text-xs uppercase tracking-[0.18em] text-[#9A93C2] font-bold mb-2">
          Room Code
        </span>
        <div
          id="host-room-code"
          className="grid grid-cols-4 gap-2.5 max-w-[268px] mx-auto"
          aria-label={`Room code ${code}`}
        >
          {code.split('').map((char, idx) => (
            <div
              key={`${char}-${idx}`}
              className="code-tile aspect-square rounded-2xl flex items-center justify-center text-3xl sm:text-4xl"
              style={{
                backgroundColor: TILE_COLORS[idx % TILE_COLORS.length],
              }}
            >
              {char}
            </div>
          ))}
        </div>
      </div>

      {/* QR Code */}
      <div className="mt-5 bg-white p-3 rounded-2xl shadow-[0_12px_28px_rgba(0,0,0,0.4)]">
        {qrSvg ? (
          <div
            className="w-[152px] h-[152px] sm:w-[172px] sm:h-[172px] [&>svg]:w-full [&>svg]:h-full"
            dangerouslySetInnerHTML={{ __html: qrSvg }}
            aria-label="QR code to join room"
          />
        ) : (
          <div className="w-[164px] h-[164px] flex items-center justify-center text-xs text-slate-500">
            Generating QR…
          </div>
        )}
      </div>

      <p className="text-xs text-[#A59FCE] mt-2.5 font-medium">
        Scan to auto-fill code <strong className="text-white">{code}</strong>
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 w-full">
        <button
          id="copy-join-link-btn"
          type="button"
          onClick={handleCopy}
          className="btn-tactile btn-secondary rounded-xl px-3.5 py-2 text-xs"
        >
          {copied ? 'Link Copied!' : 'Copy Join Link'}
        </button>

        <a
          id="open-phone-tab-link"
          href={`/join/${code}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-tactile btn-secondary rounded-xl px-3.5 py-2 text-xs no-underline"
        >
          Test in New Tab ↗
        </a>
      </div>

      {!isLocalHost || hasValidCustom ? (
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#2CEAA3]/15 border border-[#2CEAA3]/40 px-3 py-1 text-[11px] font-bold text-[#2CEAA3]">
          🌐 Public link active — works off Wi-Fi!
        </div>
      ) : null}

      {isLocalHost && (
        <div className="mt-3 flex flex-col items-center gap-1.5 w-full">
          {lanIp && !hasValidCustom && (
            <button
              id="toggle-lan-qr-btn"
              type="button"
              onClick={() => setUseLan((prev) => !prev)}
              className="text-[11px] font-semibold text-[#8FD1FF] hover:text-white underline underline-offset-4 cursor-pointer bg-transparent border-0"
            >
              {useLan
                ? `Using Wi-Fi LAN (${lanIp}) — switch to localhost`
                : `Switch QR to Wi-Fi IP (${lanIp}) for real phones`}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowTunnelInput((s) => !s)}
            className="text-[11px] font-semibold text-[#C7C2E6] hover:text-white underline underline-offset-4 cursor-pointer bg-transparent border-0"
          >
            {hasValidCustom
              ? '🌐 Edit / clear public tunnel URL'
              : '🌐 Playing outside Wi-Fi? Paste tunnel URL'}
          </button>

          {showTunnelInput && (
            <div className="w-full rounded-2xl bg-[#14112B] border border-white/15 p-2.5 text-left flex flex-col gap-1.5">
              <div className="text-[10px] font-bold text-[#9A93C2]">
                Run <code className="text-[#FFC947]">npm run tunnel</code> and paste the https URL:
              </div>
              <div className="flex gap-1.5">
                <input
                  type="url"
                  value={customOrigin}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomOrigin(val);
                    try {
                      if (val.trim()) {
                        window.sessionStorage.setItem('friends-box-public-origin', val.trim());
                      } else {
                        window.sessionStorage.removeItem('friends-box-public-origin');
                      }
                    } catch {
                      // Ignore storage errors
                    }
                  }}
                  placeholder="https://xyz.trycloudflare.com"
                  className="flex-1 min-w-0 rounded-xl bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-[#6E6896] focus:outline-none focus:border-[#2CEAA3]"
                />
                {customOrigin && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomOrigin('');
                      try {
                        window.sessionStorage.removeItem('friends-box-public-origin');
                      } catch {}
                    }}
                    className="rounded-xl bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white border-0 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
