/**
 * KST({@code Asia/Seoul}) 기준 날짜·시각 포맷팅을 제공하는 공용 유틸리티 모듈.
 */

const KST_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const KST_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * ISO-8601 시각 문자열을 한국어 월/일 시:분 형식(KST)으로 변환한다.
 */
export function formatKstDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return KST_DATE_TIME_FORMATTER.format(date);
}

/**
 * ISO-8601 시각 문자열을 {@code YYYY-MM-DD} 형식(KST)으로 변환한다.
 */
export function formatKstDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return KST_DATE_FORMATTER.format(date);
}
