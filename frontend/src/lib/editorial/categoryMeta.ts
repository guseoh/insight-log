/**
 * 교양 카테고리별 에디토리얼 액센트 색상·영문 아이브로 라벨을 제공하는 유틸리티 모듈.
 */

export interface CategoryStyle {
  english: string;
  accentHex: string;
  softBg: string;
}

const STYLES: Record<string, CategoryStyle> = {
  철학: { english: "PHILOSOPHY", accentHex: "#8b5cf6", softBg: "rgba(139, 92, 246, 0.12)" },
  경제: { english: "ECONOMICS", accentHex: "#2563eb", softBg: "rgba(37, 99, 235, 0.12)" },
  인문학: { english: "HUMANITIES", accentHex: "#059669", softBg: "rgba(5, 150, 105, 0.12)" },
  심리학: { english: "PSYCHOLOGY", accentHex: "#db2777", softBg: "rgba(219, 39, 119, 0.12)" },
  국제관계: { english: "GEOPOLITICS", accentHex: "#d97706", softBg: "rgba(217, 119, 6, 0.12)" },
  역사: { english: "HISTORY", accentHex: "#b45309", softBg: "rgba(180, 83, 9, 0.12)" },
  과학: { english: "SCIENCE", accentHex: "#0891b2", softBg: "rgba(8, 145, 178, 0.12)" },
  사회학: { english: "SOCIOLOGY", accentHex: "#4f46e5", softBg: "rgba(79, 70, 229, 0.12)" },
};

const DEFAULT_STYLE: CategoryStyle = {
  english: "ESSAY",
  accentHex: "#64748b",
  softBg: "rgba(100, 116, 139, 0.12)",
};

/**
 * 카테고리 이름에 대응하는 에디토리얼 스타일 메타데이터를 반환한다.
 */
export function getCategoryStyle(categoryName: string | null | undefined): CategoryStyle {
  if (!categoryName) return DEFAULT_STYLE;
  return STYLES[categoryName] ?? DEFAULT_STYLE;
}
