'use client';

import { useEffect, useId, useState, type FormEvent, type CSSProperties } from 'react';
import { useLang } from '@/components/providers/LangProvider';
import { buildReferralShareUrl, getMyReferralCode, lookupFandomInvitation, type FandomInvitationDetails } from './attribution';

const buttonStyle: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,125,221,.35)',
  borderRadius: 999, color: '#F5F3FF', padding: '12px 16px', fontSize: 13.5,
  fontWeight: 650, fontFamily: 'inherit', cursor: 'pointer', textAlign: 'center',
  minWidth: 0, overflowWrap: 'anywhere', lineHeight: 1.4,
};
const primaryStyle: CSSProperties = {
  ...buttonStyle, background: 'linear-gradient(135deg,#FF7DDD,#9675F5)', border: 'none', color: '#080914', fontWeight: 800,
};
const palette = ['#FF7DDD', '#B69BFF', '#8FBAFF', '#8DE9E0', '#FFB5A7'];

function accentFor(artist: string) {
  let hash = 0;
  for (const character of artist.toLowerCase()) hash = ((hash * 31) + (character.codePointAt(0) ?? 0)) >>> 0;
  return palette[hash % palette.length];
}

function drawFitted(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, size: number, weight = 700) {
  const family = 'system-ui, "Noto Sans", "Noto Sans CJK KR", sans-serif';
  ctx.font = `${weight} ${size}px ${family}`;
  const width = ctx.measureText(text).width;
  const fitSize = Math.max(28, Math.floor(size * Math.min(1, maxWidth / Math.max(1, width))));
  ctx.font = `${weight} ${fitSize}px ${family}`;
  if (ctx.measureText(text).width > maxWidth) {
    const chars = Array.from(text);
    while (chars.length > 0 && ctx.measureText(chars.join('') + '…').width > maxWidth) chars.pop();
    text = chars.join('') + '…';
  }
  ctx.fillText(text, x, y);
}

function wrapCentered(ctx: CanvasRenderingContext2D, text: string, y: number, maxWidth: number, lineHeight: number, maxLines: number) {
  // Break by Unicode code point where needed, including CJK and Thai; if
  // the name is unusually long, the full artist is still visible on the page.
  const lines: string[] = [];
  let line = '';
  for (const character of Array.from(text)) {
    if (line && ctx.measureText(line + character).width > maxWidth) {
      lines.push(line.trim());
      line = '';
    }
    line += character;
  }
  if (line.trim()) lines.push(line.trim());
  const visible = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    let last = visible[maxLines - 1];
    while (last && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
    visible[maxLines - 1] = last + '…';
  }
  visible.forEach((row, index) => ctx.fillText(row, 540, y + index * lineHeight));
}

async function saveTicket(artist: string, code: string, line: string, title: string, codeLabel: string, accent: string) {
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, '#15152D');
  bg.addColorStop(1, '#321E41');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);
  const glow = ctx.createRadialGradient(540, 420, 10, 540, 420, 560);
  glow.addColorStop(0, accent + '66');
  glow.addColorStop(1, accent + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, 1040);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.globalAlpha = .65;
  ctx.strokeRect(42, 42, 996, 1266);
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(540, 402);
  ctx.rotate(-.35);
  ctx.strokeStyle = accent + '88';
  ctx.lineWidth = 3;
  for (const [rx, ry] of [[245, 75], [285, 94]] as const) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = accent;
  for (const [x,y,r] of [[146, 276, 4], [865, 220, 6], [920, 580, 4], [200, 550, 5], [740, 144, 3], [347, 190, 3]] as const) {
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F5F3FF';
  drawFitted(ctx, 'FANUZU', 540, 160, 860, 44, 800);
  ctx.fillStyle = accent;
  drawFitted(ctx, title, 540, 224, 870, 36, 700);
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = accent; ctx.shadowBlur = 32;
  drawFitted(ctx, artist, 540, 405, 880, 108, 800);
  ctx.shadowBlur = 0;
  ctx.fillStyle = accent;
  drawFitted(ctx, 'P L A N E T', 540, 483, 860, 35, 700);
  ctx.fillStyle = '#F5F3FF';
  ctx.font = '600 40px system-ui, sans-serif';
  wrapCentered(ctx, line, 590, 870, 62, 3);
  ctx.strokeStyle = 'rgba(255,255,255,.30)';
  ctx.setLineDash([15,12]);
  ctx.beginPath(); ctx.moveTo(85, 835); ctx.lineTo(995, 835); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#0F1023';
  ctx.beginPath(); ctx.arc(42, 835, 28, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(1038, 835, 28, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#D8C9FF';
  drawFitted(ctx, codeLabel, 540, 936, 850, 35, 600);
  ctx.fillStyle = '#FFFFFF';
  drawFitted(ctx, code, 540, 1040, 850, 82, 800);
  ctx.fillStyle = accent;
  drawFitted(ctx, 'fanuzu.co.kr', 540, 1190, 860, 36, 700);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Unable to export invitation');
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `FANUZU_Invitation_${artist.replace(/[^\p{L}\p{N}-]+/gu, '_').slice(0, 40)}.png`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export default function FandomInvitation({ artist, code }: FandomInvitationDetails) {
  const { tr, lang } = useLang();
  const [feedback, setFeedback] = useState('');
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [manualLink, setManualLink] = useState('');
  const copy = tr.prereg;
  const accent = accentFor(artist);
  const line = copy.invitationLine.replace('{artist}', () => artist);
  const getUrl = () => buildReferralShareUrl(code, artist, lang).toString();
  const getShareText = (url: string) => copy.shareMessage.replace('{artist}', () => artist)
    .replace('{code}', () => code).replace('{url}', () => url).trim();
  function reportFailure() {
    setFailed(true);
    setFeedback(copy.invitationShareError);
    setManualLink(getUrl());
  }
  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setFailed(false);
      setFeedback(copy.copiedLabel);
      setManualLink('');
    } catch {
      reportFailure();
    }
  }
  async function shareInvitation() {
    const url = getUrl();
    if (typeof navigator.share === 'function') {
      try {
        const message = getShareText('').replace(/\s*→\s*$/, '').trim();
        await navigator.share({ title: `${artist} PLANET · FANUZU`, text: message, url });
        setFailed(false); setFeedback(''); setManualLink('');
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
        await copyText(getShareText(url));
      }
    } else {
      await copyText(getShareText(url));
    }
  }
  function shareX() {
    const url = getUrl();
    const intent = new URL('https://twitter.com/intent/tweet');
    intent.searchParams.set('text', getShareText('').replace(/\s*→\s*$/, '').trim());
    intent.searchParams.set('url', url);
    window.open(intent.toString(), '_blank', 'noopener,noreferrer');
  }
  async function downloadInvitation() {
    setSaving(true);
    try {
      await saveTicket(artist, code, line, copy.invitationTitle, copy.rReferralCode, accent);
      setFailed(false);
      setFeedback(copy.invitationSaved);
      setManualLink('');
    } catch {
      reportFailure();
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={{ margin: '20px 0', textAlign: 'center' }}>
      <div style={{ position: 'relative', overflow: 'hidden', border: '1px solid ' + accent + '66', borderRadius: 20, background: `radial-gradient(ellipse at 50% 37%, ${accent}32 0%, transparent 54%), linear-gradient(160deg,#19172F,#2D1D3C)`, padding: '24px 18px 18px', boxShadow: '0 12px 30px #0003' }}>
        <div style={{ fontWeight: 800, letterSpacing: '.14em', fontSize: 12, color: accent }}>FANUZU INVITATION</div>
        <h3 style={{ color: '#E7DDF6', fontWeight: 600, fontSize: 14, margin: '8px 0 22px', lineHeight: 1.4 }}>{copy.invitationTitle}</h3>
        <div aria-hidden="true" style={{ position: 'absolute', top: 88, left: '50%', transform: 'translateX(-50%) rotate(-18deg)', width: '75%', height: 76, border: '1px solid ' + accent + '45', borderRadius: '50%', pointerEvents: 'none' }} />
        <div style={{ position: 'relative', fontWeight: 800, fontSize: 'clamp(25px,6vw,39px)', color: '#F5F3FF', lineHeight: 1.2, overflowWrap: 'anywhere', textShadow: `0 0 28px ${accent}66` }}>{artist}</div>
        <div style={{ position: 'relative', fontSize: 12, fontWeight: 700, color: accent, letterSpacing: '.28em', marginTop: 8 }}>PLANET</div>
        <p style={{ position: 'relative', color: '#F5F3FF', fontSize: 16, fontWeight: 650, lineHeight: 1.5, margin: '24px 0 20px', overflowWrap: 'anywhere' }}>{line}</p>
        <div style={{ borderTop: '1px dashed rgba(255,255,255,.26)', paddingTop: 18 }}>
          <div style={{ fontSize: 12, color: '#D8C9FF', marginBottom: 6 }}>{copy.rReferralCode}</div>
          <div style={{ fontSize: 'clamp(20px,5vw,30px)', fontWeight: 800, letterSpacing: '.08em', color: '#FFFFFF', overflowWrap: 'anywhere' }}>{code}</div>
          <div style={{ fontSize: 12, letterSpacing: '.04em', color: accent, marginTop: 12 }}>fanuzu.co.kr</div>
        </div>
      </div>
      <p style={{ fontSize: 13.5, lineHeight: 1.6, color: '#F5F3FF', fontWeight: 600, margin: '14px 0 6px' }}>{copy.invitationDesc}</p>
      <p style={{ fontSize: 12.5, lineHeight: 1.55, color: '#B8AFC4', margin: '0 0 14px' }}>{copy.invitationReward} {copy.rewardNote}</p>
      <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
        <button style={{ ...primaryStyle, gridColumn: '1 / -1' }} type="button" onClick={shareInvitation}>{copy.invitationShare}</button>
        <button style={buttonStyle} type="button" onClick={() => copyText(getUrl())}>{copy.btnCopyLink}</button>
        <button style={buttonStyle} type="button" onClick={() => copyText(code)}>{copy.btnCopyCode}</button>
        <button style={buttonStyle} type="button" onClick={downloadInvitation} disabled={saving}>{copy.invitationSave}</button>
        <button style={buttonStyle} type="button" onClick={shareX}>{copy.btnShareX}</button>
      </div>
      {feedback && <p role="status" style={{ fontSize: 12.5, margin: '10px 0 0', lineHeight: 1.5, color: failed ? '#FF9FCE' : '#D8C9FF' }}>{feedback}</p>}
      {manualLink && <input aria-label={copy.btnCopyLink} readOnly value={manualLink} onFocus={(event) => event.currentTarget.select()} style={{ width: '100%', padding: 10, marginTop: 8, fontSize: 12, borderRadius: 8, border: '1px solid #9675F5', background: '#171827', color: '#F5F3FF' }} />}
    </section>
  );
}

export function FandomInvitationLookup({ headingId, onBack }: { headingId?: string; onBack: () => void }) {
  const { tr } = useLang();
  const uid = useId();
  const [code, setCode] = useState('');
  const [card, setCard] = useState<FandomInvitationDetails | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const saved = getMyReferralCode();
    if (!saved) return;
    let cancelled = false;
    setCode(saved);
    setBusy(true);
    lookupFandomInvitation(saved).then((details) => {
      if (!cancelled && details) setCard(details);
    }).catch(() => {}).finally(() => { if (!cancelled) setBusy(false); });
    return () => { cancelled = true; };
  }, []);
  async function handleLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setCard(null);
    try {
      const details = await lookupFandomInvitation(code);
      if (details) setCard(details);
      else setError(tr.prereg.invitationNotFound);
    } catch {
      setError(tr.errors.networkError);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div style={{ maxWidth: 560, width: '100%', margin: '0 auto', textAlign: 'center' }}>
      <h2 id={headingId} className="headline-font" style={{ color: '#F5F3FF', fontSize: 'clamp(26px,4vw,36px)', lineHeight: 1.3, margin: '0 0 10px' }}>{tr.prereg.invitationTitle}</h2>
      {card && <FandomInvitation key={card.code} {...card} />}
      <p style={{ color: '#B8AFC4', fontSize: 14, lineHeight: 1.6, margin: '0 0 16px' }}>{tr.prereg.invitationRecovery}</p>
      <form onSubmit={handleLookup} style={{ display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left', padding: 16, border: '1px solid rgba(255,125,221,.24)', borderRadius: 16, background: 'rgba(255,125,221,.05)' }}>
        <label htmlFor={`${uid}-invitation-code`} style={{ fontSize: 13, color: '#D8C9FF' }}>{tr.prereg.rReferralCode}</label>
        <input id={`${uid}-invitation-code`} value={code} onChange={(event) => { setCode(event.target.value.toUpperCase()); setCard(null); setError(''); }} placeholder={tr.prereg.referralPlaceholder} maxLength={12} autoCapitalize="characters" autoComplete="off" disabled={busy} required style={{ width: '100%', background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,125,221,.35)', borderRadius: 12, color: '#F5F3FF', padding: '14px 16px', fontSize: 16, fontFamily: 'inherit' }} />
        <button type="submit" disabled={busy || !code.trim()} style={{ ...primaryStyle, opacity: busy || !code.trim() ? .6 : 1 }}>{busy ? tr.rankingSection.verifyingLabel : tr.prereg.invitationOpenCard}</button>
        {error && <p role="alert" style={{ fontSize: 13, lineHeight: 1.5, color: '#FF9FCE', margin: 0 }}>{error}</p>}
      </form>
      <button type="button" onClick={onBack} style={{ ...buttonStyle, width: '100%', marginTop: 14 }}>{tr.prereg.invitationBack}</button>
    </div>
  );
}
