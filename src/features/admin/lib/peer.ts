import { PEER_HEADER } from "@scripts/lib/peer-header.js";

// 「這個沒帶 Cloudflare 標頭的請求，是不是真的從桌機自己或 Tailscale 來的」（2026-12-04 資安檢查，細節在 scripts/lib/peer-header.js）。
// 信任的來源：loopback（127.0.0.0/8、::1）、Tailscale（100.64.0.0/10、fd7a:115c:a1e0::/48）。
// 區網（192.168.x、10.x…）預設不信任：前門監聽所有網卡，區網裡的訪客手機、IoT 裝置都連得到 3000 埠。
// 要讓區網某台裝置直接進後台：.env.local 的 ADMIN_LOCAL_NETS（逗號分隔的 IPv4 或 IPv4 CIDR，例 192.168.50.20 或 192.168.50.0/28）。
export { PEER_HEADER };

type HeaderLike = Pick<Headers, "get">;

function ipv4ToInt(ip: string): number | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  if (parts.some((n) => n > 255)) return null;
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inCidr(ip: number, cidr: string): boolean {
  const [base, bitsRaw] = cidr.split("/");
  const b = ipv4ToInt(base.trim());
  if (b === null) return false;
  const bits = bitsRaw === undefined ? 32 : Number(bitsRaw);
  if (!Number.isInteger(bits) || bits < 0 || bits > 32) return false;
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ip & mask) === (b & mask);
}

/** 對端位址是不是可信（IPv4-mapped IPv6 先還原成 IPv4）；格式怪的一律 false */
export function isTrustedPeer(raw: string, extraNets = process.env.ADMIN_LOCAL_NETS ?? ""): boolean {
  let ip = raw.trim().toLowerCase();
  if (ip.startsWith("::ffff:") && ip.includes(".")) ip = ip.slice(7);
  const v4 = ipv4ToInt(ip);
  if (v4 !== null) {
    if (inCidr(v4, "127.0.0.0/8") || inCidr(v4, "100.64.0.0/10")) return true;
    return extraNets.split(",").map((s) => s.trim()).filter(Boolean).some((c) => inCidr(v4, c));
  }
  return ip === "::1" || ip.startsWith("fd7a:115c:a1e0:");
}

/**
 * 沒帶 Cloudflare 標頭的請求算不算「本機」。對端位址由前門蓋上（PEER_HEADER，外面送的會被蓋掉）。
 * 沒有這個標頭：正式站（NODE_ENV=production）一律不信任（fail closed：前門沒蓋就是設定錯了）；
 * 開發（next dev）、單元測試沒有前門，維持原本「沒 Cloudflare 標頭就是本機」。
 */
export function isTrustedLocalPeer(h: HeaderLike): boolean {
  const peer = h.get(PEER_HEADER);
  if (peer === null) return process.env.NODE_ENV !== "production";
  return isTrustedPeer(peer);
}

/** Host 標頭的主機名（去掉埠；[::1]:3000 → ::1）。格式怪的回 null */
function hostnameOf(raw: string): string | null {
  const v = raw.trim().toLowerCase();
  const m = /^(?:\[([0-9a-f:.]+)\]|([^:/@\s\[\]]+))(?::\d{1,5})?$/.exec(v);
  return m ? (m[1] ?? m[2]).replace(/\.$/, "") : null;
}

/**
 * 擋 DNS rebinding（健檢 §5.4-B）：本機請求的 Host 一定要是「自己人的名字」，不能是外面的網域指到 127.0.0.1。
 * 放行：IP 位址（瀏覽器開的是 IP，沒有網域可以被改指）、localhost／*.localhost、沒有點的單一標籤名稱（公開 DNS 沒有這種網域，例如 Tailscale 短名）、
 * *.ts.net（Tailscale MagicDNS，名稱由 Tailscale 管，不能被改指到別處）、.env.local 的 ADMIN_LOCAL_HOSTS（逗號分隔的完整主機名，其他名稱要放行時加）。
 * 沒有 Host：正式站一律不信任；開發、單元測試沒有前門就維持原本行為。
 */
export function isTrustedHost(raw: string | null, extraHosts = process.env.ADMIN_LOCAL_HOSTS ?? ""): boolean {
  if (raw === null) return process.env.NODE_ENV !== "production";
  const host = hostnameOf(raw);
  if (!host) return false;
  if (ipv4ToInt(host) !== null || host.includes(":")) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".ts.net") || !host.includes(".")) return true;
  return extraHosts.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).includes(host);
}
