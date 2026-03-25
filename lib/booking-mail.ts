import nodemailer from "nodemailer";

export type BookingMailPayload = {
  email: string | null;
  name: string;
  company: string;
  facility: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  hasExternalVisitors?: boolean;
  visitorRosterSubmitted?: boolean;
  rejectionReason?: string;
};

export type MailSendResult = {
  sent: boolean;
  skipped: boolean;
  message: string;
};

type EmailVerificationMailPayload = {
  email: string;
  name?: string;
  code: string;
};

function getMailConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const fromAddress = process.env.MAIL_FROM?.trim() || user || "";
  const fromName = process.env.MAIL_FROM_NAME?.trim() || "";
  const secure = String(process.env.SMTP_SECURE || "").trim() === "true";
  const from = fromName
    ? `"${fromName.replace(/"/g, '\\"')}" <${fromAddress}>`
    : fromAddress;

  return {
    host,
    port,
    user,
    pass,
    fromAddress,
    fromName,
    from,
    secure,
  };
}

function getAppBaseUrl() {
  const value =
    process.env.APP_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    "https://nc-reservation.vercel.app";

  return value.replace(/\/+$/, "");
}

function createTransporter() {
  const config = getMailConfig();

  if (!config.host || !config.port || !config.user || !config.pass || !config.from) {
    return null;
  }

  return {
    transporter: nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
    }),
    from: config.from,
  };
}

function escapeHtml(value: string) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createSiteLinkHtml() {
  const appBaseUrl = getAppBaseUrl();
  const safeUrl = escapeHtml(appBaseUrl);

  return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${safeUrl}</a>`;
}

async function sendMail(params: {
  to: string | null;
  subject: string;
  text: string;
  html?: string;
}) {
  const to = String(params.to || "").trim().toLowerCase();

  if (!to) {
    return {
      sent: false,
      skipped: true,
      message: "수신 이메일이 없어 메일을 발송하지 않았습니다.",
    } satisfies MailSendResult;
  }

  const mailer = createTransporter();

  if (!mailer) {
    return {
      sent: false,
      skipped: true,
      message: "메일 설정이 없어 메일을 발송하지 않았습니다.",
    } satisfies MailSendResult;
  }

  await mailer.transporter.sendMail({
    from: mailer.from,
    to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });

  return {
    sent: true,
    skipped: false,
    message: "메일이 발송되었습니다.",
  } satisfies MailSendResult;
}

function buildBookingSummaryText(payload: BookingMailPayload) {
  return [
    `- 업체명: ${payload.company}`,
    `- 시설: ${payload.facility}`,
    `- 이용 일자: ${payload.bookingDate}`,
    `- 이용 시간: ${payload.startTime} ~ ${payload.endTime}`,
  ].join("\n");
}

function buildBookingSummaryHtml(payload: BookingMailPayload) {
  return `
    <ul style="margin:8px 0 0; padding-left:18px;">
      <li>업체명: ${escapeHtml(payload.company)}</li>
      <li>시설: ${escapeHtml(payload.facility)}</li>
      <li>이용 일자: ${escapeHtml(payload.bookingDate)}</li>
      <li>이용 시간: ${escapeHtml(payload.startTime)} ~ ${escapeHtml(payload.endTime)}</li>
    </ul>
  `;
}

function buildVisitorRosterGuideText(payload: BookingMailPayload) {
  if (!payload.hasExternalVisitors) {
    return "";
  }

  const appBaseUrl = getAppBaseUrl();

  if (payload.visitorRosterSubmitted) {
    return [
      "",
      "외부 출입 인원 명단은 제출 완료 상태입니다.",
      "제출된 명단은 관리자 검토 후 이용해 주시기 바랍니다.",
      `예약 사이트: ${appBaseUrl}`,
    ].join("\n");
  }

  return [
    "",
    "외부 출입 인원이 있는 예약이므로 출입 명단 제출이 필요합니다.",
    "내 예약 관리의 '출입 명단 제출' 버튼에서 명단을 등록해 주세요.",
    "제출된 명단은 관리자 검토 후 확정됩니다.",
    `예약 사이트: ${appBaseUrl}`,
  ].join("\n");
}

function buildVisitorRosterGuideHtml(payload: BookingMailPayload) {
  if (!payload.hasExternalVisitors) {
    return "";
  }

  if (payload.visitorRosterSubmitted) {
    return `
      <p style="margin:16px 0 0;">외부 출입 인원 명단은 제출 완료 상태입니다.</p>
      <p style="margin:8px 0 0;">제출된 명단은 관리자 검토 후 이용해 주시기 바랍니다.</p>
      <p style="margin:8px 0 0;">예약 사이트: ${createSiteLinkHtml()}</p>
    `;
  }

  return `
    <p style="margin:16px 0 0;">외부 출입 인원이 있는 예약이므로 출입 명단 제출이 필요합니다.</p>
    <p style="margin:8px 0 0;">내 예약 관리의 '출입 명단 제출' 버튼에서 명단을 등록해 주세요.</p>
    <p style="margin:8px 0 0;">제출된 명단은 관리자 검토 후 확정됩니다.</p>
    <p style="margin:8px 0 0;">예약 사이트: ${createSiteLinkHtml()}</p>
  `;
}

export async function sendApprovedBookingMail(payload: BookingMailPayload) {
  const subject = "[뉴콘텐츠기업지원센터] 시설 이용 요청 승인 안내";
  const textLines = [
    `${payload.name}님,`,
    "",
    "요청하신 시설 이용 요청이 승인되었습니다.",
    "",
    "[예약 내역]",
    buildBookingSummaryText(payload),
    buildVisitorRosterGuideText(payload),
    "",
    "이용 전 시설 및 주의사항을 반드시 확인해 주세요.",
    "",
    "시설운영사무국: 02)6291-7007",
    "안내데스크: 02)6291-7000",
  ];
  const text = textLines.join("\n");
  const html = `
    <div style="font-family:Arial,'Apple SD Gothic Neo','Malgun Gothic',sans-serif; line-height:1.65; color:#111827;">
      <p style="margin:0 0 12px;">${escapeHtml(payload.name)}님,</p>
      <p style="margin:0 0 12px;">요청하신 시설 이용 요청이 승인되었습니다.</p>
      <p style="margin:16px 0 8px; font-weight:700;">[예약 내역]</p>
      ${buildBookingSummaryHtml(payload)}
      ${buildVisitorRosterGuideHtml(payload)}
      <p style="margin:16px 0 0;">이용 전 시설 및 주의사항을 반드시 확인해 주세요.</p>
      <p style="margin:16px 0 0;">시설운영사무국: 02)6291-7007<br />안내데스크: 02)6291-7000</p>
    </div>
  `;

  return sendMail({
    to: payload.email,
    subject,
    text,
    html,
  });
}

export async function sendRejectedBookingMail(payload: BookingMailPayload) {
  const subject = "[뉴콘텐츠기업지원센터] 시설 이용 요청 결과 안내";
  const textLines = [
    `${payload.name}님,`,
    "",
    "요청하신 시설 이용 요청이 반려되었습니다.",
    "",
    "[예약 내역]",
    buildBookingSummaryText(payload),
    "",
    "[반려 사유]",
    payload.rejectionReason?.trim() || "반려 사유가 등록되지 않았습니다.",
    "",
    "자세한 사항은 시설운영사무국으로 문의해 주세요.",
    "",
    "시설운영사무국: 02)6291-7007",
    "안내데스크: 02)6291-7000",
  ];
  const text = textLines.join("\n");
  const html = `
    <div style="font-family:Arial,'Apple SD Gothic Neo','Malgun Gothic',sans-serif; line-height:1.65; color:#111827;">
      <p style="margin:0 0 12px;">${escapeHtml(payload.name)}님,</p>
      <p style="margin:0 0 12px;">요청하신 시설 이용 요청이 반려되었습니다.</p>
      <p style="margin:16px 0 8px; font-weight:700;">[예약 내역]</p>
      ${buildBookingSummaryHtml(payload)}
      <p style="margin:16px 0 8px; font-weight:700;">[반려 사유]</p>
      <p style="margin:0;">${escapeHtml(
        payload.rejectionReason?.trim() || "반려 사유가 등록되지 않았습니다."
      )}</p>
      <p style="margin:16px 0 0;">자세한 사항은 시설운영사무국으로 문의해 주세요.</p>
      <p style="margin:16px 0 0;">시설운영사무국: 02)6291-7007<br />안내데스크: 02)6291-7000</p>
    </div>
  `;

  return sendMail({
    to: payload.email,
    subject,
    text,
    html,
  });
}

export async function sendCanceledBookingMail(payload: BookingMailPayload) {
  const subject = "[뉴콘텐츠기업지원센터] 시설 이용 요청 취소 안내";
  const textLines = [
    `${payload.name}님,`,
    "",
    "요청하신 시설 이용 요청이 취소 처리되었습니다.",
    "",
    "[취소 내역]",
    buildBookingSummaryText(payload),
    "",
    "문의 사항은 시설운영사무국으로 연락해 주세요.",
    "",
    "시설운영사무국: 02)6291-7007",
    "안내데스크: 02)6291-7000",
  ];
  const text = textLines.join("\n");
  const html = `
    <div style="font-family:Arial,'Apple SD Gothic Neo','Malgun Gothic',sans-serif; line-height:1.65; color:#111827;">
      <p style="margin:0 0 12px;">${escapeHtml(payload.name)}님,</p>
      <p style="margin:0 0 12px;">요청하신 시설 이용 요청이 취소 처리되었습니다.</p>
      <p style="margin:16px 0 8px; font-weight:700;">[취소 내역]</p>
      ${buildBookingSummaryHtml(payload)}
      <p style="margin:16px 0 0;">문의 사항은 시설운영사무국으로 연락해 주세요.</p>
      <p style="margin:16px 0 0;">시설운영사무국: 02)6291-7007<br />안내데스크: 02)6291-7000</p>
    </div>
  `;

  return sendMail({
    to: payload.email,
    subject,
    text,
    html,
  });
}

export async function sendVisitorRosterRequestMail(payload: BookingMailPayload) {
  const subject = "[뉴콘텐츠기업지원센터] 외부 출입 명단 제출 요청 안내";
  const textLines = [
    `${payload.name}님,`,
    "",
    "외부 출입 인원이 있는 예약은 출입 명단 제출이 필요합니다.",
    "",
    "[예약 내역]",
    buildBookingSummaryText(payload),
    "",
    "내 예약 관리의 '출입 명단 제출' 버튼에서 명단을 등록해 주세요.",
    "제출된 명단은 관리자 검토 후 확인됩니다.",
    `예약 사이트: ${getAppBaseUrl()}`,
    "",
    "시설운영사무국: 02)6291-7007",
    "안내데스크: 02)6291-7000",
  ];
  const text = textLines.join("\n");
  const html = `
    <div style="font-family:Arial,'Apple SD Gothic Neo','Malgun Gothic',sans-serif; line-height:1.65; color:#111827;">
      <p style="margin:0 0 12px;">${escapeHtml(payload.name)}님,</p>
      <p style="margin:0 0 12px;">외부 출입 인원이 있는 예약은 출입 명단 제출이 필요합니다.</p>
      <p style="margin:16px 0 8px; font-weight:700;">[예약 내역]</p>
      ${buildBookingSummaryHtml(payload)}
      <p style="margin:16px 0 0;">내 예약 관리의 '출입 명단 제출' 버튼에서 명단을 등록해 주세요.</p>
      <p style="margin:8px 0 0;">제출된 명단은 관리자 검토 후 확인됩니다.</p>
      <p style="margin:8px 0 0;">예약 사이트: ${createSiteLinkHtml()}</p>
      <p style="margin:16px 0 0;">시설운영사무국: 02)6291-7007<br />안내데스크: 02)6291-7000</p>
    </div>
  `;

  return sendMail({
    to: payload.email,
    subject,
    text,
    html,
  });
}

export async function sendVisitorRosterReminderMail(payload: BookingMailPayload) {
  return sendVisitorRosterRequestMail(payload);
}

export async function sendEmailVerificationMail(
  payload: EmailVerificationMailPayload
) {
  const subject = "[뉴콘텐츠기업지원센터] 회원가입 이메일 인증코드 안내";
  const textLines = [
    `${payload.name?.trim() || "이용자"}님,`,
    "",
    "뉴콘텐츠기업지원센터 회원가입을 위한 이메일 인증코드를 안내드립니다.",
    `인증코드: ${payload.code}`,
    "",
    "인증코드는 10분 동안 유효합니다.",
    "회원가입 화면에서 인증코드를 입력해 인증을 완료해 주세요.",
    "",
    "시설운영사무국: 02)6291-7007",
    "안내데스크: 02)6291-7000",
  ];
  const text = textLines.join("\n");
  const html = `
    <div style="font-family:Arial,'Apple SD Gothic Neo','Malgun Gothic',sans-serif; line-height:1.65; color:#111827;">
      <p style="margin:0 0 12px;">${escapeHtml(payload.name?.trim() || "이용자")}님,</p>
      <p style="margin:0 0 12px;">뉴콘텐츠기업지원센터 회원가입을 위한 이메일 인증코드를 안내드립니다.</p>
      <p style="margin:16px 0; font-size:18px; font-weight:700;">인증코드: ${escapeHtml(payload.code)}</p>
      <p style="margin:0;">인증코드는 10분 동안 유효합니다.</p>
      <p style="margin:8px 0 0;">회원가입 화면에서 인증코드를 입력해 인증을 완료해 주세요.</p>
      <p style="margin:16px 0 0;">시설운영사무국: 02)6291-7007<br />안내데스크: 02)6291-7000</p>
    </div>
  `;

  return sendMail({
    to: payload.email,
    subject,
    text,
    html,
  });
}
