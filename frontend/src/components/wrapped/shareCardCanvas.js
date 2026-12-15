const SYSTEM_FONT = '"Inter", "Noto Sans Devanagari", "Noto Sans Telugu", system-ui, -apple-system, sans-serif';

export function drawShareCard(canvas, {
  periodLabel,
  personaTitle,
  totalLabel,
  totalValue,
  topModeLabel,
  topModeValue,
  streakLabel,
  streakValue,
  footnote,
  includeFirstName,
  firstName
}) {
  if (!canvas) return null;
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, '#F0FDF4');
  grad.addColorStop(0.55, '#FFFFFF');
  grad.addColorStop(1, '#DCFCE7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.strokeStyle = '#86EFAC';
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 48, 984, 1254);

  ctx.fillStyle = '#14532D';
  ctx.font = `700 44px ${SYSTEM_FONT}`;
  ctx.fillText('Vayu', 96, 140);

  ctx.fillStyle = '#166534';
  ctx.font = `600 28px ${SYSTEM_FONT}`;
  ctx.fillText(periodLabel || '', 96, 200);

  let yCursor = 300;
  if (includeFirstName && firstName) {
    ctx.fillStyle = '#1F2937';
    ctx.font = `600 34px ${SYSTEM_FONT}`;
    ctx.fillText(firstName, 96, yCursor);
    yCursor += 64;
  }

  ctx.fillStyle = '#14532D';
  ctx.font = `700 58px ${SYSTEM_FONT}`;
  ctx.fillText(personaTitle || '', 96, yCursor, 888);

  const stats = [
    { label: totalLabel, value: totalValue, y: 540 },
    { label: topModeLabel, value: topModeValue, y: 740 },
    { label: streakLabel, value: streakValue, y: 940 }
  ];

  stats.forEach((item) => {
    ctx.fillStyle = '#F7FDF9';
    ctx.fillRect(96, item.y, 888, 152);
    ctx.strokeStyle = '#BBF7D0';
    ctx.lineWidth = 2;
    ctx.strokeRect(96, item.y, 888, 152);

    ctx.fillStyle = '#4B5563';
    ctx.font = `600 26px ${SYSTEM_FONT}`;
    ctx.fillText(item.label || '', 128, item.y + 52);

    ctx.fillStyle = '#14532D';
    ctx.font = `700 44px ${SYSTEM_FONT}`;
    ctx.fillText(item.value || '', 128, item.y + 114, 824);
  });

  ctx.fillStyle = '#374151';
  ctx.font = `500 24px ${SYSTEM_FONT}`;
  ctx.fillText(footnote || 'Estimates based on listed emission factors.', 96, 1230, 888);

  return canvas;
}

export async function exportShareCardPng(canvas, payload, fileName = 'vayu-wrapped.png') {
  drawShareCard(canvas, payload);
  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      const file = typeof File !== 'undefined' ? new File([blob], fileName, { type: 'image/png' }) : null;
      if (file && typeof navigator !== 'undefined' && navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'Vayu Wrapped' });
          resolve(true);
          return;
        } catch {
          // Fallback to download if user dismissed share sheet
        }
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      resolve(true);
    }, 'image/png');
  });
}

function drawVerticalStoryFrame(ctx, payload, progress) {
  const W = 1080;
  const H = 1920;
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#041f18');
  grad.addColorStop(0.55, '#0b3b2c');
  grad.addColorStop(1, '#14532d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Animated glowing orbs
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.arc(220 + Math.sin(progress * Math.PI * 2) * 80, 340, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(860 - Math.cos(progress * Math.PI * 2) * 70, 1520, 310, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  ctx.fillStyle = '#4ade80';
  ctx.font = `700 48px ${SYSTEM_FONT}`;
  ctx.fillText('VAYU WRAPPED', 96, 170);

  ctx.fillStyle = '#bbf7d0';
  ctx.font = `600 32px ${SYSTEM_FONT}`;
  ctx.fillText(payload.periodLabel || '', 96, 230);

  let yTitle = 340;
  if (payload.includeFirstName && payload.firstName) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 38px ${SYSTEM_FONT}`;
    ctx.fillText(payload.firstName, 96, yTitle);
    yTitle += 68;
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 68px ${SYSTEM_FONT}`;
  ctx.fillText(payload.personaTitle || 'Eco Explorer', 96, yTitle, 888);

  const cards = [
    { label: payload.totalLabel, value: payload.totalValue, y: 590, threshold: 0.12 },
    { label: payload.topModeLabel, value: payload.topModeValue, y: 890, threshold: 0.32 },
    { label: payload.streakLabel, value: payload.streakValue, y: 1190, threshold: 0.52 }
  ];

  cards.forEach((card) => {
    const localP = Math.max(0, Math.min(1, (progress - card.threshold) / 0.25));
    const slideOffset = (1 - localP) * 48;
    ctx.save();
    ctx.globalAlpha = localP;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(96, card.y + slideOffset, 888, 220);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(96, card.y + slideOffset, 888, 220);

    ctx.fillStyle = '#bbf7d0';
    ctx.font = `600 30px ${SYSTEM_FONT}`;
    ctx.fillText(card.label || '', 136, card.y + 78 + slideOffset);

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 54px ${SYSTEM_FONT}`;
    ctx.fillText(card.value || '', 136, card.y + 158 + slideOffset, 808);
    ctx.restore();
  });

  // Progress bar footer
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(96, 1660, 888, 10);
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(96, 1660, 888 * progress, 10);

  ctx.fillStyle = '#dcfce7';
  ctx.font = `500 28px ${SYSTEM_FONT}`;
  ctx.fillText(payload.footnote || 'Track daily carbon footprints with Vayu.', 96, 1760, 888);
}

export async function exportShareCardWebm(payload, fileName = 'vayu-wrapped-story.webm') {
  const offscreen = document.createElement('canvas');
  offscreen.width = 1080;
  offscreen.height = 1920;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return false;

  if (typeof MediaRecorder === 'undefined' || typeof offscreen.captureStream !== 'function') {
    drawVerticalStoryFrame(ctx, payload, 1);
    return exportShareCardPng(offscreen, payload, fileName.replace(/\.webm$/i, '.png'));
  }

  const stream = offscreen.captureStream(30);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  return new Promise((resolve) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      resolve(true);
    };

    recorder.start();
    const totalFrames = 90; // 3 seconds @ 30fps
    let frame = 0;
    const timer = setInterval(() => {
      frame += 1;
      const progress = Math.min(1, frame / totalFrames);
      drawVerticalStoryFrame(ctx, payload, progress);
      if (frame >= totalFrames) {
        clearInterval(timer);
        setTimeout(() => recorder.stop(), 120);
      }
    }, 33);
  });
}
