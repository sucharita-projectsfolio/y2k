export function createDemoSceneCanvas(width = 960, height = 720): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const wallGrad = ctx.createLinearGradient(0, 0, width, height);
  wallGrad.addColorStop(0, '#1c2436');
  wallGrad.addColorStop(0.5, '#161b28');
  wallGrad.addColorStop(1, '#0e1118');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(255,255,255,0.018)';
  for (let x = 0; x < width; x += 48) ctx.fillRect(x, 0, 1, height);

  const winX = width * 0.08, winY = height * 0.08, winW = width * 0.28, winH = height * 0.54;
  const skyGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
  skyGrad.addColorStop(0, '#d8f4ff'); skyGrad.addColorStop(0.45, '#a8e1fa');
  skyGrad.addColorStop(0.82, '#5c9ec4'); skyGrad.addColorStop(1, '#315472');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(winX, winY, winW, winH);
  ctx.strokeStyle = '#18202c'; ctx.lineWidth = 10;
  ctx.strokeRect(winX, winY, winW, winH);
  ctx.beginPath();
  ctx.moveTo(winX + winW / 2, winY); ctx.lineTo(winX + winW / 2, winY + winH);
  ctx.moveTo(winX, winY + winH * 0.55); ctx.lineTo(winX + winW, winY + winH * 0.55);
  ctx.stroke();

  const spill = ctx.createRadialGradient(winX + winW * 0.6, winY + winH * 0.4, 20, winX + winW * 0.7, winY + winH * 0.6, width * 0.55);
  spill.addColorStop(0, 'rgba(182, 232, 255, 0.34)'); spill.addColorStop(0.5, 'rgba(138, 194, 240, 0.12)'); spill.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spill; ctx.fillRect(0, 0, width, height);

  const lampX = width * 0.82, lampY = height * 0.36;
  const lampGlow = ctx.createRadialGradient(lampX, lampY, 10, lampX, lampY, width * 0.36);
  lampGlow.addColorStop(0, 'rgba(255, 224, 168, 0.92)'); lampGlow.addColorStop(0.28, 'rgba(244, 152, 82, 0.36)');
  lampGlow.addColorStop(0.7, 'rgba(164, 72, 118, 0.14)'); lampGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lampGlow; ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#3a3430'; ctx.fillRect(lampX - 4, lampY + 34, 8, height * 0.25);
  ctx.fillStyle = '#262324'; ctx.fillRect(lampX - 38, lampY + 34 + height * 0.25, 76, 12);
  ctx.beginPath(); ctx.moveTo(lampX - 42, lampY - 26); ctx.lineTo(lampX + 42, lampY - 26); ctx.lineTo(lampX + 62, lampY + 38); ctx.lineTo(lampX - 62, lampY + 38); ctx.closePath();
  const shadeGrad = ctx.createLinearGradient(lampX, lampY - 26, lampX, lampY + 38);
  shadeGrad.addColorStop(0, '#fff4da'); shadeGrad.addColorStop(1, '#f4ba72');
  ctx.fillStyle = shadeGrad; ctx.fill();

  const tableY = height * 0.67;
  const tableGrad = ctx.createLinearGradient(0, tableY, 0, height);
  tableGrad.addColorStop(0, '#2a2f3a'); tableGrad.addColorStop(1, '#101218');
  ctx.fillStyle = tableGrad; ctx.fillRect(0, tableY, width, height - tableY);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, tableY); ctx.lineTo(width, tableY); ctx.stroke();

  const spX = width * 0.44, spY = height * 0.56, spR = height * 0.145;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(spX + 18, tableY + 12, spR * 0.95, 16, 0, 0, Math.PI * 2); ctx.fill();
  const chrome = ctx.createRadialGradient(spX - spR * 0.34, spY - spR * 0.32, spR * 0.08, spX, spY, spR);
  chrome.addColorStop(0, '#ffffff'); chrome.addColorStop(0.24, '#c7e8fb'); chrome.addColorStop(0.55, '#5b677d');
  chrome.addColorStop(0.84, '#1b202b'); chrome.addColorStop(0.95, '#d99864'); chrome.addColorStop(1, '#323846');
  ctx.fillStyle = chrome; ctx.beginPath(); ctx.arc(spX, spY, spR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath(); ctx.ellipse(spX - spR * 0.36, spY - spR * 0.34, spR * 0.16, spR * 0.1, -0.5, 0, Math.PI * 2); ctx.fill();

  const cdX = width * 0.58, cdY = height * 0.45, cdR = height * 0.125;
  ctx.save(); ctx.translate(cdX + cdR * 0.55, cdY + cdR * 0.55);
  const disc = ctx.createConicGradient(0.4, 0, 0);
  disc.addColorStop(0, '#e7f4ff'); disc.addColorStop(0.16, '#8ee8ff'); disc.addColorStop(0.32, '#c89eff');
  disc.addColorStop(0.5, '#f29bc6'); disc.addColorStop(0.68, '#f5dd98'); disc.addColorStop(0.84, '#8ff2cf'); disc.addColorStop(1, '#e7f4ff');
  ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(0, 0, cdR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d4dce6'; ctx.beginPath(); ctx.arc(0, 0, cdR * 0.28, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#181d27'; ctx.beginPath(); ctx.arc(0, 0, cdR * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  const cardX = width * 0.11, cardY = height * 0.72, cardW = width * 0.78, cardH = height * 0.21;
  ctx.fillStyle = '#13161d'; ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.5; ctx.strokeRect(cardX, cardY, cardW, cardH);
  const patches = ['#f6dcc8', '#e5b89b', '#c68d68', '#8d5b3e', '#513426', '#f4f6f9', '#aeb6c4', '#586173', '#161a22', '#70d6ff', '#b892ff', '#ff70a6', '#ff9770', '#ffd670', '#80ed99'];
  const pw = (cardW - 40) / patches.length;
  patches.forEach((col, idx) => { ctx.fillStyle = col; ctx.fillRect(cardX + 20 + idx * pw, cardY + 20, pw - 6, cardH * 0.48); });
  ctx.fillStyle = '#e6ecf5'; ctx.font = '600 22px "IBM Plex Mono", monospace'; ctx.textBaseline = 'middle';
  ctx.fillText('AFTERFLASH // CCD TEST FRAME 2004', cardX + 22, cardY + cardH * 0.81);
  ctx.fillStyle = '#8b95a8'; ctx.font = '500 14px "IBM Plex Mono", monospace'; ctx.textAlign = 'right';
  ctx.fillText('640x480 · 320x240 · F2.8 · ISO 400', cardX + cardW - 22, cardY + cardH * 0.81);

  return canvas;
}
