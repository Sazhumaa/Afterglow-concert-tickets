import { escapeHtml } from './formatters';

interface MiniZoneShape {
  code: string;
  label: string;
  d: string;
  cx: number;
  cy: number;
}

const MINI_LAYOUT_SHAPES: Record<string, MiniZoneShape[]> = {
  festival_standing: [
    { code: 'VIP_PIT', label: 'VIP PIT', d: 'M150,92 L410,92 L430,158 L130,158 Z', cx: 280, cy: 127 },
    { code: 'FEST_A', label: 'FEST A', d: 'M122,168 L438,168 L458,238 L102,238 Z', cx: 280, cy: 205 },
    { code: 'FEST_B', label: 'FEST B', d: 'M98,248 L462,248 L480,312 L80,312 Z', cx: 280, cy: 282 },
    { code: 'TRIBUNE_L', label: 'TRIB L', d: 'M30,120 L108,150 L80,295 L22,272 Z', cx: 62, cy: 212 },
    { code: 'TRIBUNE_R', label: 'TRIB R', d: 'M530,120 L452,150 L480,295 L538,272 Z', cx: 498, cy: 212 },
  ],
  amphitheater_seated: [
    { code: 'VIP_PIT', label: 'ORCH VIP', d: 'M158,92 Q280,118 402,92 L422,158 Q280,186 138,158 Z', cx: 280, cy: 132 },
    { code: 'FEST_A', label: 'LOWER', d: 'M122,168 Q280,204 438,168 L464,238 Q280,276 96,238 Z', cx: 280, cy: 214 },
    { code: 'FEST_B', label: 'UPPER', d: 'M86,248 Q280,290 474,248 L496,312 Q280,350 64,312 Z', cx: 280, cy: 294 },
    { code: 'TRIBUNE_L', label: 'BOX L', d: 'M28,118 L108,152 L82,265 L22,238 Z', cx: 62, cy: 196 },
    { code: 'TRIBUNE_R', label: 'BOX R', d: 'M532,118 L452,152 L478,265 L538,238 Z', cx: 498, cy: 196 },
  ],
  club_stage: [
    { code: 'VIP_PIT', label: 'FRONT', d: 'M145,94 L415,94 L415,164 L145,164 Z', cx: 280, cy: 131 },
    { code: 'FEST_A', label: 'FLOOR', d: 'M120,174 L440,174 L440,256 L120,256 Z', cx: 280, cy: 216 },
    { code: 'FEST_B', label: 'BALCONY', d: 'M110,266 L450,266 L450,316 L110,316 Z', cx: 280, cy: 293 },
    { code: 'TRIBUNE_L', label: 'BOOTH L', d: 'M32,126 L106,126 L106,256 L32,256 Z', cx: 69, cy: 193 },
    { code: 'TRIBUNE_R', label: 'BOOTH R', d: 'M454,126 L528,126 L528,256 L454,256 Z', cx: 491, cy: 193 },
  ],
};

export interface MiniZoneCategory {
  nama_kategori?: string;
  zone_code?: string | null;
  kuota_total?: number;
  kuota_terjual?: number;
  kuota_hold?: number;
  kuota_komplimen?: number;
  kuota_tersedia?: number;
}

export function renderMiniZoneMapSvg(
  preset?: string | null,
  options: { highlightCode?: string | null; categories?: MiniZoneCategory[] } = {}
): string {
  const key = preset && MINI_LAYOUT_SHAPES[preset] ? preset : 'festival_standing';
  const shapes = MINI_LAYOUT_SHAPES[key];
  const zoneMap = new Map<string, MiniZoneCategory>();
  (options.categories || []).forEach((c) => {
    if (c.zone_code) zoneMap.set(String(c.zone_code), c);
  });
  const hl = options.highlightCode ? String(options.highlightCode) : '';

  const zonePaths = shapes
    .map((s) => {
      const cat = zoneMap.get(s.code);
      const isHighlight = hl === s.code;
      const avail = cat
        ? Number(
            cat.kuota_tersedia ??
              Math.max(0, Number(cat.kuota_total || 0) - Number(cat.kuota_terjual || 0) - Number(cat.kuota_hold || 0) - Number(cat.kuota_komplimen || 0))
          )
        : -1;
      const isSoldOut = Boolean(cat && avail <= 0);
      const isAlmost = Boolean(cat && avail > 0 && Number(cat.kuota_total || 0) > 0 && avail / Number(cat.kuota_total) <= 0.15);

      let fill = 'rgba(148,136,146,0.08)';
      let stroke = 'rgba(148,136,146,0.28)';
      let strokeW = '1.4';
      let sub = '';

      if (cat) {
        if (isSoldOut) {
          fill = 'rgba(120,115,125,0.28)';
          stroke = 'rgba(140,135,148,0.6)';
          sub = 'HABIS';
        } else if (isAlmost) {
          fill = 'rgba(245,158,11,0.24)';
          stroke = 'rgba(245,158,11,0.85)';
          sub = `${avail} sisa`;
        } else {
          fill = 'rgba(209,77,145,0.22)';
          stroke = 'rgba(209,77,145,0.8)';
          sub = `${avail} sisa`;
        }
      }

      if (isHighlight) {
        fill = 'rgba(209,77,145,0.42)';
        stroke = '#ec4899';
        strokeW = '3';
      }

      const displayLabel = cat?.nama_kategori ? String(cat.nama_kategori).slice(0, 12).toUpperCase() : s.label;
      const title = cat ? `${cat.nama_kategori} (${s.code}) — ${avail} sisa` : `${s.label} (${s.code})`;

      return `
        <g>
          <path d="${s.d}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}" />
          <text x="${s.cx}" y="${sub ? s.cy - 4 : s.cy + 4}" text-anchor="middle" font-size="13" font-weight="700" font-family="'Plus Jakarta Sans', system-ui, sans-serif" fill="currentColor" opacity="${cat || isHighlight ? '1' : '0.62'}">${escapeHtml(displayLabel)}</text>
          ${sub ? `<text x="${s.cx}" y="${s.cy + 14}" text-anchor="middle" font-size="11" font-weight="600" font-family="'JetBrains Mono', monospace" fill="currentColor" opacity="0.75">${escapeHtml(sub)}</text>` : ''}
          <title>${escapeHtml(title)}</title>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 560 340" class="studio-zone-svg" role="img" aria-label="Peta zona panggung ${escapeHtml(key)}">
      <rect x="135" y="18" width="290" height="44" rx="10" fill="rgba(209,77,145,0.16)" stroke="rgba(209,77,145,0.65)" stroke-width="1.8" />
      <text x="280" y="46" text-anchor="middle" font-size="15" font-weight="800" letter-spacing="3" font-family="'Plus Jakarta Sans', system-ui, sans-serif" fill="currentColor">STAGE</text>
      ${zonePaths}
    </svg>
  `;
}
