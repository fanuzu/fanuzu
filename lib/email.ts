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
  rewardLine: (amount: number) => string;
  referralLabel: string;
  referralNote: string;
  closingLine: string;
  verifyLabel: string;
  verifyNote: string;
}

const EMAIL_COPY: Record<Lang, EmailCopy> = {
  ko: {
    subject: '[FANUZU] 사전등록 이메일을 인증해 주세요',
    eyebrow: '나의 최애를 우주에서 가장 빛나게 만드는 FANUZU입니다.',
    title: '이메일 인증을 완료해 주세요',
    intro: (a) => `${a} 팬덤 행성에 대한 사전등록이 정상적으로 접수되었습니다.`,
    rewardLine: (n) => `예약된 첫 기여: ${n} POP (FANUZU 정식 오픈 가입 프로세스 완료 후 지급됩니다.)`,
    referralLabel: '나의 추천 코드',
    referralNote: '추천 코드를 공유하면 코드를 사용한 친구와 나 모두 100 POP을 받을 수 있어요.',
    closingLine: 'FANUZU가 시작되는 순간 가장 먼저 알려드리겠습니다.',
    verifyLabel:'이메일 인증하기',
    verifyNote:'일부 이벤트는 이메일 인증을 완료해야 반영돼요.',
  },
  en: {
    subject: '[FANUZU] Please verify your pre-registration email',
    eyebrow: 'FANUZU is the action fandom where your actions become contributions for the artist.',
    title: 'Verify your email',
    intro: (a) => `Your pre-registration for ${a}'s fandom planet has been received.`,
    rewardLine: (n) => `Reserved first contribution: ${n} POP (paid out once you complete FANUZU's official launch sign-up)`,
    referralLabel: 'Your referral code',
    referralNote: 'Share your code — anyone who uses it, and you, both get 100 POP.',
    closingLine: "We'll be the first to let you know the moment FANUZU launches.",
    verifyLabel:'Verify email',
    verifyNote:'Some events, like fandom ranking events, only count registrations with a verified email.',
  },
  ja: {
    subject: '[FANUZU] 事前登録のメール認証をお願いします',
    eyebrow: '行動がアーティストへの貢献になる、アクションファンダムFANUZUです。',
    title: 'メール認証を完了してください',
    intro: (a) => `${a}のファンダム惑星への事前登録を受け付けました。`,
    rewardLine: (n) => `予約された最初の貢献: ${n} POP（FANUZU正式オープンの会員登録完了後に支給されます）`,
    referralLabel: '紹介コード',
    referralNote: '紹介コードを共有すると、使った人とあなたの両方に100 POPが贈られます。',
    closingLine: 'FANUZUが始まる瞬間、誰よりも早くお知らせします。',
    verifyLabel:'メール認証する',
    verifyNote:'ファンダムランキングなど一部のイベントは、メール認証が完了した登録のみ反映されます。',
  },
  es: {
    subject: '[FANUZU] Verifica tu correo de preinscripción',
    eyebrow: 'FANUZU es el fandom de acción donde tus acciones se convierten en contribución para el artista.',
    title: 'Verifica tu correo electrónico',
    intro: (a) => `Hemos recibido tu preinscripción para el planeta del fandom de ${a}.`,
    rewardLine: (n) => `Primera contribución reservada: ${n} POP (se paga tras completar el registro del lanzamiento oficial de FANUZU)`,
    referralLabel: 'Tu código de referido',
    referralNote: 'Comparte tu código: quien lo use y tú recibirán 100 POP cada uno.',
    closingLine: 'Serás de los primeros en saberlo en cuanto FANUZU se lance.',
    verifyLabel:'Verificar correo',
    verifyNote:'Algunos eventos, como los de ranking de fandom, solo cuentan registros con correo verificado.',
  },
  zhHans: {
    subject: '[FANUZU] 请验证你的预注册邮箱',
    eyebrow: 'FANUZU 是让你的行动化为对艺人贡献的行动粉丝团。',
    title: '请完成邮箱验证',
    intro: (a) => `你为${a}粉丝星球提交的预注册已收到。`,
    rewardLine: (n) => `已预留的首个贡献：${n} POP（将在完成FANUZU正式上线的注册流程后发放）`,
    referralLabel: '我的推荐码',
    referralNote: '分享你的推荐码，使用者和你都将获得100 POP。',
    closingLine: 'FANUZU正式上线的那一刻，我们会第一时间通知你。',
    verifyLabel:'验证邮箱',
    verifyNote:'部分活动（如粉丝团排名赛）仅计入已验证邮箱的注册。',
  },
  zhHant: {
    subject: '[FANUZU] 請完成預先登記的電子郵件驗證',
    eyebrow: 'FANUZU 是讓你的行動化為對藝人貢獻的行動粉絲團。',
    title: '請完成電子郵件驗證',
    intro: (a) => `你為${a}粉絲星球提交的預先註冊已收到。`,
    rewardLine: (n) => `已預留的首個貢獻：${n} POP（將在完成FANUZU正式上線的註冊流程後發放）`,
    referralLabel: '我的推薦碼',
    referralNote: '分享你的推薦碼，使用者和你都將獲得100 POP。',
    closingLine: 'FANUZU正式上線的那一刻，我們會第一時間通知你。',
    verifyLabel:'驗證電子郵件',
    verifyNote:'部分活動（例如粉絲團排名活動）僅計入已完成電子郵件驗證的登記。',
  },
  id: {
    subject: '[FANUZU] Harap verifikasi email pra-pendaftaranmu',
    eyebrow: 'FANUZU adalah action fandom tempat aksimu menjadi kontribusi untuk sang artis.',
    title: 'Selesaikan verifikasi emailmu',
    intro: (a) => `Pra-pendaftaranmu untuk planet fandom ${a} telah kami terima.`,
    rewardLine: (n) => `Kontribusi pertama yang disiapkan: ${n} POP (diberikan setelah kamu menyelesaikan pendaftaran peluncuran resmi FANUZU)`,
    referralLabel: 'Kode undanganmu',
    referralNote: 'Bagikan kodemu — siapa pun yang memakainya, dan kamu, sama-sama dapat 100 POP.',
    closingLine: 'Kami akan jadi yang pertama memberitahumu begitu FANUZU resmi diluncurkan.',
    verifyLabel:'Verifikasi email',
    verifyNote:'Beberapa event, seperti ranking fandom, hanya menghitung pendaftaran dengan email terverifikasi.',
  },
  fil: {
    subject: '[FANUZU] I-verify ang iyong pre-registration email',
    eyebrow: 'Ang FANUZU ay ang action fandom kung saan ang mga kilos mo ay nagiging kontribusyon para sa artist.',
    title: 'Kumpletuhin ang email verification',
    intro: (a) => `Natanggap na ang pre-registration mo para sa planeta ng fandom ng ${a}.`,
    rewardLine: (n) => `Nakalaang unang kontribusyon: ${n} POP (ibibigay pagkatapos mong kumpletuhin ang opisyal na launch sign-up ng FANUZU)`,
    referralLabel: 'Invite code mo',
    referralNote: 'Ibahagi ang code mo — ang sinumang gumamit nito, at ikaw, ay parehong makakakuha ng 100 POP.',
    closingLine: 'Kami ang unang magsasabi sa iyo sa sandaling ilunsad ang FANUZU.',
    verifyLabel:'I-verify ang email',
    verifyNote:'May mga event, tulad ng fandom ranking, na binibilang lang ang rehistrong may verified na email.',
  },
  th: {
    subject: '[FANUZU] โปรดยืนยันอีเมลการลงทะเบียนล่วงหน้าของคุณ',
    eyebrow: 'FANUZU คือ action fandom ที่การกระทำของคุณกลายเป็นการสนับสนุนศิลปิน',
    title: 'โปรดยืนยันอีเมลของคุณ',
    intro: (a) => `เราได้รับการลงทะเบียนล่วงหน้าของคุณสำหรับดาวเคราะห์แฟนด้อมของ ${a} แล้ว`,
    rewardLine: (n) => `การสนับสนุนแรกที่จองไว้: ${n} POP (มอบให้หลังจากคุณลงทะเบียนเปิดตัวอย่างเป็นทางการของ FANUZU เสร็จสมบูรณ์)`,
    referralLabel: 'รหัสเชิญของคุณ',
    referralNote: 'แชร์รหัสของคุณ — ใครก็ตามที่ใช้มัน รวมถึงคุณ จะได้รับ 100 POP ทั้งคู่',
    closingLine: 'เราจะเป็นคนแรกที่แจ้งให้คุณทราบทันทีที่ FANUZU เปิดตัว',
    verifyLabel:'ยืนยันอีเมล',
    verifyNote:'บางอีเวนต์ เช่น การจัดอันดับแฟนด้อม จะนับเฉพาะการลงทะเบียนที่ยืนยันอีเมลแล้วเท่านั้น',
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
        <div style="background:#f6f3ff;border-radius:12px;padding:16px 20px;margin:0 0 20px;">
          <p style="font-size:13px;line-height:1.6;margin:0;color:#1a1030;">${copy.rewardLine(params.rewardAmount)}</p>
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
      text: [copy.title, copy.intro(params.artistName), copy.verifyLabel, params.verifyUrl, copy.verifyNote, copy.rewardLine(params.rewardAmount), `${copy.referralLabel}: ${params.referralCode}`, copy.referralNote, copy.closingLine, T[params.lang].footer.company, T[params.lang].footer.contact].join('\n\n'),
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend request failed (${res.status})`);
  }
}
