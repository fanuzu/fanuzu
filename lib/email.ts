import { T, type Lang } from './i18n';

interface PreregEmailParams {
  to: string;
  lang: Lang;
  artistName: string;
  rewardAmount: number;
  referralCode: string;
  hasRef: boolean;
  verifyUrl: string;
}

interface EmailCopy {
  subject: string;
  eyebrow: string;
  title: string;
  intro: (artistName: string) => string;
  rewardLabel: string;
  rewardNote: string;
  referralLabel: string;
  referralNote: string;
  closingLine: string;
  verifyLabel: string;
  verifyNote: string;
  // Referral notification (sendReferralNotificationEmail below) — sent to
  // the REFERRER, not the person who just signed up, so {artist} here is
  // the referrer's own registered artist (for "{artist} PLANET" branding
  // continuity), never the new fan's.
  referralNotifySubject: string;
  referralNotifyTitle: string;
  referralNotifyBody: (artistName: string) => string;
  referralNotifyRewardNote: string;
}

// Rewritten for warmth (doc: the previous copy read "too stiff/corporate for
// a teenage K-pop fan audience" — eyebrow now reuses each locale's own
// confirmed brand slogan from rankingSection.subtitle instead of a dry
// company-description line; title/intro/closing are exclamatory and
// address the fan directly; "{artist} PLANET" (the same fixed, untranslated
// brand suffix ArtistPlanetName.tsx uses elsewhere) replaces the abstract,
// unfamiliar-in-translation "fandom planet" phrase; the reward is framed as
// a "perk" with its own bold number rather than a bureaucratic "reserved
// contribution... disbursed upon completing registration" sentence; and
// verifyNote states the ranking benefit directly instead of hedging with
// "some events only count...".
const EMAIL_COPY: Record<Lang, EmailCopy> = {
  ko: {
    subject: '[FANUZU] 이메일 인증하고 혜택 받기',
    eyebrow: '나의 최애를 이 우주에서 가장 빛나게',
    title: '앞으로 1단계면 완료예요! 🚀',
    intro: (a) => `${a} PLANET 사전등록 고마워요!`,
    rewardLabel: '사전등록 혜택',
    rewardNote: '정식 출시 후 회원가입을 완료하면 받을 수 있어요.',
    referralLabel: '나의 초대 코드',
    referralNote: '친구를 초대하면 나도 친구도 100 POP을 받아요!',
    closingLine: '최애와 함께, 새로운 우주로 🌟 FANUZU 정식 출시를 기대해 주세요!',
    verifyLabel:'이메일 인증하기',
    verifyNote:'이메일 인증을 완료하면 팬덤 랭킹에 반영돼요.',
    referralNotifySubject: '[FANUZU] 친구가 초대 코드로 가입했어요! 🎉',
    referralNotifyTitle: '친구가 합류했어요! 🎉',
    referralNotifyBody: (a) => `회원님의 초대 코드로 ${a} PLANET에 새로운 시민이 생겼어요!`,
    referralNotifyRewardNote: '추천 보상 100 POP이 적립됐어요. 정식 출시 후 가입 완료 시 지급돼요.',
  },
  en: {
    subject: '[FANUZU] Verify your email and claim your perk',
    eyebrow: 'Make your bias shine the brightest in this universe.',
    title: 'One more step to go! 🚀',
    intro: (a) => `Thanks for pre-registering for ${a} PLANET!`,
    rewardLabel: 'Pre-registration perk',
    rewardNote: "You'll receive it once you complete sign-up at official launch.",
    referralLabel: 'Your invite code',
    referralNote: 'Invite a friend — you both get 100 POP!',
    closingLine: "To a new universe, together with your bias 🌟 Can't wait for FANUZU's official launch!",
    verifyLabel:'Verify email',
    verifyNote:"Once verified, it'll count toward the fandom ranking.",
    referralNotifySubject: '[FANUZU] A friend just joined with your invite code! 🎉',
    referralNotifyTitle: 'Your friend just joined! 🎉',
    referralNotifyBody: (a) => `Someone just joined ${a} PLANET using your invite code!`,
    referralNotifyRewardNote: "100 POP has been credited for your referral — you'll receive it once sign-up is complete at official launch.",
  },
  ja: {
    subject: '[FANUZU] メール認証して特典をゲット',
    eyebrow: '推しを、宇宙で一番輝かせよう。',
    title: 'あと1ステップで完了！🚀',
    intro: (a) => `${a} PLANETへの事前登録ありがとう！`,
    rewardLabel: '事前登録特典',
    rewardNote: '正式リリース後、会員登録を完了すると受け取れます。',
    referralLabel: 'あなたの招待コード',
    referralNote: '友達を招待すると、あなたも友達も100 POPゲット！',
    closingLine: '推しと一緒に、新しい宇宙へ。🌟 FANUZUの正式リリースをお楽しみに！',
    verifyLabel:'メール認証する',
    verifyNote:'メール認証が完了すると、ファンダムランキングに反映されます。',
    referralNotifySubject: '[FANUZU] 友達が招待コードで登録しました！🎉',
    referralNotifyTitle: '友達が参加しました！🎉',
    referralNotifyBody: (a) => `あなたの招待コードで${a} PLANETに新しい仲間が増えました！`,
    referralNotifyRewardNote: '紹介報酬100 POPが加算されました。正式リリース後、会員登録を完了すると受け取れます。',
  },
  es: {
    subject: '[FANUZU] Verifica tu correo y reclama tu beneficio',
    eyebrow: 'Haz que tu artista brille más que nadie en este universo.',
    title: '¡Un paso más y listo! 🚀',
    intro: (a) => `¡Gracias por preinscribirte en ${a} PLANET!`,
    rewardLabel: 'Beneficio por preinscripción',
    rewardNote: 'Lo recibirás al completar tu registro en el lanzamiento oficial.',
    referralLabel: 'Tu código de invitación',
    referralNote: '¡Invita a un amigo y ambos reciben 100 POP!',
    closingLine: 'Hacia un nuevo universo, junto a tu artista 🌟 ¡Prepárate para el lanzamiento oficial de FANUZU!',
    verifyLabel:'Verificar correo',
    verifyNote:'Al verificar tu correo, contará para el ranking del fandom.',
    referralNotifySubject: '[FANUZU] ¡Un amigo se unió con tu código de invitación! 🎉',
    referralNotifyTitle: '¡Tu amigo se unió! 🎉',
    referralNotifyBody: (a) => `¡Alguien se unió a ${a} PLANET usando tu código de invitación!`,
    referralNotifyRewardNote: 'Se acreditaron 100 POP por tu referido. Lo recibirás al completar tu registro en el lanzamiento oficial.',
  },
  zhHans: {
    subject: '[FANUZU] 验证邮箱，领取权益',
    eyebrow: '让你的爱豆成为这个宇宙中最闪耀的星！',
    title: '只差最后一步啦！🚀',
    intro: (a) => `感谢你预注册${a} PLANET！`,
    rewardLabel: '预注册福利',
    rewardNote: '正式上线后完成注册即可领取。',
    referralLabel: '我的邀请码',
    referralNote: '邀请好友，你和好友都能获得100 POP！',
    closingLine: '和爱豆一起，奔赴新的宇宙 🌟 敬请期待FANUZU正式上线！',
    verifyLabel:'验证邮箱',
    verifyNote:'完成邮箱验证后，将计入粉丝团排名。',
    referralNotifySubject: '[FANUZU] 好友通过你的邀请码加入了！🎉',
    referralNotifyTitle: '好友加入啦！🎉',
    referralNotifyBody: (a) => `有人通过你的邀请码加入了${a} PLANET！`,
    referralNotifyRewardNote: '推荐奖励100 POP已入账，正式上线后完成注册即可领取。',
  },
  zhHant: {
    subject: '[FANUZU] 驗證電子郵件，領取福利',
    eyebrow: '讓你的偶像成為宇宙中最閃耀的星！',
    title: '只差最後一步囉！🚀',
    intro: (a) => `感謝你預先註冊${a} PLANET！`,
    rewardLabel: '預先註冊福利',
    rewardNote: '正式上線後完成註冊即可領取。',
    referralLabel: '我的邀請碼',
    referralNote: '邀請朋友，你和朋友都能獲得100 POP！',
    closingLine: '和偶像一起，奔向新的宇宙 🌟 敬請期待FANUZU正式上線！',
    verifyLabel:'驗證電子郵件',
    verifyNote:'完成電子郵件驗證後，將計入粉絲團排名。',
    referralNotifySubject: '[FANUZU] 朋友透過你的邀請碼加入了！🎉',
    referralNotifyTitle: '朋友加入囉！🎉',
    referralNotifyBody: (a) => `有人透過你的邀請碼加入了${a} PLANET！`,
    referralNotifyRewardNote: '推薦獎勵100 POP已入帳，正式上線後完成註冊即可領取。',
  },
  id: {
    subject: '[FANUZU] Verifikasi email dan klaim keuntunganmu',
    eyebrow: 'Buat biasmu bersinar paling terang di alam semesta ini.',
    title: 'Tinggal 1 langkah lagi! 🚀',
    intro: (a) => `Makasih udah pre-registrasi ${a} PLANET!`,
    rewardLabel: 'Keuntungan pre-registrasi',
    rewardNote: 'Akan kamu dapatkan setelah menyelesaikan pendaftaran saat peluncuran resmi.',
    referralLabel: 'Kode undanganmu',
    referralNote: 'Undang temanmu — kalian berdua dapat 100 POP!',
    closingLine: 'Menuju alam semesta baru, bersama biasmu 🌟 Nantikan peluncuran resmi FANUZU!',
    verifyLabel:'Verifikasi email',
    verifyNote:'Setelah email terverifikasi, ini akan dihitung untuk ranking fandom.',
    referralNotifySubject: '[FANUZU] Temanmu baru saja bergabung pakai kode undanganmu! 🎉',
    referralNotifyTitle: 'Temanmu baru saja bergabung! 🎉',
    referralNotifyBody: (a) => `Seseorang baru saja bergabung ke ${a} PLANET pakai kode undanganmu!`,
    referralNotifyRewardNote: '100 POP referral sudah dikreditkan. Akan kamu dapatkan setelah menyelesaikan pendaftaran saat peluncuran resmi.',
  },
  fil: {
    subject: '[FANUZU] I-verify ang email mo at i-claim ang perk mo',
    eyebrow: 'Gawing pinakamaliwanag ang bias mo sa buong sansinukob na ito.',
    title: 'Isang hakbang na lang! 🚀',
    intro: (a) => `Salamat sa pag-pre-register sa ${a} PLANET!`,
    rewardLabel: 'Pre-registration perk',
    rewardNote: 'Makukuha mo ito pagkatapos mong kumpletuhin ang sign-up sa opisyal na launch.',
    referralLabel: 'Invite code mo',
    referralNote: 'Mag-imbita ng kaibigan — pareho kayong makakakuha ng 100 POP!',
    closingLine: 'Patungo sa bagong sansinukob, kasama ang bias mo 🌟 Abangan ang opisyal na launch ng FANUZU!',
    verifyLabel:'I-verify ang email',
    verifyNote:'Kapag na-verify na ang email mo, mabibilang ito sa fandom ranking.',
    referralNotifySubject: '[FANUZU] May kaibigan kang sumali gamit ang invite code mo! 🎉',
    referralNotifyTitle: 'May kaibigan kang sumali! 🎉',
    referralNotifyBody: (a) => `May sumali sa ${a} PLANET gamit ang invite code mo!`,
    referralNotifyRewardNote: 'Na-credit na ang 100 POP na referral reward mo. Makukuha mo ito pagkatapos mong kumpletuhin ang sign-up sa opisyal na launch.',
  },
  th: {
    subject: '[FANUZU] ยืนยันอีเมลรับสิทธิพิเศษ',
    eyebrow: 'ทำให้ไบอัสของคุณเปล่งประกายที่สุดในจักรวาลนี้',
    title: 'อีกแค่ขั้นตอนเดียวก็เสร็จแล้ว! 🚀',
    intro: (a) => `ขอบคุณที่ลงทะเบียนล่วงหน้ากับ ${a} PLANET!`,
    rewardLabel: 'สิทธิพิเศษจากการลงทะเบียนล่วงหน้า',
    rewardNote: 'จะได้รับหลังจากลงทะเบียนสมาชิกเสร็จสมบูรณ์ตอนเปิดตัวอย่างเป็นทางการ',
    referralLabel: 'รหัสเชิญของคุณ',
    referralNote: 'เชิญเพื่อน แล้วทั้งคุณและเพื่อนจะได้รับ 100 POP!',
    closingLine: 'ไปด้วยกันกับไบอัสของคุณ สู่จักรวาลใหม่ 🌟 รอติดตามการเปิดตัวอย่างเป็นทางการของ FANUZU!',
    verifyLabel:'ยืนยันอีเมล',
    verifyNote:'เมื่อยืนยันอีเมลแล้ว จะถูกนับรวมในการจัดอันดับแฟนด้อม',
    referralNotifySubject: '[FANUZU] เพื่อนของคุณเพิ่งเข้าร่วมด้วยรหัสเชิญของคุณ! 🎉',
    referralNotifyTitle: 'เพื่อนของคุณเข้าร่วมแล้ว! 🎉',
    referralNotifyBody: (a) => `มีคนเข้าร่วม ${a} PLANET ด้วยรหัสเชิญของคุณ!`,
    referralNotifyRewardNote: 'ได้รับ 100 POP จากการแนะนำแล้ว จะได้รับหลังจากลงทะเบียนสมาชิกเสร็จสมบูรณ์ตอนเปิดตัวอย่างเป็นทางการ',
  },
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Trust signals reuse the site's own footer copy (lib/i18n.ts) rather than
// duplicating a second translation of the same legal boilerplate — company
// name, business registration number, and address are what make a
// pre-launch confirmation email read as a real company and not a phishing
// attempt, so they're rendered in every language, not just Korean.
function renderHtml(copy: EmailCopy, params: PreregEmailParams): string {
  const footer = T[params.lang].footer;
  const artistName = escapeHtml(params.artistName);
  const referralCode = escapeHtml(params.referralCode);

  return `
    <div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;background:#ffffff;">
      <div style="background:#C5A0F4;background:linear-gradient(135deg,#FF7DDD,#9675F5);padding:20px 24px;border-radius:16px 16px 0 0;">
        <span style="font-size:15px;font-weight:800;letter-spacing:.04em;color:#080914;">FANUZU</span>
      </div>
      <div style="border:1px solid #ECE7F5;border-top:none;border-radius:0 0 16px 16px;padding:28px 24px 24px;color:#1a1030;">
        <p style="font-size:12.5px;line-height:1.6;color:#8A7FA0;margin:0 0 18px;">${copy.eyebrow}</p>
        <h1 style="font-size:20px;margin:0 0 16px;">${copy.title}</h1>
        <p style="font-size:14px;line-height:1.6;color:#40384d;margin:0 0 20px;">${copy.intro(artistName)}</p>
        <div style="text-align:center;margin:0 0 20px;">
          <a href="${escapeHtml(params.verifyUrl)}" style="display:inline-block;background:#6541C9;color:#ffffff;font-weight:700;font-size:16px;padding:16px 28px;border-radius:999px;text-decoration:none;">${copy.verifyLabel}</a>
          <p style="font-size:13px;line-height:1.6;color:#40384d;margin:10px 0 0;">${copy.verifyNote}</p>
        </div>
        <div style="background:#f6f3ff;border-radius:12px;padding:18px 20px;margin:0 0 20px;text-align:center;">
          <p style="font-size:12px;font-weight:700;color:#6541C9;letter-spacing:.04em;margin:0 0 6px;">${copy.rewardLabel}</p>
          <p style="font-size:30px;font-weight:800;color:#1a1030;margin:0 0 6px;">${params.rewardAmount} POP</p>
          <p style="font-size:12.5px;line-height:1.5;color:#6b6478;margin:0;">${copy.rewardNote}</p>
        </div>
        <p style="font-size:12px;color:#6b6478;margin:0 0 4px;">${copy.referralLabel}</p>
        <p style="font-size:16px;font-weight:700;letter-spacing:.02em;margin:0 0 12px;">${referralCode}</p>
        <p style="font-size:12.5px;line-height:1.6;color:#6b6478;margin:0 0 24px;">${copy.referralNote}</p>
        <p style="font-size:13.5px;line-height:1.6;color:#1a1030;margin:0;">${copy.closingLine}</p>
      </div>
      <div style="padding:20px 24px 0;">
        <p style="font-size:11px;line-height:1.6;color:#9089A0;margin:0 0 3px;">${escapeHtml(footer.company)}</p>
        <p style="font-size:11px;line-height:1.6;color:#9089A0;margin:0 0 3px;">${escapeHtml(footer.address)}</p>
        <p style="font-size:11px;line-height:1.6;color:#9089A0;margin:0 0 10px;">${escapeHtml(footer.contact)}</p>
        <p style="font-size:10.5px;color:#B8B0C8;margin:0 0 20px;">${escapeHtml(footer.copyright)}</p>
      </div>
    </div>
  `.trim();
}

/**
 * Fire-and-log: a failed send is caught by the caller and never turns a
 * successful pre-registration into an error response.
 */
export async function sendPreregConfirmationEmail(params: PreregEmailParams): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error('RESEND_API_KEY or EMAIL_FROM is not set.');
  }

  const copy = EMAIL_COPY[params.lang] || EMAIL_COPY.en;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: params.to,
      subject: copy.subject,
      html: renderHtml(copy, params),
      text: [copy.title, copy.intro(params.artistName), copy.verifyLabel, params.verifyUrl, copy.verifyNote, `${copy.rewardLabel}: ${params.rewardAmount} POP — ${copy.rewardNote}`, `${copy.referralLabel}: ${params.referralCode}`, copy.referralNote, copy.closingLine, T[params.lang].footer.company, T[params.lang].footer.contact].join('\n\n'),
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend request failed (${res.status})`);
  }
}

interface ReferralNotifyParams {
  to: string;
  lang: Lang;
  // The REFERRER's own registered artist — this email is about someone
  // joining their invite code, not about the new fan's choice.
  artistName: string;
}

// Same chrome (header/footer, trust-signal lines) as renderHtml, but no
// verify button or reward-amount card — this fan is already verified-or-not
// independent of this notification; it's purely "someone used your code."
function renderReferralNotifyHtml(copy: EmailCopy, params: ReferralNotifyParams): string {
  const footer = T[params.lang].footer;
  const artistName = escapeHtml(params.artistName);

  return `
    <div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;background:#ffffff;">
      <div style="background:#C5A0F4;background:linear-gradient(135deg,#FF7DDD,#9675F5);padding:20px 24px;border-radius:16px 16px 0 0;">
        <span style="font-size:15px;font-weight:800;letter-spacing:.04em;color:#080914;">FANUZU</span>
      </div>
      <div style="border:1px solid #ECE7F5;border-top:none;border-radius:0 0 16px 16px;padding:28px 24px 24px;color:#1a1030;">
        <p style="font-size:12.5px;line-height:1.6;color:#8A7FA0;margin:0 0 18px;">${copy.eyebrow}</p>
        <h1 style="font-size:20px;margin:0 0 16px;">${copy.referralNotifyTitle}</h1>
        <p style="font-size:14px;line-height:1.6;color:#40384d;margin:0 0 20px;">${copy.referralNotifyBody(artistName)}</p>
        <div style="background:#f6f3ff;border-radius:12px;padding:18px 20px;margin:0 0 20px;text-align:center;">
          <p style="font-size:30px;font-weight:800;color:#1a1030;margin:0 0 6px;">+100 POP</p>
          <p style="font-size:12.5px;line-height:1.5;color:#6b6478;margin:0;">${copy.referralNotifyRewardNote}</p>
        </div>
        <p style="font-size:13.5px;line-height:1.6;color:#1a1030;margin:0;">${copy.closingLine}</p>
      </div>
      <div style="padding:20px 24px 0;">
        <p style="font-size:11px;line-height:1.6;color:#9089A0;margin:0 0 3px;">${escapeHtml(footer.company)}</p>
        <p style="font-size:11px;line-height:1.6;color:#9089A0;margin:0 0 3px;">${escapeHtml(footer.address)}</p>
        <p style="font-size:11px;line-height:1.6;color:#9089A0;margin:0 0 10px;">${escapeHtml(footer.contact)}</p>
        <p style="font-size:10.5px;color:#B8B0C8;margin:0 0 20px;">${escapeHtml(footer.copyright)}</p>
      </div>
    </div>
  `.trim();
}

/**
 * Sent to the REFERRER right after a new fan registers with their code
 * (lib/prereg.ts, same point the REFERRER_REWARD ledger entry and
 * referrals row are already created — not gated on the new fan's email
 * verification, since the reward itself isn't either). Fire-and-log, same
 * as sendPreregConfirmationEmail: a failed send here never turns a
 * successful registration into an error response for the new fan.
 */
export async function sendReferralNotificationEmail(params: ReferralNotifyParams): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error('RESEND_API_KEY or EMAIL_FROM is not set.');
  }

  const copy = EMAIL_COPY[params.lang] || EMAIL_COPY.en;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: params.to,
      subject: copy.referralNotifySubject,
      html: renderReferralNotifyHtml(copy, params),
      text: [copy.referralNotifyTitle, copy.referralNotifyBody(params.artistName), `+100 POP: ${copy.referralNotifyRewardNote}`, copy.closingLine, T[params.lang].footer.company, T[params.lang].footer.contact].join('\n\n'),
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend request failed (${res.status})`);
  }
}
