'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import { useLang } from '@/components/providers/LangProvider';
import ArtistSelect from './ArtistSelect';
import ArtistPlanetName from './ArtistPlanetName';
import FandomProgress from './FandomProgress';
import FandomInvitation, { FandomInvitationLookup } from './FandomInvitation';
import { normalizeArtistSlug } from '@/lib/artists';
import { captureFromUrl, readAttribution, markRegisteredOnThisDevice, saveMyReferralCode, lookupFandomInvitation, type Attribution, type FandomInvitationDetails } from './attribution';

interface PreregResult {
  hasRef: boolean;
  joinOrder: number;
  reward: number;
  code: string;
}

type FormStatus = 'idle' | 'submitting' | 'error' | 'success';

const inputStyle: React.CSSProperties = {
  width: '100%',
  background: 'rgba(255,255,255,.06)',
  border: '1px solid rgba(255,255,255,.14)',
  borderRadius: 12,
  padding: '14px 16px',
  color: '#F5F3FF',
  fontSize: 15,
  fontFamily: 'inherit',
  outline: 'none',
};

// Bumped whenever the corresponding legal document's content changes;
// stored alongside each consent so we know which version a user agreed to.
const TERMS_VERSION = '1.1';
const PRIVACY_VERSION = '1.1';

export default function PreregFormContent({ headingId, onRequestClose, initialView = 'select' }: { headingId?: string; onRequestClose?: () => void; initialView?: 'select' | 'invite' }) {
  const { tr, lang } = useLang();
  const uid = useId();

  const [step, setStep] = useState<'select' | 'form' | 'invite'>(initialView);
  const [returnStep, setReturnStep] = useState<'select' | 'form'>('select');
  const [receivedInvitation, setReceivedInvitation] = useState<FandomInvitationDetails | null>(null);
  const [artistName, setArtistName] = useState('');
  // The artist grid used to show a confirmation screen with this badge
  // before handing off to the form — now the grid jumps straight to the
  // form, so the lookup (and the badge it enables) happens here instead,
  // arriving a beat after the form itself rather than blocking the jump.
  const [officialArtist, setOfficialArtist] = useState(false);
  const [email, setEmail] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [age14Consent, setAge14Consent] = useState(false);
  const [termsConsent, setTermsConsent] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const allConsent = age14Consent && termsConsent && privacyConsent && marketingConsent;
  function setAllConsent(checked: boolean) {
    setAge14Consent(checked);
    setTermsConsent(checked);
    setPrivacyConsent(checked);
    setMarketingConsent(checked);
  }

  const [formStatus, setFormStatus] = useState<FormStatus>('idle');
  const [errorText, setErrorText] = useState('');
  const [result, setResult] = useState<PreregResult | null>(null);
  const [attribution, setAttribution] = useState<Attribution | null>(null);
  // Looked up only once the success screen is showing, so a fan who just
  // registered sees where their fandom currently stands in the ranking event
  // (null when no ranking event is configured, or their artist isn't on it).
  const [myRank, setMyRank] = useState<number | null>(null);
  const [rankingEventActive, setRankingEventActive] = useState(false);

  // Preserve stored first-touch analytics, but an explicit invitation URL
  // must prefill THIS friend's code and artist, not a stale previous invite.
  useEffect(() => {
    if (initialView === 'invite') return;
    let cancelled = false;
    const stored = readAttribution();
    const { attribution: incoming, hasAnyParam } = captureFromUrl();
    const attr = stored ?? (hasAnyParam ? { ...incoming, capturedAt: new Date().toISOString() } : null);
    if (attr) setAttribution(attr);
    const directRef = new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase();
    const code = directRef || incoming.referralCode || attr?.referralCode;
    const artist = directRef ? incoming.artist : incoming.artist || attr?.artist;
    if (code) setReferralCode(code);
    if (artist) {
      setArtistName(artist);
      setStep('form');
    }
    if (directRef) {
      lookupFandomInvitation(directRef).then((details) => {
        if (cancelled || !details) return;
        setReceivedInvitation(details);
        // Legacy links may have only a code, without an artist parameter.
        if (!artist) {
          setArtistName((current) => current || details.artist);
          setStep((current) => current === 'select' ? 'form' : current);
        }
      }).catch(() => {});
    }
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!artistName) {
      setOfficialArtist(false);
      return;
    }
    let cancelled = false;
    fetch(`/api/prereg/artist-count?artist=${encodeURIComponent(artistName)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setOfficialArtist(data.official === true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [artistName]);


  const isSubmitting = formStatus === 'submitting';
  const isError = formStatus === 'error';
  const showForm = formStatus !== 'success';
  const showSuccess = formStatus === 'success';

  // Check the event before showing the email-to-ranking explanation, so
  // the form never promises ad ranking participation outside an active event.
  useEffect(() => {
    setRankingEventActive(false);
    if (step !== 'form' || !artistName) return;
    let cancelled = false;
    fetch('/api/prereg/ranking')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setRankingEventActive(data.enabled === true && data.eventState === 'active');
        if (!showSuccess || !data.enabled || !Array.isArray(data.ranking)) return;
        const idx = data.ranking.findIndex((r: { artist: string }) => r.artist.toLowerCase() === artistName.toLowerCase());
        if (idx >= 0) setMyRank(idx + 1);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, showSuccess, artistName]);

  function errorMessageFor(code: unknown): string {
    switch (code) {
      case 'invalid_email':
        return tr.errors.invalidEmail;
      case 'email_already_registered':
        return tr.errors.emailAlreadyRegistered;
      case 'invalid_referral':
        return tr.errors.invalidReferral;
      case 'self_referral_not_allowed':
        return tr.errors.selfReferralNotAllowed;
      case 'required_consent':
        return tr.errors.requiredConsent;
      case 'rate_limit':
        return tr.errors.rateLimit;
      default:
        return tr.errors.serverError;
    }
  }

  async function submitPrereg(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!artistName || !email || email.indexOf('@') === -1 || !age14Consent || !termsConsent || !privacyConsent) {
      setFormStatus('error');
      setErrorText(tr.errors.requiredConsent);
      return;
    }
    setFormStatus('submitting');
    setErrorText('');
    const now = new Date().toISOString();
    try {
      const res = await fetch('/api/prereg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artistName,
          email,
          language: lang,
          referralCode,
          age14Consent,
          termsConsent,
          privacyConsent,
          marketingConsent,
          termsVersion: TERMS_VERSION,
          privacyVersion: PRIVACY_VERSION,
          termsAcceptedAt: now,
          privacyAcceptedAt: now,
          marketingConsentAt: marketingConsent ? now : null,
          utmSource: attribution?.utmSource,
          utmMedium: attribution?.utmMedium,
          utmCampaign: attribution?.utmCampaign,
          utmTerm: attribution?.utmTerm,
          utmContent: attribution?.utmContent,
          landingPath: typeof window !== 'undefined' ? window.location.pathname + window.location.search : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFormStatus('error');
        setErrorText(errorMessageFor(data.error));
        return;
      }
      setResult({
        hasRef: !!data.referralApplied,
        joinOrder: data.artistJoinOrder,
        reward: data.rewardAmount,
        code: data.referralCode,
      });
      setFormStatus('success');
      markRegisteredOnThisDevice();
      if (data.referralCode) saveMyReferralCode(data.referralCode);
    } catch {
      setFormStatus('error');
      setErrorText(tr.errors.networkError);
    }
  }

  function openOwnInvitation() {
    setReturnStep(step === 'form' ? 'form' : 'select');
    setStep('invite');
  }

  const resultTitle = result ? (result.hasRef ? tr.prereg.resultTitleRef : tr.prereg.resultTitleNoRef).replace('{artist}', () => artistName) : '';
  const resultBody = result ? (result.hasRef ? tr.prereg.resultBodyRef : tr.prereg.resultBodyNoRef) : '';
  // Policy: every valid pre-registration earns the PRE-REG BADGE (no more
  // ORIGIN 100 scarcity/order-based title) — so the badge row is universal,
  // and the referral code is always shown too (previously it was only shown
  // to non-referred users, with referred users seeing a badge in its place
  // instead of their own shareable code).
  const resultRows = result
    ? [
        { k: tr.prereg.rArtist, v: artistName },
        { k: tr.prereg.rStatus, v: tr.prereg.rStatusVal },
        { k: tr.prereg.rBadgeLabel, v: 'PRE-REG BADGE' },
        { k: tr.prereg.rReward, v: result.reward + ' POP' },
        ...(myRank ? [{ k: tr.rankingSection.myFandomRankLabel, v: `#${myRank}` }] : []),
      ]
    : [];
  const hasReferralCode = !!result?.code;
  const matchedInvite = receivedInvitation && referralCode.trim().toUpperCase() === receivedInvitation.code && normalizeArtistSlug(artistName) === normalizeArtistSlug(receivedInvitation.artist);

  if (step === 'invite') {
    return <FandomInvitationLookup headingId={headingId} onBack={() => setStep(returnStep)} />;
  }

  if (step === 'select') {
    return (
      <div style={{ maxWidth: 1180, margin: '0 auto', width: '100%' }}>
        <ArtistSelect
          headingId={headingId}
          onOpenInvitation={openOwnInvitation}
          onConfirm={(artist) => {
            setArtistName(artist);
            setStep('form');
          }}
        />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1180, margin: '0 auto', width: '100%' }}>
      <div style={{ maxWidth: 640, margin: '0 auto 20px', textAlign: 'center' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            background: 'rgba(255,125,221,.1)',
            border: '1px solid rgba(255,125,221,.3)',
            padding: '7px 14px',
            borderRadius: 999,
            fontSize: 11.5,
            letterSpacing: '.08em',
            color: '#FF7DDD',
            fontWeight: 700,
            marginBottom: 18,
          }}
        >
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#FF7DDD', flex: '0 0 auto' }} />
          {tr.prereg.statusBadge}
        </div>
        <h2 id={headingId} className="headline-font" style={{ fontSize: 'clamp(26px,4vw,38px)', lineHeight: 1.3, fontWeight: 700, margin: '0 0 12px', color: '#F5F3FF', overflowWrap: 'anywhere' }}>
          {showSuccess ? resultTitle : tr.prereg.formTitle.replace('{artist}', () => artistName)}
        </h2>
        {showForm && <p style={{ fontSize: 15, lineHeight: 1.7, color: '#B8AFC4', margin: 0 }}>{tr.prereg.d1}</p>}
        {showForm && receivedInvitation && matchedInvite && (
          <p role="status" style={{ color: '#F5F3FF', fontSize: 13.5, lineHeight: 1.6, background: 'rgba(150,117,245,.14)', border: '1px solid rgba(150,117,245,.46)', borderRadius: 12, padding: 12, margin: '14px auto 0', maxWidth: 560 }}>
            {tr.prereg.invitationReceived.replace('{artist}', () => receivedInvitation.artist)}
          </p>
        )}
      </div>

      <div style={{ maxWidth: 560, margin: '20px auto 0' }}>
        {showForm && (
          <form
            onSubmit={submitPrereg}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              textAlign: 'left',
              background: 'linear-gradient(160deg,rgba(255,125,221,.08),rgba(150,117,245,.03))',
              border: '1px solid rgba(255,125,221,.18)',
              borderRadius: 20,
              padding: 'clamp(16px, 4vw, 32px)',
            }}
          >
            <div>
              <label style={{ display: 'block', fontSize: 12.5, color: '#B8AFC4', marginBottom: 6 }}>{tr.prereg.artistLabel}</label>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  background: 'rgba(255,125,221,.08)',
                  border: '1px solid rgba(255,125,221,.28)',
                  borderRadius: 12,
                  padding: '13px 16px',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', minWidth: 0, gap: 8, fontSize: 15, fontWeight: 700, color: '#F5F3FF' }}>
                  <ArtistPlanetName artist={artistName} />
                  {officialArtist && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        background: 'linear-gradient(135deg,#FF7DDD,#9675F5)',
                        color: '#080914',
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: '.05em',
                        padding: '3px 8px',
                        borderRadius: 999,
                      }}
                    >
                      ✓ OFFICIAL
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setStep('select')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#9675F5',
                    fontSize: 12.5,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    textDecoration: 'underline',
                    flex: '0 0 auto',
                  }}
                >
                  {tr.prereg.selectChange}
                </button>
              </div>
              <FandomProgress artist={artistName} />
            </div>

            <div style={{ borderTop: '1px solid rgba(255,255,255,.1)', paddingTop: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#D8C9FF', marginBottom: 10 }}>{tr.prereg.benefitsLabel}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 }}>
                {[
                  { amount: '50 POP', label: tr.prereg.basicRewardLabel },
                  { amount: '100 POP', label: tr.prereg.inviteRewardLabel },
                ].map(({ amount, label }) => (
                  <div key={amount} style={{ background: 'rgba(255,125,221,.08)', border: '1px solid rgba(255,125,221,.24)', borderRadius: 12, padding: '12px 8px', textAlign: 'center', minWidth: 0 }}>
                    <div style={{ fontSize: 'clamp(20px,4vw,25px)', fontWeight: 800, color: '#FF7DDD', lineHeight: 1.3, whiteSpace: 'nowrap' }}>{amount}</div>
                    <div style={{ color: '#F5F3FF', fontSize: 12, lineHeight: 1.45, marginTop: 5, overflowWrap: 'anywhere' }}>{label}</div>
                  </div>
                ))}
              </div>
              <p style={{ fontSize: 12, lineHeight: 1.5, color: '#D8C9FF', margin: '10px 0 0' }}>✦ {tr.prereg.benefits[1]}</p>
              <p style={{ fontSize: 12, lineHeight: 1.5, color: '#D8C9FF', margin: '5px 0 0' }}>✦ {tr.prereg.invitationBenefit}</p>
              <p style={{ fontSize: 12, lineHeight: 1.5, color: '#B8AFC4', margin: '5px 0 0' }}>{tr.prereg.rewardNote}</p>
            </div>

            <div>
              <label htmlFor={`${uid}-email`} style={{ display: 'block', fontSize: 12.5, color: '#B8AFC4', marginBottom: 6 }}>{tr.prereg.emailLabel}</label>
              <input
                id={`${uid}-email`}
                type="email"
                required
                placeholder={tr.prereg.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={inputStyle}
                aria-describedby={`${uid}-email-hint`}
              />
              <p id={`${uid}-email-hint`} style={{ fontSize: 12.5, lineHeight: 1.6, color: '#D8C9FF', margin: '8px 0 0' }}>
                {rankingEventActive ? tr.prereg.rankingEmailHint : tr.prereg.emailActionHint}
              </p>
            </div>

            <div>
              <label htmlFor={`${uid}-referral`} style={{ display: 'block', fontSize: 12.5, color: '#B8AFC4', marginBottom: 6 }}>{tr.prereg.referralHint}</label>
              <input
                id={`${uid}-referral`}
                type="text"
                placeholder={tr.prereg.referralPlaceholder}
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                style={{ ...inputStyle, border: '1px solid rgba(255,125,221,.35)' }}
              />
            </div>

            {referralCode.trim() && <p style={{ fontSize: 13, lineHeight: 1.5, margin: 0, color: '#FF7DDD' }}>{tr.prereg.rewardRef}</p>}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label
                htmlFor={`${uid}-all`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#F5F3FF',
                  cursor: 'pointer',
                  paddingBottom: 10,
                  marginBottom: 2,
                  borderBottom: '1px solid rgba(255,255,255,.1)',
                }}
              >
                <input
                  id={`${uid}-all`}
                  type="checkbox"
                  checked={allConsent}
                  onChange={(e) => setAllConsent(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: '#FF7DDD', flex: '0 0 auto' }}
                />
                {tr.prereg.agreeAll}
              </label>
              <label htmlFor={`${uid}-age14`} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, color: '#B8AFC4', cursor: 'pointer' }}>
                <input id={`${uid}-age14`} type="checkbox" required checked={age14Consent} onChange={(e) => setAge14Consent(e.target.checked)} style={{ width: 16, height: 16, accentColor: '#FF7DDD', flex: '0 0 auto' }} />
                <span><span style={{ color: '#FF7DDD' }}>{tr.prereg.requiredBadge}</span> {tr.prereg.age14Consent}</span>
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <label htmlFor={`${uid}-terms`} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, color: '#B8AFC4', cursor: 'pointer', flex: 1 }}>
                  <input id={`${uid}-terms`} type="checkbox" required checked={termsConsent} onChange={(e) => setTermsConsent(e.target.checked)} style={{ width: 16, height: 16, accentColor: '#FF7DDD', flex: '0 0 auto' }} />
                  <span><span style={{ color: '#FF7DDD' }}>{tr.prereg.requiredBadge}</span> {tr.prereg.termsConsent}</span>
                </label>
                <a href="/terms" target="_blank" rel="noopener noreferrer" style={{ fontSize: 12.5, color: '#9675F5', textDecoration: 'none', whiteSpace: 'nowrap' }}>
                  {tr.prereg.viewDoc}
                </a>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <label htmlFor={`${uid}-privacy`} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, color: '#B8AFC4', cursor: 'pointer', flex: 1 }}>
                  <input id={`${uid}-privacy`} type="checkbox" required checked={privacyConsent} onChange={(e) => setPrivacyConsent(e.target.checked)} style={{ width: 16, height: 16, accentColor: '#FF7DDD', flex: '0 0 auto' }} />
                  <span><span style={{ color: '#FF7DDD' }}>{tr.prereg.requiredBadge}</span> {tr.prereg.privacyConsentLabel}</span>
                </label>
                <a href="/privacy" target="_blank" rel="noopener noreferrer" style={{ fontSize: 12.5, color: '#9675F5', textDecoration: 'none', whiteSpace: 'nowrap' }}>
                  {tr.prereg.viewDoc}
                </a>
              </div>
              <label htmlFor={`${uid}-marketing`} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, color: '#B8AFC4', cursor: 'pointer' }}>
                <input id={`${uid}-marketing`} type="checkbox" checked={marketingConsent} onChange={(e) => setMarketingConsent(e.target.checked)} style={{ width: 16, height: 16, accentColor: '#FF7DDD', flex: '0 0 auto' }} />
                <span><span style={{ color: '#6B6478' }}>{tr.prereg.optionalBadge}</span> {tr.prereg.marketingConsent}</span>
              </label>
            </div>
            {isError && <div style={{ fontSize: 13, color: '#FF7DDD' }} role="alert">{errorText}</div>}
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                background: 'linear-gradient(135deg,#FF7DDD,#9675F5)',
                color: '#080914',
                fontWeight: 700,
                fontSize: 15.5,
                padding: 15,
                border: 'none',
                borderRadius: 999,
                cursor: 'pointer',
                fontFamily: 'inherit',
                marginTop: 6,
                opacity: isSubmitting ? 0.7 : 1,
              }}
            >
              {isSubmitting ? tr.prereg.submitting : tr.prereg.submit.replace('{artist}', () => artistName)}
            </button>
            <p style={{ fontSize: 12, lineHeight: 1.5, color: '#B8AFC4', textAlign: 'center', margin: 0 }}>{tr.prereg.trustNote}</p>
          </form>
        )}

        {showForm && (
          <div style={{ textAlign: 'center', marginTop: 14 }}>
            <button type="button" onClick={openOwnInvitation} style={{ color: '#D8C9FF', fontWeight: 650, fontSize: 13.5, border: '1px solid rgba(255,125,221,.25)', borderRadius: 999, background: 'rgba(255,125,221,.06)', padding: '11px 16px', margin: '0 0 12px', fontFamily: 'inherit', cursor: 'pointer' }}>
              {tr.prereg.openInvitation}
            </button>
            <p style={{ fontSize: 10.5, lineHeight: 1.6, color: '#524B5E', margin: 0 }}>{tr.footer.company}</p>
          </div>
        )}

        {showSuccess && (
          <div style={{ background: 'rgba(255,125,221,.08)', border: '1px solid rgba(255,125,221,.32)', borderRadius: 20, padding: 32 }}>
            <p style={{ fontSize: 14, lineHeight: 1.6, color: '#B8AFC4', margin: '0 0 24px' }}>{resultBody}</p>
            <div role="status" style={{ background: 'rgba(150,117,245,.16)', border: '1px solid rgba(150,117,245,.5)', borderRadius: 12, padding: '14px 16px', margin: '0 0 20px', textAlign: 'left' }}>
              <p style={{ color: '#F5F3FF', fontSize: 14, fontWeight: 600, lineHeight: 1.65, margin: '0 0 8px' }}>{tr.prereg.verifyEmailHint}</p>
              <p style={{ color: '#D8C9FF', fontSize: 13, overflowWrap: 'anywhere', margin: 0 }}>{email}</p>
            </div>
            {result?.code && <FandomInvitation artist={artistName} code={result.code} />}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '14px 20px',
                borderTop: '1px solid rgba(255,255,255,.1)',
                borderBottom: '1px solid rgba(255,255,255,.1)',
                padding: '20px 0',
                marginBottom: 20,
              }}
            >
              {resultRows.map((rr, i) => (
                <div key={i}>
                  <div style={{ fontSize: 11, color: '#6B6478', marginBottom: 3 }}>{rr.k}</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#F5F3FF' }}>{rr.v}</div>
                </div>
              ))}
            </div>
            {hasReferralCode && myRank && (
              <p style={{ fontSize: 13, fontWeight: 600, color: '#FF7DDD', textAlign: 'center', margin: '0 0 14px' }}>
                {tr.rankingSection.inviteToClimbLine}
              </p>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <a
                href="#passport"
                onClick={onRequestClose}
                style={{
                  flex: 1,
                  minWidth: 180,
                  textAlign: 'center',
                  background: 'rgba(255,255,255,.06)',
                  border: '1px solid rgba(255,255,255,.16)',
                  color: '#F5F3FF',
                  fontWeight: 600,
                  fontSize: 13.5,
                  padding: 13,
                  borderRadius: 999,
                  textDecoration: 'none',
                }}
              >
                {tr.prereg.btnPassport}
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
