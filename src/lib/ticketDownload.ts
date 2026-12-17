import { generateQrSvg } from './qr';

export interface TicketPassDownloadInput {
  ticketCode: string;
  eventName: string;
  eventVenue: string;
  eventDate: string;
  categoryName: string;
  holderName: string;
  orderCode: string;
  qrPayload: string;
  passIndex?: number;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = (text || '-').trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.length > 0) {
    const last = lines[maxLines - 1];
    if (ctx.measureText(last).width > maxWidth) {
      let trimmed = last;
      while (trimmed.length > 3 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
        trimmed = trimmed.slice(0, -1);
      }
      lines[maxLines - 1] = `${trimmed}...`;
    }
  }
  return lines;
}

function ensureSvgNamespace(svgMarkup: string): string {
  let out = svgMarkup.trim();
  if (!out.includes('xmlns="http://www.w3.org/2000/svg"')) {
    out = out.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  }
  return out;
}

function loadSvgAsImage(svgMarkup: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([ensureSvgNamespace(svgMarkup)], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Render and trigger browser download of a high-res PNG E-Ticket Boarding Pass.
 */
export async function downloadTicketPassPng(input: TicketPassDownloadInput): Promise<void> {
  if (typeof document === 'undefined') return;
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts
    }
  }

  const width = 1200;
  const height = 520;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Outer card background (Void Black)
  ctx.fillStyle = '#0B090B';
  ctx.fillRect(0, 0, width, height);

  // Subtle surface container
  drawRoundedRect(ctx, 18, 18, width - 36, height - 36, 16);
  ctx.fillStyle = '#191218';
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 240, 245, 0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Electric Magenta left spine inside container
  ctx.save();
  drawRoundedRect(ctx, 18, 18, width - 36, height - 36, 16);
  ctx.clip();
  ctx.fillStyle = '#D14D91';
  ctx.fillRect(18, 18, 12, height - 36);
  ctx.restore();

  const stubDividerX = 840;

  // Dashed vertical perforation divider
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(248, 240, 245, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(stubDividerX, 34);
  ctx.lineTo(stubDividerX, height - 34);
  ctx.stroke();
  ctx.restore();

  const leftX = 64;
  const contentMaxW = stubDividerX - leftX - 40;

  // Brand + Pass label
  const passNum = input.passIndex ? `PASS #${input.passIndex}` : 'OFFICIAL PASS';
  ctx.fillStyle = '#D14D91';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText(`AFTERGLOW  \u2022  ${passNum}  \u2022  ${(input.categoryName || 'GENERAL').toUpperCase()}`, leftX, 74);

  // Event Title
  ctx.fillStyle = '#F8F0F5';
  ctx.font = '700 50px "Bebas Neue", Impact, sans-serif';
  const titleLines = wrapTextLines(ctx, (input.eventName || 'AFTERGLOW CONCERT').toUpperCase(), contentMaxW, 2);
  let cursorY = 136;
  for (const line of titleLines) {
    ctx.fillText(line, leftX, cursorY);
    cursorY += 54;
  }

  // Venue & Date
  ctx.fillStyle = '#CFBAC7';
  ctx.font = '500 18px "Plus Jakarta Sans", Inter, sans-serif';
  const venueLines = wrapTextLines(ctx, input.eventVenue || '-', contentMaxW, 1);
  ctx.fillText(venueLines[0] || '-', leftX, Math.max(cursorY + 8, 232));

  ctx.fillStyle = '#F279B8';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(input.eventDate || '-', leftX, Math.max(cursorY + 40, 266));

  // Bottom divider on main pane
  ctx.strokeStyle = 'rgba(248, 240, 245, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(leftX, 338);
  ctx.lineTo(stubDividerX - 40, 338);
  ctx.stroke();

  // Holder + Order + Ticket Code columns
  ctx.fillStyle = '#A58D9C';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText('PEMEGANG SAH', leftX, 374);
  ctx.fillText('NO. ORDER', leftX + 340, 374);

  ctx.fillStyle = '#F8F0F5';
  ctx.font = '700 20px "Plus Jakarta Sans", Inter, sans-serif';
  const holderLines = wrapTextLines(ctx, input.holderName || '-', 310, 1);
  ctx.fillText(holderLines[0] || '-', leftX, 406);

  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText(input.orderCode || '-', leftX + 340, 406);

  ctx.fillStyle = '#A58D9C';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText('KODE E-TIKET', leftX, 446);

  ctx.fillStyle = '#F8F0F5';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(input.ticketCode, leftX, 474);

  // Right QR Stub
  const stubCenterX = stubDividerX + (width - 18 - stubDividerX) / 2;
  const qrBoxSize = 232;
  const qrBoxX = stubCenterX - qrBoxSize / 2;
  const qrBoxY = 104;

  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  const qrSvg = generateQrSvg(input.qrPayload || input.ticketCode, 6, 2);
  const qrImg = await loadSvgAsImage(qrSvg);
  ctx.drawImage(qrImg, qrBoxX + 16, qrBoxY + 16, qrBoxSize - 32, qrBoxSize - 32);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#CFBAC7';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText('ARSIP E-TIKET RESMI', stubCenterX, qrBoxY + qrBoxSize + 36);

  ctx.fillStyle = '#A58D9C';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText('Buka /tickets untuk QR live gate', stubCenterX, qrBoxY + qrBoxSize + 60);

  // Export PNG and trigger download
  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png');
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeCode = (input.ticketCode || 'TICKET').replace(/[^A-Za-z0-9_-]/g, '');
  link.href = url;
  link.download = `AFTERGLOW-ETICKET-${safeCode}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
