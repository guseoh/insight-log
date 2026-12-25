"use client";

/**
 * 큐레이션 아티클의 핵심 개념·이론·수치 구조를 시각화하는 에디토리얼 도식 컴포넌트 모듈.
 * 모든 SVG·표·프레임워크는 CSS 테마 변수를 사용해 라이트/다크 모드에 자동 대응하며,
 * UTF-16 오프셋 계산 대상 DOM 밖(`data-visual-block="true"`)에 독립적으로 렌더링된다.
 */

import type { ReactNode } from "react";

interface VisualFigureProps {
  label: string;
  title: string;
  caption?: string;
  children: ReactNode;
}

function VisualFigure({ label, title, caption, children }: VisualFigureProps) {
  return (
    <figure
      data-visual-block="true"
      className="my-8 select-none overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[var(--accent-brand)] ring-1 ring-[var(--border-subtle)]">
            {label}
          </span>
          <figcaption className="text-[13px] font-semibold text-[var(--ink-primary)]">
            {title}
          </figcaption>
        </div>
      </div>
      <div className="p-5">{children}</div>
      {caption ? (
        <p className="border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 px-5 py-2.5 text-[12px] leading-relaxed text-[var(--ink-muted)]">
          {caption}
        </p>
      ) : null}
    </figure>
  );
}

/* ── Article 1: 테세우스의 배 ── */
function TheseusForkDiagram() {
  return (
    <VisualFigure
      label="FIG 1.1"
      title="테세우스의 배와 홉스의 분기 사고실험"
      caption="동일성의 기준을 '형태·역사적 연속성'에 두느냐, '원초적 물질'에 두느냐에 따라 정체성 판정이 정반대로 갈린다."
    >
      <svg viewBox="0 0 640 220" className="w-full h-auto" role="img" aria-label="테세우스의 배 분기 도식">
        <defs>
          <marker id="arr-th" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,1 L7,4 L0,7 Z" fill="var(--ink-muted)" />
          </marker>
        </defs>
        <rect x="16" y="76" width="150" height="68" rx="12" fill="var(--bg-subtle)" stroke="var(--border-strong)" strokeWidth="1.5" />
        <text x="91" y="102" textAnchor="middle" fill="var(--ink-primary)" fontSize="13" fontWeight="700">원래의 배 (t₀)</text>
        <text x="91" y="124" textAnchor="middle" fill="var(--ink-secondary)" fontSize="11">초기 목재 100% · 항해 시작</text>

        <path d="M166 96 C215 96, 215 48, 266 48" fill="none" stroke="var(--ink-muted)" strokeWidth="1.5" markerEnd="url(#arr-th)" />
        <path d="M166 124 C215 124, 215 172, 266 172" fill="none" stroke="var(--ink-muted)" strokeWidth="1.5" markerEnd="url(#arr-th)" />

        <rect x="272" y="16" width="166" height="64" rx="12" fill="rgba(139,92,246,0.1)" stroke="#8b5cf6" strokeWidth="1.5" />
        <text x="355" y="42" textAnchor="middle" fill="var(--ink-primary)" fontSize="12" fontWeight="700">경로 A · 점진적 수리</text>
        <text x="355" y="62" textAnchor="middle" fill="var(--ink-secondary)" fontSize="11">낡은 판자를 하나씩 교체</text>

        <rect x="272" y="140" width="166" height="64" rx="12" fill="rgba(212,163,115,0.12)" stroke="#d4a373" strokeWidth="1.5" />
        <text x="355" y="166" textAnchor="middle" fill="var(--ink-primary)" fontSize="12" fontWeight="700">경로 B · 폐기 목재 재조립</text>
        <text x="355" y="186" textAnchor="middle" fill="var(--ink-secondary)" fontSize="11">옛 판자를 모아 복원(홉스)</text>

        <path d="M438 48 L470 48" fill="none" stroke="var(--ink-muted)" strokeWidth="1.5" markerEnd="url(#arr-th)" />
        <path d="M438 172 L470 172" fill="none" stroke="var(--ink-muted)" strokeWidth="1.5" markerEnd="url(#arr-th)" />

        <rect x="476" y="16" width="148" height="64" rx="12" fill="var(--bg-subtle)" stroke="#8b5cf6" strokeWidth="1.5" />
        <text x="550" y="42" textAnchor="middle" fill="var(--ink-primary)" fontSize="12" fontWeight="700">항해하는 배 (t₁)</text>
        <text x="550" y="62" textAnchor="middle" fill="var(--ink-secondary)" fontSize="10.5">기능·인과·역사의 연속성</text>

        <rect x="476" y="140" width="148" height="64" rx="12" fill="var(--bg-subtle)" stroke="#d4a373" strokeWidth="1.5" />
        <text x="550" y="166" textAnchor="middle" fill="var(--ink-primary)" fontSize="12" fontWeight="700">복원된 배 (t₁)</text>
        <text x="550" y="186" textAnchor="middle" fill="var(--ink-secondary)" fontSize="10.5">초기 물질의 100% 보존</text>
      </svg>
    </VisualFigure>
  );
}

function IdentityMatrix() {
  const rows = [
    { theory: "신체적 연속성", thinkers: "에릭 올슨 등", core: "동일한 유기체·뇌의 물리적 지속", flaw: "순간이동 복사기·뇌 이식 사고실험" },
    { theory: "심리·기억 연속성", thinkers: "존 로크, 데릭 파핏", core: "의식·기억·성향의 인과적 연결(Relation R)", flaw: "기억 상실·순환 논증·이행성 모순" },
    { theory: "서사적 동일성", thinkers: "폴 리쾨르", core: "변화 속 자기 해석(idem)과 약속 유지(ipse)", flaw: "인지 능력 저하 시 정체성 경계 모호" },
  ];
  return (
    <VisualFigure
      label="TABLE 1.2"
      title="인격 동일성을 설명하는 세 가지 철학적 프레임"
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-[var(--border-strong)] text-[var(--ink-muted)]">
              <th className="py-2 pr-3 font-semibold">관점</th>
              <th className="py-2 px-3 font-semibold">대표 사상가</th>
              <th className="py-2 px-3 font-semibold">핵심 기준</th>
              <th className="py-2 pl-3 font-semibold">주요 반례 · 한계</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.theory} className="border-b border-[var(--border-subtle)] last:border-b-0">
                <td className="py-2.5 pr-3 font-semibold text-[var(--ink-primary)] whitespace-nowrap">{r.theory}</td>
                <td className="py-2.5 px-3 text-[var(--ink-secondary)] whitespace-nowrap">{r.thinkers}</td>
                <td className="py-2.5 px-3 text-[var(--ink-secondary)]">{r.core}</td>
                <td className="py-2.5 pl-3 text-[var(--ink-muted)]">{r.flaw}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </VisualFigure>
  );
}

/* ── Article 2: 기회비용과 매몰비용 ── */
function DecisionFlowDiagram() {
  return (
    <VisualFigure
      label="FIG 2.1"
      title="합리적 의사결정의 시간축 분리"
      caption="선택 시점(t = 0)을 기준으로 왼쪽의 과거 지출은 제거하고, 오른쪽의 미래 한계편익과 기회비용만 비교한다."
    >
      <div className="grid grid-cols-3 gap-3 text-[12.5px]">
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/8 p-4">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-bold text-rose-500">과거 (t &lt; 0)</span>
            <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-500">제외</span>
          </div>
          <p className="font-semibold text-[var(--ink-primary)]">매몰비용 (Sunk Cost)</p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
            이미 결제한 티켓값, 지난 6개월의 투입 노력, 취소 불가 계약금
          </p>
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4 text-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent-brand)]">Decision Point</span>
          <p className="mt-1 font-bold text-[var(--ink-primary)]">현재 (t = 0)</p>
          <p className="mt-1.5 text-[11.5px] text-[var(--ink-secondary)]">
            “오늘 백지에서 다시 시작해도 이 선택을 할 것인가?”
          </p>
        </div>

        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-500">미래 (t &gt; 0)</span>
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-500">비교</span>
          </div>
          <p className="font-semibold text-[var(--ink-primary)]">한계효용 vs 기회비용</p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">
            앞으로 얻을 기대 이익 − 앞으로 투입할 시간과 포기할 최선 대안
          </p>
        </div>
      </div>
    </VisualFigure>
  );
}

function ProspectTheoryChart() {
  return (
    <VisualFigure
      label="FIG 2.2"
      title="전망이론(Prospect Theory) 가치함수의 손실 회피 비대칭"
      caption="카너먼 & 트버스키(1979): 같은 크기(Δx)라도 손실의 심리적 고통은 이득의 기쁨보다 약 2~2.25배 가파르다."
    >
      <svg viewBox="0 0 600 260" className="w-full h-auto" role="img" aria-label="전망이론 가치함수 S-커브 그래프">
        {/* 격자 */}
        <line x1="60" y1="120" x2="560" y2="120" stroke="var(--border-strong)" strokeWidth="1.2" />
        <line x1="310" y1="20" x2="310" y2="242" stroke="var(--border-strong)" strokeWidth="1.2" />

        {/* 기준점 대칭 비교 점선 */}
        <line x1="430" y1="120" x2="430" y2="70" stroke="#10b981" strokeWidth="1.2" strokeDasharray="4 4" />
        <line x1="310" y1="70" x2="430" y2="70" stroke="#10b981" strokeWidth="1.2" strokeDasharray="4 4" />
        <line x1="190" y1="120" x2="190" y2="215" stroke="#f43f5e" strokeWidth="1.2" strokeDasharray="4 4" />
        <line x1="190" y1="215" x2="310" y2="215" stroke="#f43f5e" strokeWidth="1.2" strokeDasharray="4 4" />

        {/* S-커브: 이득(완만), 손실(가파름) */}
        <path
          d="M 100 232 C 165 224, 248 192, 310 120 C 350 86, 425 58, 530 48"
          fill="none"
          stroke="var(--accent-brand)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        <circle cx="310" cy="120" r="4.5" fill="var(--ink-primary)" />
        <circle cx="430" cy="70" r="4.5" fill="#10b981" />
        <circle cx="190" cy="215" r="4.5" fill="#f43f5e" />

        {/* 라벨 */}
        <text x="556" y="112" textAnchor="end" fill="var(--ink-muted)" fontSize="11">이득 (+Δx)</text>
        <text x="64" y="112" textAnchor="start" fill="var(--ink-muted)" fontSize="11">손실 (−Δx)</text>
        <text x="318" y="30" fill="var(--ink-muted)" fontSize="11">심리적 가치 v(x)</text>
        <text x="316" y="136" fill="var(--ink-secondary)" fontSize="10.5">기준점 (0)</text>

        <text x="438" y="64" fill="#10b981" fontSize="11.5" fontWeight="700">+1.0 기쁨</text>
        <text x="430" y="136" textAnchor="middle" fill="var(--ink-muted)" fontSize="10.5">+10만 원</text>

        <text x="182" y="232" textAnchor="end" fill="#f43f5e" fontSize="11.5" fontWeight="700">≈ −2.25 고통</text>
        <text x="190" y="110" textAnchor="middle" fill="var(--ink-muted)" fontSize="10.5">−10만 원</text>

        <rect x="380" y="168" width="170" height="54" rx="10" fill="var(--bg-subtle)" stroke="var(--border-subtle)" />
        <text x="465" y="190" textAnchor="middle" fill="var(--ink-primary)" fontSize="11" fontWeight="600">손실 회피 계수 λ ≈ 2.25</text>
        <text x="465" y="208" textAnchor="middle" fill="var(--ink-muted)" fontSize="10">“손실 확정” 회피 → 몰입 상승</text>
      </svg>
    </VisualFigure>
  );
}

/* ── Article 3: 인쇄술과 공론장 ── */
function MediaNetworkDiagram() {
  return (
    <VisualFigure
      label="FIG 3.1"
      title="미디어 기술별 정보 확산과 변형 구조"
    >
      <svg viewBox="0 0 640 160" className="w-full h-auto" role="img" aria-label="정보 확산 네트워크 비교">
        {/* 1:1 필사본 */}
        <g transform="translate(20, 14)">
          <rect width="180" height="132" rx="12" fill="var(--bg-subtle)" stroke="var(--border-subtle)" />
          <text x="90" y="24" textAnchor="middle" fill="var(--ink-primary)" fontSize="12" fontWeight="700">필사본 (1 : 1 사슬)</text>
          <circle cx="32" cy="70" r="10" fill="#94a3b8" />
          <circle cx="72" cy="70" r="10" fill="#64748b" />
          <circle cx="112" cy="70" r="10" fill="#475569" />
          <circle cx="152" cy="70" r="10" fill="#ef4444" />
          <line x1="42" y1="70" x2="62" y2="70" stroke="var(--ink-muted)" strokeWidth="1.5" />
          <line x1="82" y1="70" x2="102" y2="70" stroke="var(--ink-muted)" strokeWidth="1.5" />
          <line x1="122" y1="70" x2="142" y2="70" stroke="var(--ink-muted)" strokeWidth="1.5" />
          <text x="90" y="110" textAnchor="middle" fill="var(--ink-muted)" fontSize="10.5">복제마다 오탈자·변형 누적</text>
        </g>

        {/* 1:N 인쇄술 */}
        <g transform="translate(230, 14)">
          <rect width="180" height="132" rx="12" fill="var(--bg-subtle)" stroke="#059669" strokeWidth="1.2" />
          <text x="90" y="24" textAnchor="middle" fill="var(--ink-primary)" fontSize="12" fontWeight="700">인쇄술 (1 : N 표준화)</text>
          <circle cx="90" cy="48" r="11" fill="#059669" />
          {[32, 70, 110, 148].map((x) => (
            <g key={x}>
              <line x1="90" y1="59" x2={x} y2="82" stroke="#059669" strokeWidth="1.4" />
              <circle cx={x} cy="86" r="8" fill="#10b981" opacity="0.8" />
            </g>
          ))}
          <text x="90" y="114" textAnchor="middle" fill="var(--ink-muted)" fontSize="10.5">동일 정본·페이지로 상호 검증</text>
        </g>

        {/* N:N 알고리즘 피드 */}
        <g transform="translate(440, 14)">
          <rect width="180" height="132" rx="12" fill="var(--bg-subtle)" stroke="#f59e0b" strokeWidth="1.2" />
          <text x="90" y="24" textAnchor="middle" fill="var(--ink-primary)" fontSize="12" fontWeight="700">알고리즘 (N : N 증폭)</text>
          {[
            [45, 52],
            [90, 46],
            [135, 54],
            [52, 88],
            [90, 84],
            [130, 88],
          ].map(([cx, cy], i, arr) => (
            <g key={i}>
              {arr.slice(i + 1).map(([tx, ty], j) => (
                <line key={j} x1={cx} y1={cy} x2={tx} y2={ty} stroke="#f59e0b" strokeWidth="0.9" opacity="0.45" />
              ))}
              <circle cx={cx} cy={cy} r="6.5" fill={i % 2 === 0 ? "#d4a373" : "#a1a1aa"} />
            </g>
          ))}
          <text x="90" y="114" textAnchor="middle" fill="var(--ink-muted)" fontSize="10.5">체류 시간 최적화·감정 확산</text>
        </g>
      </svg>
    </VisualFigure>
  );
}

function MediaTimeline() {
  const steps = [
    { era: "~1450", name: "필사본", cost: "극도로 높음", mode: "집단 낭독", attention: "구술 암기" },
    { era: "1450~", name: "금속활자 인쇄", cost: "중간 이하", mode: "개인 묵독", attention: "선형 깊은 독서" },
    { era: "1920~", name: "방송 매스미디어", cost: "낮음(수신)", mode: "동시 시청", attention: "수동적 집중" },
    { era: "2010~", name: "알고리즘 피드", cost: "거의 0", mode: "파편 스캔", attention: "과잉 주의력" },
  ];
  return (
    <VisualFigure label="TIMELINE 3.2" title="미디어 패러다임 전환과 독서·주의력의 변화">
      <div className="grid grid-cols-4 gap-2.5">
        {steps.map((s, idx) => (
          <div
            key={s.name}
            className="relative rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5"
          >
            <span className="text-[10px] font-bold tracking-wider text-[var(--accent-brand)]">
              {idx + 1}. {s.era}
            </span>
            <p className="mt-1 text-[13px] font-bold text-[var(--ink-primary)]">{s.name}</p>
            <dl className="mt-2.5 space-y-1 text-[11px]">
              <div className="flex justify-between gap-1">
                <dt className="text-[var(--ink-muted)]">복제 비용</dt>
                <dd className="font-medium text-[var(--ink-secondary)]">{s.cost}</dd>
              </div>
              <div className="flex justify-between gap-1">
                <dt className="text-[var(--ink-muted)]">소비 방식</dt>
                <dd className="font-medium text-[var(--ink-secondary)]">{s.mode}</dd>
              </div>
              <div className="flex justify-between gap-1">
                <dt className="text-[var(--ink-muted)]">주의력</dt>
                <dd className="font-medium text-[var(--ink-secondary)]">{s.attention}</dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
    </VisualFigure>
  );
}

/* ── Article 4: 공유지의 비극 ── */
function CommonsPayoffMatrix() {
  return (
    <VisualFigure
      label="MATRIX 4.1"
      title="목동 게임의 보수행렬 (죄수의 딜레마 구조)"
      caption="각 목동 입장에서 상대의 선택과 무관하게 '소를 늘리는 것'이 지배전략이지만, 그 결과 모두가 비극(내쉬 균형)에 도달한다."
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-center text-[12.5px]">
          <thead>
            <tr>
              <th className="p-2.5 text-left text-[11px] text-[var(--ink-muted)]">목동 A \ 목동 B</th>
              <th className="p-2.5 font-semibold text-[var(--ink-primary)]">절제 유지 (1마리)</th>
              <th className="p-2.5 font-semibold text-[var(--ink-primary)]">추가 방목 (+1마리)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border-t border-[var(--border-subtle)] p-2.5 text-left font-semibold text-[var(--ink-primary)]">
                절제 유지 (1마리)
              </td>
              <td className="border border-emerald-500/35 bg-emerald-500/10 p-3.5">
                <div className="font-bold text-emerald-600 dark:text-emerald-400">(+2, +2)</div>
                <div className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">파레토 최적 · 지속 가능</div>
              </td>
              <td className="border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                <div className="font-semibold text-[var(--ink-primary)]">(−1, +3)</div>
                <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">B의 무임승차 이득</div>
              </td>
            </tr>
            <tr>
              <td className="border-t border-[var(--border-subtle)] p-2.5 text-left font-semibold text-[var(--ink-primary)]">
                추가 방목 (+1마리)
              </td>
              <td className="border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                <div className="font-semibold text-[var(--ink-primary)]">(+3, −1)</div>
                <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">A의 무임승차 이득</div>
              </td>
              <td className="border border-rose-500/35 bg-rose-500/10 p-3.5">
                <div className="font-bold text-rose-600 dark:text-rose-400">(−2, −2)</div>
                <div className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">내쉬 균형 · 목초지 붕괴</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </VisualFigure>
  );
}

function OstromPillars() {
  const pillars = [
    { num: "01", title: "명확한 경계", desc: "누가 자원을 이용하고 관리할 권리가 있는지 불분명하지 않게 정의한다." },
    { num: "02", title: "참여적 규칙 제정", desc: "규칙의 영향을 받는 당사자들이 직접 현장 조건에 맞춰 규칙을 수정한다." },
    { num: "03", title: "상호 감시 체계", desc: "외부 관료가 아닌 공동체와 책임 있는 감시자가 위반을 투명하게 확인한다." },
    { num: "04", title: "점진적 제재", desc: "사소한 실수는 가볍게 교정하고 반복적 악의에만 강한 불이익을 부과한다." },
  ];
  return (
    <VisualFigure
      label="FRAMEWORK 4.2"
      title="엘리너 오스트롬의 공유자원 자율관리 핵심 4원칙"
    >
      <div className="grid grid-cols-2 gap-3">
        {pillars.map((p) => (
          <div key={p.num} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
            <span className="text-[10px] font-bold tracking-wider text-emerald-600 dark:text-emerald-400">
              PRINCIPLE {p.num}
            </span>
            <p className="mt-1 text-[13px] font-bold text-[var(--ink-primary)]">{p.title}</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--ink-secondary)]">{p.desc}</p>
          </div>
        ))}
      </div>
    </VisualFigure>
  );
}

/* ── Article 6: 확증 편향과 베이즈적 사고 ── */
function SoldierVsScout() {
  return (
    <VisualFigure label="COMPARE 6.1" title="병사 마인드셋 vs 정찰병 마인드셋">
      <div className="grid grid-cols-2 gap-3 text-[12px]">
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/8 p-4 space-y-2">
          <p className="font-bold text-rose-600 dark:text-rose-400">병사 (동기화된 추론)</p>
          <ul className="space-y-1 text-[var(--ink-secondary)] list-disc pl-4">
            <li>목표: 내 결론·정체성 방어</li>
            <li>찬성 증거: “믿을 수 있나?”로 즉시 수용</li>
            <li>반대 증거: “반드시 믿어야 하나?”로 엄격 검증</li>
            <li>오류 인정: 패배·평판 손실로 인식</li>
          </ul>
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-4 space-y-2">
          <p className="font-bold text-amber-600 dark:text-amber-300">정찰병 (베이즈적 갱신)</p>
          <ul className="space-y-1 text-[var(--ink-secondary)] list-disc pl-4">
            <li>목표: 실제 지형의 정확한 지도 확보</li>
            <li>증거 수용: 가설 방향과 무관하게 동일한 검증 문턱</li>
            <li>확신 표현: 0%/100% 대신 확률(%) 스펙트럼 사용</li>
            <li>오류 인정: 지도 정밀도를 높이는 업데이트</li>
          </ul>
        </div>
      </div>
    </VisualFigure>
  );
}

function BaseRateChart() {
  return (
    <VisualFigure
      label="FIG 6.2"
      title="기저율 무시 함정: 99% 정확도 검사에서 양성 판정의 실제 의미 (발병률 0.1%)"
      caption="인구 1,000명 기준 양성 판정 11명 중 진짜 환자는 단 1명(9.1%), 건강한 위양성은 10명(90.9%)이다."
    >
      <div className="space-y-3 text-[12.5px]">
        <div className="flex h-8 w-full overflow-hidden rounded-lg border border-[var(--border-subtle)]">
          <div
            className="flex items-center justify-center bg-amber-600 text-[11px] font-bold text-white"
            style={{ width: "9.1%" }}
            title="진짜 환자 1명 (9.1%)"
          >
            9%
          </div>
          <div
            className="flex items-center justify-center bg-rose-500/75 text-[11px] font-semibold text-white"
            style={{ width: "90.9%" }}
            title="건강한데 양성 오진 10명 (90.9%)"
          >
            건강한 위양성 10명 (90.9%)
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-[11.5px]">
          <div className="rounded-lg bg-[var(--bg-subtle)] px-3 py-2">
            <span className="block text-[var(--ink-muted)]">전체 표본</span>
            <strong className="text-[var(--ink-primary)]">1,000명</strong>
          </div>
          <div className="rounded-lg bg-amber-500/10 px-3 py-2">
            <span className="block text-[var(--ink-muted)]">진짜 환자(진양성)</span>
            <strong className="text-amber-600 dark:text-amber-300">1명 (0.1% × 99%)</strong>
          </div>
          <div className="rounded-lg bg-rose-500/10 px-3 py-2">
            <span className="block text-[var(--ink-muted)]">오진(위양성)</span>
            <strong className="text-rose-600 dark:text-rose-400">~10명 (99.9% × 1%)</strong>
          </div>
        </div>
      </div>
    </VisualFigure>
  );
}

/* ── Article 7: 투키디데스의 함정 ── */
function PowerTransitionChart() {
  return (
    <VisualFigure
      label="FIG 7.1"
      title="세력 전이 곡선과 안보 딜레마 위험 구간"
      caption="부상국의 국력이 패권국에 근접·교차하는 구간에서 양측의 오판과 선제 대응 유인이 가장 커진다."
    >
      <svg viewBox="0 0 600 220" className="w-full h-auto" role="img" aria-label="세력 전이 교차 곡선 그래프">
        {/* 위험 구간 음영 */}
        <rect x="295" y="24" width="130" height="162" fill="rgba(244,63,94,0.12)" rx="6" />
        <text x="360" y="42" textAnchor="middle" fill="#f43f5e" fontSize="10.5" fontWeight="700">충돌 위험 구간</text>

        <line x1="50" y1="186" x2="560" y2="186" stroke="var(--border-strong)" strokeWidth="1.2" />
        <line x1="50" y1="22" x2="50" y2="186" stroke="var(--border-strong)" strokeWidth="1.2" />

        {/* 기존 패권국 */}
        <path d="M 60 66 C 200 72, 340 82, 540 110" fill="none" stroke="#d4a373" strokeWidth="3" />
        {/* 부상국 */}
        <path d="M 60 166 C 200 156, 300 110, 540 52" fill="none" stroke="#d97706" strokeWidth="3" />

        <circle cx="360" cy="89" r="5" fill="#f43f5e" />

        <text x="72" y="56" fill="#d4a373" fontSize="11.5" fontWeight="700">기존 패권국</text>
        <text x="72" y="156" fill="#d97706" fontSize="11.5" fontWeight="700">부상국</text>
        <text x="556" y="204" textAnchor="end" fill="var(--ink-muted)" fontSize="11">시간 →</text>
        <text x="42" y="34" textAnchor="end" fill="var(--ink-muted)" fontSize="11">국력</text>
        <text x="360" y="109" textAnchor="middle" fill="var(--ink-primary)" fontSize="10.5" fontWeight="600">역전 교차점</text>
      </svg>
    </VisualFigure>
  );
}

function HistoricalCasesTable() {
  const cases = [
    { name: "아테네 vs 스파르타", period: "기원전 431~404", trigger: "해상 동맹 확장·동맹국 분쟁", result: "전면전 (펠로폰네소스)", tag: "충돌" },
    { name: "독일 vs 영국", period: "1914 (1차 대전)", trigger: "경직된 동맹·신속 동원 시간압박", result: "세계대전 폭발", tag: "충돌" },
    { name: "미국 vs 소련", period: "1947~1991 (냉전)", trigger: "쿠바 미사일 위기 등 다수", result: "MAD 억제·핫라인·SALT", tag: "회피" },
    { name: "미국 vs 영국", period: "20세기 초", trigger: "서반구 해양 패권 이양", result: "규범 공유·외교적 타협", tag: "회피" },
  ];
  return (
    <VisualFigure label="TABLE 7.2" title="역사적 세력 전이 사례 비교">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-[var(--border-strong)] text-[var(--ink-muted)]">
              <th className="py-2 pr-3 font-semibold">구도</th>
              <th className="py-2 px-3 font-semibold">시기</th>
              <th className="py-2 px-3 font-semibold">핵심 변수</th>
              <th className="py-2 px-3 font-semibold">귀결</th>
              <th className="py-2 pl-2 font-semibold">결과</th>
            </tr>
          </thead>
          <tbody>
            {cases.map((c) => (
              <tr key={c.name} className="border-b border-[var(--border-subtle)] last:border-b-0">
                <td className="py-2.5 pr-3 font-semibold text-[var(--ink-primary)] whitespace-nowrap">{c.name}</td>
                <td className="py-2.5 px-3 text-[var(--ink-muted)] whitespace-nowrap">{c.period}</td>
                <td className="py-2.5 px-3 text-[var(--ink-secondary)]">{c.trigger}</td>
                <td className="py-2.5 px-3 text-[var(--ink-secondary)]">{c.result}</td>
                <td className="py-2.5 pl-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                      c.tag === "회피"
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {c.tag}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </VisualFigure>
  );
}

/**
 * 아티클 ID와 문단 순서({@code blockOrder}) 뒤에 삽입할 에디토리얼 도식을 반환한다.
 */
export function renderArticleVisualAfterBlock(articleId: string, blockOrder: number): ReactNode {
  if (articleId === "1") {
    if (blockOrder === 1) return <TheseusForkDiagram />;
    if (blockOrder === 2) return <IdentityMatrix />;
  }
  if (articleId === "2") {
    if (blockOrder === 2) return <DecisionFlowDiagram />;
    if (blockOrder === 3) return <ProspectTheoryChart />;
  }
  if (articleId === "3") {
    if (blockOrder === 1) return <MediaNetworkDiagram />;
    if (blockOrder === 3) return <MediaTimeline />;
  }
  if (articleId === "4") {
    if (blockOrder === 1) return <CommonsPayoffMatrix />;
    if (blockOrder === 3) return <OstromPillars />;
  }
  if (articleId === "6") {
    if (blockOrder === 2) return <SoldierVsScout />;
    if (blockOrder === 6) return <BaseRateChart />;
  }
  if (articleId === "7") {
    if (blockOrder === 1) return <PowerTransitionChart />;
    if (blockOrder === 6) return <HistoricalCasesTable />;
  }
  return null;
}
