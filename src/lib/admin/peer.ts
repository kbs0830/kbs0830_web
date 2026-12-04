import { PEER_HEADER } from "../../../scripts/lib/peer-header.js";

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
