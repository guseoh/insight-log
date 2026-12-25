SET NAMES utf8mb4;
SET TIME_ZONE = '+09:00';

-- 1. 기본 로컬 사용자 (user_id = 1)
INSERT INTO users (id, email, password_hash, nickname, role)
VALUES (1, 'local@insightlog.dev', 'LOCAL_NO_AUTH', '로컬 학습자', 'ADMIN');

-- 2. 기본 교양 카테고리 3종
INSERT INTO categories (id, user_id, name, color_hex, sort_order)
VALUES
    (1, 1, '경제', '#2563EB', 1),
    (2, 1, '인문학', '#059669', 2),
    (3, 1, '철학', '#7C3AED', 3);

-- 3. 교양 아티클 시드 5편 (related_resources_json 포함)
INSERT INTO articles (
    id, title, subtitle, default_category_name, source_type, status, publish_date,
    estimated_read_minutes, key_takeaways_json, reflection_prompts_json, related_resources_json
)
VALUES
(
    1,
    '테세우스의 배: 모든 부품이 바뀌어도 같은 존재인가',
    '시간의 흐름 속에서 대상과 자아의 동일성을 가르는 기준',
    '철학', 'CURATED', 'PUBLISHED', CURDATE(), 6,
    '["물리적 구성 요소의 동일성만으로는 시간에 따른 존재의 연속성을 설명하기 어렵다.", "형태와 기능의 연속성, 물질의 연속성 중 무엇을 본질로 보느냐에 따라 결론이 달라진다.", "이 사고실험은 개인의 자아, 조직 문화, 브랜드 정체성 문제로 그대로 확장된다."]',
    '["오래된 부품으로 재조립한 배와 항해하며 수리한 배 중 어느 쪽을 진짜 테세우스의 배라고 보나요?", "5년 전의 나와 지금의 나를 여전히 같은 사람으로 묶어주는 가장 핵심적인 기준은 무엇인가요?"]',
    '[{"type":"EXPERT_ARTICLE","title":"Personal Identity (Stanford Encyclopedia of Philosophy)","url":"https://plato.stanford.edu/entries/identity-personal/","author":"Eric T. Olson","reason":"기억의 연속성과 신체적 연속성을 둘러싼 현대 철학의 핵심 논변을 체계적으로 정리한 자료"},{"type":"PERSONAL_BLOG","title":"10년 전의 나와 지금의 나는 왜 같은 사람일까","url":"https://example.tistory.com/theseus-self","author":"독서 기록 예시","reason":"직업과 취향이 바뀐 뒤 겪는 개인적 정체성 고민을 일상 언어로 풀어낸 에세이"},{"type":"BOOK","title":"나는 누구인가: 인격 동일성에 관한 철학적 탐구","url":null,"author":"존 로크 외","reason":"기억과 의식의 연속성이 자아를 어떻게 구성하는지 원전 맥락으로 확장해 볼 책"}]'
),
(
    2,
    '기회비용과 매몰비용: 왜 합리적 인간도 손해를 붙잡는가',
    '이미 사라진 비용이 미래의 선택을 왜곡하는 심리적·경제적 메커니즘',
    '경제', 'CURATED', 'PUBLISHED', DATE_SUB(CURDATE(), INTERVAL 1 DAY), 5,
    '["기회비용은 어떤 선택을 함으로써 포기한 대안 중 가장 가치가 큰 것이다.", "매몰비용은 이미 지출되어 회수할 수 없는 비용으로, 합리적 의사결정에서 제외해야 한다.", "현실에서는 손실 회피 편향과 일관성 욕구 때문에 매몰비용에 계속 추가 자원을 투입한다."]',
    '["최근 시간이나 돈을 이미 많이 썼다는 이유만으로 계속 붙잡고 있는 일이 있나요?", "오늘 처음부터 다시 시작한다고 가정했을 때도 같은 선택을 할 수 있을까요?"]',
    '[{"type":"EXPERT_ARTICLE","title":"The Psychology of Sunk Cost (Arkes & Blumer, 1985)","url":"https://doi.org/10.1016/0749-5978(85)90049-4","author":"Hal R. Arkes, Catherine Blumer","reason":"영화표와 시즌권 실험을 통해 매몰비용 효과를 실증한 행동경제학 고전 연구"},{"type":"PERSONAL_BLOG","title":"재미없는 책을 끝까지 읽고 마는 습관에 대하여","url":"https://example.tistory.com/sunk-cost-reading","author":"독서 기록 예시","reason":"경제학 개념을 독서·커리어 선택의 실제 경험에 대입해 돌아본 개인 글"},{"type":"BOOK","title":"생각에 관한 생각","url":null,"author":"대니얼 카너먼","reason":"손실 회피 편향과 시스템 1·2의 판단 오류를 폭넓게 살펴볼 수 있는 행동경제학 대표서"}]'
),
(
    3,
    '인쇄술과 공론장: 미디어의 변화는 어떻게 사고방식을 바꾸는가',
    '구텐베르크 이후 지식의 복제 비용 하락이 만든 개인화와 비판적 독서',
    '인문학', 'CURATED', 'PUBLISHED', DATE_SUB(CURDATE(), INTERVAL 2 DAY), 7,
    '["인쇄술은 지식을 소수 권위의 독점에서 벗어나 표준화되고 검증 가능한 형태로 확산시켰다.", "소리 내어 함께 듣던 독서에서 조용히 혼자 읽는 묵독으로 바뀌며 내면적 자아가 강화되었다.", "새로운 미디어는 단순한 전달 도구가 아니라 인간의 기억·토론·권위 구조를 재편한다."]',
    '["긴 종이책 대신 짧은 피드와 요약본으로 정보를 소비할 때, 나의 사고 방식은 어떻게 달라지고 있나요?", "내가 지식을 소비하는 방식을 의식적으로 바꾸고 싶은 습관이 있다면 무엇인가요?"]',
    '[{"type":"EXPERT_ARTICLE","title":"The Printing Revolution in Early Modern Europe","url":"https://www.cambridge.org/core/books/printing-revolution-in-early-modern-europe/","author":"Elizabeth L. Eisenstein","reason":"인쇄술이 학문 표준화와 과학 혁명에 미친 구조적 변화를 다룬 역사 연구"},{"type":"BOOK","title":"생각하지 않는 사람들","url":null,"author":"니콜라스 카","reason":"디지털 하이퍼링크 환경이 깊은 독서와 장기 기억 형성에 미치는 영향을 현대적으로 비교할 책"}]'
),
(
    4,
    '공유지의 비극과 제도 설계: 시장과 공동체는 자원을 어떻게 지키는가',
    '개인의 합리적 이기심이 집단의 파국을 부르는 조건과 엘리너 오스트롬의 반론',
    '경제', 'CURATED', 'PUBLISHED', DATE_SUB(CURDATE(), INTERVAL 3 DAY), 6,
    '["배제성이 없고 경합성이 있는 공유자원은 방치될 경우 남획으로 고갈되기 쉽다.", "전통 경제학은 사유화나 국가 개입만을 해법으로 제시했다.", "엘리너 오스트롬은 명확한 경계, 자율 규칙, 상호 감시가 작동할 때 공동체도 자원을 지속 가능하게 관리함을 증명했다."]',
    '["일상이나 조직에서 주인이 불분명해 방치되거나 남용되는 공유자원의 사례는 무엇이 있나요?", "그 문제를 해결하려면 사유화, 중앙 통제, 공동체 규칙 중 어떤 설계가 가장 적절할까요?"]',
    '[{"type":"EXPERT_ARTICLE","title":"The Tragedy of the Commons (Science, 1968)","url":"https://www.science.org/doi/10.1126/science.162.3859.1243","author":"Garrett Hardin","reason":"공유지 비극 논변의 출발점이 된 원전 논문"},{"type":"BOOK","title":"공유의 비극을 넘어","url":null,"author":"엘리너 오스트롬","reason":"국가나 시장만이 해법이라는 통념을 현장 조사로 반박한 노벨경제학상 수상작"}]'
),
(
    5,
    '공리주의와 의무론: 결과의 최대화인가, 지켜야 할 원칙인가',
    '트롤리 딜레마로 살펴보는 현대 윤리학의 두 축',
    '철학', 'CURATED', 'SCHEDULED', DATE_ADD(CURDATE(), INTERVAL 1 DAY), 6,
    '["공리주의는 행위의 옳고 그름을 결과적으로 산출되는 최대 다수의 최대 행복으로 판단한다.", "칸트의 의무론은 결과와 무관하게 보편화 가능한 도덕 법칙과 인간 존엄성 준수를 요구한다.", "정책 결정과 기술 윤리 현장에서는 두 관점이 끊임없이 충돌하며 균형점을 찾는다."]',
    '["다수를 살리기 위해 소수의 권리를 제한하는 결정이 정당화될 수 있는 한계선은 어디일까요?", "평소 중요한 선택을 할 때 나는 결과의 효율과 과정의 원칙 중 어느 쪽에 더 무게를 두나요?"]',
    '[{"type":"BOOK","title":"정의란 무엇인가","url":null,"author":"마이클 샌델","reason":"공리주의와 칸트 의무론의 충돌을 현실 사회 딜레마 사례로 친숙하게 비교하는 입문서"}]'
);

-- 4. 아티클 본문 문단 블록 (20건)
INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
VALUES
(1, 0, 'HEADING', '끊임없이 교체되는 부품과 변하지 않는 이름'),
(1, 1, 'PARAGRAPH', '고대 그리스의 역사가 플루타르코스는 영웅 테세우스가 크레타에서 돌아온 뒤 아테네 사람들이 그의 배를 오랫동안 보존한 이야기를 전한다. 세월이 흐르면서 낡은 나무판자는 하나씩 새 판자로 교체되었고, 마침내 원래 배를 이루던 목재는 단 한 조각도 남지 않게 되었다. 이때 철학자들은 질문을 던진다. 모든 부품이 바뀐 이 배는 여전히 테세우스의 배인가, 아니면 완전히 다른 새로운 배인가.'),
(1, 2, 'PARAGRAPH', '17세기 철학자 토마스 홉스는 이 사고실험을 한 단계 더 꼬아 놓았다. 만약 누군가가 버려진 옛 판자들을 모두 모아 보관해 두었다가, 원래의 설계도 그대로 다시 조립해 두 번째 배를 만들었다면 어떻게 될까. 이제 항구에는 두 척의 배가 나란히 떠 있다. 한 척은 끊임없이 수리되며 항해의 역사를 이어 온 배이고, 다른 한 척은 원래의 물질을 그대로 간직한 배다.'),
(1, 3, 'QUOTE', '우리가 무엇을 동일하다고 부를 때, 그것은 물질의 불변이 아니라 관계와 연속성에 대한 약속일지 모른다.'),
(1, 4, 'PARAGRAPH', '이 질문은 고대 유물에 머물지 않는다. 인간의 신체 세포 역시 몇 년 주기로 대부분 교체되며, 십 년 전의 내가 품었던 신념과 취향 상당수는 지금과 다르다. 그럼에도 우리가 스스로를 같은 사람이라고 인식하는 이유는 기억의 연속성과 서사적 일관성 때문이다. 조직이나 소프트웨어 시스템도 마찬가지다. 초기 구성원이 모두 떠나고 코드가 전부 리팩토링되어도 핵심 가치와 역할의 연속성이 유지된다면 사람들은 여전히 그것을 같은 조직이자 같은 서비스로 부른다.'),

(2, 0, 'HEADING', '보이지 않는 대가와 이미 사라진 대가'),
(2, 1, 'PARAGRAPH', '경제학에서 모든 선택에는 눈에 보이지 않는 가격표가 붙는다. 주말 오후 두 시간을 들여 책을 읽기로 결정했다면, 그 선택의 진짜 비용은 책값이 아니라 같은 시간에 할 수 있었던 가장 가치 있는 다른 활동, 즉 기회비용이다. 합리적인 의사결정은 눈앞의 현금 지출만 따지지 않고 포기한 최선의 대안까지 저울 위에 올리는 데서 출발한다.'),
(2, 2, 'PARAGRAPH', '반면 매몰비용은 이미 지출되어 어떤 선택을 하더라도 되돌릴 수 없는 비용이다. 재미없는 영화를 보러 영화관에 들어가 삼십 분 만에 지루함을 느꼈다면, 이미 결제한 티켓값은 남아 있든 나가든 돌려받을 수 없다.\n\n경제학적 관점에서 남은 한 시간 반을 어떻게 쓸지는 오직 앞으로 얻을 효용과 앞으로 치를 시간 비용만으로 판단해야 한다.'),
(2, 3, 'PARAGRAPH', '그러나 현실의 인간은 매몰비용을 쉽게 잊지 못한다. 행동경제학에서는 이를 손실 회피 편향으로 설명한다. 중간에 포기하는 순간 과거의 투자가 공식적인 실패로 확정되는 심리적 고통이 크기 때문에, 사람들은 본전을 찾겠다는 기대 아래 가망 없는 프로젝트나 관계에 오히려 더 많은 자원을 쏟아붓는다. 훌륭한 의사결정자가 되려면 과거의 나에게 의리를 지키기보다, 오늘 처음 백지에서 시작한다면 이 선택을 다시 할 것인가라는 질문을 습관처럼 던져야 한다.'),

(3, 0, 'HEADING', '필사본의 시대에서 복제의 시대로'),
(3, 1, 'PARAGRAPH', '인쇄술이 보급되기 전까지 책은 극소수만 접근할 수 있는 희귀한 수공예품이었다. 수도원에서 손으로 베껴 쓴 필사본은 복제할 때마다 오탈자와 해석의 변형이 쌓였고, 지식의 정본을 확인하는 일 자체가 권위의 영역에 속했다. 구텐베르크의 금속활자 인쇄술은 단순히 책의 가격을 낮춘 사건이 아니라, 서로 다른 도시에 사는 독자들이 완전히 동일한 텍스트와 페이지 번호를 두고 토론할 수 있는 표준화된 지식 기반을 열었다.'),
(3, 2, 'PARAGRAPH', '책이 흔해지면서 독서의 풍경도 근본적으로 바뀌었다. 중세에는 한 사람이 책을 소리 내어 읽고 여럿이 둘러앉아 듣는 낭독이 일반적이었으나, 인쇄본이 개인의 책상 위로 들어오면서 침묵 속에서 홀로 텍스트를 대면하는 묵독이 보편화되었다. 혼자 읽고 여백에 반론을 적는 경험은 권위자의 해석을 거치지 않고 스스로 판단하는 근대적 개인과 비판적 공론장의 토양이 되었다.'),
(3, 3, 'PARAGRAPH', '오늘날 디지털 플랫폼과 알고리즘 피드 역시 인쇄술 못지않은 인지 환경의 전환을 일으키고 있다. 정보의 복제와 배포 비용이 사실상 영에 수렴하면서 우리는 방대한 텍스트에 즉시 접근할 수 있게 되었지만, 동시에 긴 호흡의 논증을 끝까지 따라가는 깊은 독서 능력은 점점 희소해지고 있다. 미디어가 바뀔 때마다 인간이 무엇을 기억하고 어떻게 사유하는지 스스로 점검해야 하는 이유가 여기에 있다.'),

(4, 0, 'HEADING', '개인의 합리가 집단의 비극이 될 때'),
(4, 1, 'PARAGRAPH', '누구나 자유롭게 소를 풀어 풀을 뜯길 수 있는 마을 공동 목초지를 떠올려 보자. 목동 한 사람이 소를 한 마리 더 늘릴 때 얻는 이익은 온전히 자신의 몫이지만, 풀이 줄어드는 피해는 마을 전체 목동에게 분산된다. 모든 목동이 각자 합리적인 계산을 따라 소를 늘리다 보면 결국 목초지는 황폐해지고 모두가 파국을 맞는다. 생태학자 개릿 하딘이 이름 붙인 공유지의 비극이다.'),
(4, 2, 'PARAGRAPH', '오랫동안 정책학자와 경제학자들은 이 비극을 막기 위해 두 가지 처방만 존재한다고 믿었다. 땅을 쪼개 개인 소유권을 부여하는 시장적 해법, 혹은 국가가 강력한 규제로 이용량을 통제하는 중앙집권적 해법이었다. 그러나 정치경제학자 엘리너 오스트롬은 스위스 알프스의 목초지와 일본의 산림, 스페인의 관개 수로 사례를 현장 조사하며 제삼의 가능성을 입증했다.'),
(4, 3, 'PARAGRAPH', '공동체가 공유자원을 파괴하지 않고 수백 년간 유지한 곳에는 공통된 제도적 설계가 있었다. 자원 이용자의 경계가 명확했고, 규칙을 만드는 과정에 당사자들이 직접 참여했으며, 위반 행위를 서로 감시하고 위반 정도에 따라 점진적인 제재를 가하는 장치가 작동하고 있었다. 공유지의 비극은 인간의 이기심 때문에 필연적으로 발생하는 운명이 아니라, 적절한 신뢰와 규칙 설계가 부재할 때 나타나는 제도적 실패에 가깝다.'),

(5, 0, 'HEADING', '다수의 행복인가, 흔들리지 않는 원칙인가'),
(5, 1, 'PARAGRAPH', '브레이크가 고장 난 전차가 선로 위 인부 다섯 명을 향해 달려가고 있다. 당신 옆에는 선로를 바꿀 수 있는 레버가 있지만, 선로를 바꾸면 다른 쪽에 서 있는 인부 한 명이 희생된다. 제러미 벤담과 존 스튜어트 밀로 대표되는 공리주의의 관점에서는 다섯 명의 생명을 구하기 위해 레버를 당기는 것이 더 큰 총효용을 낳으므로 도덕적으로 정당화되기 쉽다.'),
(5, 2, 'PARAGRAPH', '반면 임마누엘 칸트의 의무론은 행위의 결과를 계산하기 전에 그 행위 자체가 보편적인 도덕 법칙이 될 수 있는지 묻는다. 인간은 결코 다른 목적을 위한 수단으로만 취급되어서는 안 되며, 그 자체로 존엄한 목적이라는 정언명령에 따르면 다수를 구한다는 명분으로 무고한 개인을 의도적으로 희생시키는 선택은 쉽게 용납되지 않는다. 자율주행차의 사고 알고리즘부터 팬데믹 시기의 자원 배분까지, 현대 사회의 난제들은 여전히 이 두 윤리 체계의 긴장 위에 놓여 있다.');

-- 5. 초기 검증용 샘플 서재 항목 · 이어 읽기 위치 · 하이라이트/주석 1건 (어제 날짜 기준)
INSERT INTO library_entries (
    id, user_id, article_id, entry_kind, source_url, normalized_url, url_key_hash,
    title, source_author, source_published_at, last_activity_at
)
VALUES (
    1, 1, 2, 'READER', NULL, NULL, NULL,
    '기회비용과 매몰비용: 왜 합리적 인간도 손해를 붙잡는가', NULL, NULL,
    DATE_SUB(NOW(6), INTERVAL 1 DAY)
);

INSERT INTO user_article_states (user_id, article_id, category_id, last_block_id, reading_status, last_read_at)
VALUES (
    1, 2, 1,
    (SELECT id FROM article_blocks WHERE article_id = 2 AND block_order = 2),
    'IN_PROGRESS',
    DATE_SUB(NOW(6), INTERVAL 1 DAY)
);

-- block_order = 2 본문: "반면 매몰비용은..." -> UTF-16 [3, 7) = "매몰비용"
INSERT INTO highlights (
    id, user_id, article_id, block_id, client_key,
    start_offset, end_offset, selected_text, color_code, inline_memo, version, created_at
)
VALUES (
    1, 1, 2,
    (SELECT id FROM article_blocks WHERE article_id = 2 AND block_order = 2),
    '17f84257-6e4f-45ac-9912-f313dd363717',
    3, 7, '매몰비용', 'YELLOW',
    '영화표를 샀을 때도 같은 판단을 했었지. 앞으로 얻을 효용만 따져야 한다.',
    1,
    DATE_SUB(NOW(6), INTERVAL 1 DAY)
);

-- 6. 후속 단계 호환용 기존 샘플 메모 및 활동 로그 유지
INSERT INTO notes (id, user_id, article_id, category_id, note_type, title, content_md, recorded_date)
VALUES (
    1, 1, NULL, 3, 'DIRECT_MEMO',
    '독서 메모: 질문을 먼저 품고 읽는 습관',
    '## 핵심 메모\n\n책을 처음부터 끝까지 수동적으로 읽기보다, 목차를 보고 내가 답을 찾고 싶은 질문 2개를 먼저 적어두면 기억 유지율이 훨씬 높아진다.',
    DATE_SUB(CURDATE(), INTERVAL 1 DAY)
);

INSERT INTO learning_activity_logs (user_id, activity_date, activity_type, target_type, target_id, category_id)
VALUES (1, DATE_SUB(CURDATE(), INTERVAL 1 DAY), 'DIRECT_MEMO_SAVED', 'DIRECT_MEMO', 1, 3);

-- 7. v0.4.0 에디토리얼 심화 본문 및 신규 큐레이션 아티클(6, 7)

-- 1. 아티클 1~4 메타데이터(읽기 시간·핵심 요약·생각 질문) 심화 갱신
UPDATE articles
SET estimated_read_minutes = 11,
    key_takeaways_json = '["물리적 구성 요소의 동일성(물질 연속성)과 구조·기능·역사의 연속성(형태·서사 연속성)은 시간 속에서 서로 분리된다.", "존 로크의 기억 이론은 순환 논증과 기억 단절 반례에 부딪히며, 데릭 파핏은 동일성(all-or-nothing) 대신 심리적 연결성과 연속성의 정도로 문제를 재정의한다.", "폴 리쾨르의 서사적 동일성은 사건의 변화 속에서도 스스로를 해석하고 약속을 지키는 능동적 연속성으로 자아를 설명한다.", "개인·조직·소프트웨어 시스템의 정체성 위기는 부품 교체가 아니라 서사와 핵심 원칙의 단절에서 비롯된다."]',
    reflection_prompts_json = '["오래된 부품으로 재조립한 배와 항해하며 수리한 배 중 어느 쪽에 역사적·법적 소유권을 부여하는 것이 타당할까요?", "순간이동 복사기가 원본을 파괴하고 동일한 기억을 지닌 사본을 화성에 생성한다면, 그것은 여행일까요 아니면 죽음과 탄생일까요?", "5년 전의 나와 지금의 나를 여전히 같은 사람으로 묶어 주는 것은 기억, 신체, 가치관, 혹은 타인과의 약속 중 무엇인가요?"]'
WHERE id = 1;

UPDATE articles
SET estimated_read_minutes = 12,
    key_takeaways_json = '["기회비용은 지불한 회계상 금액이 아니라, 선택으로 인해 포기한 최선의 대안이 주는 총효용이다.", "매몰비용은 이미 회수 불가능하게 소멸한 과거의 지출이며, 합리적 선택은 오직 미래의 한계편익과 미래의 한계비용만 비교해야 한다.", "카너먼과 트버스키의 전망이론에 따르면 같은 크기의 손실이 주는 심리적 고통은 이득이 주는 기쁨의 약 2.25배에 달해, 손실 확정을 미루는 비합리적 고집(몰입 상승)을 낳는다.", "조직 차원에서는 책임 회피(자기 정당화)와 체면, 대리인 문제가 개인의 편향을 구조적으로 증폭한다."]',
    reflection_prompts_json = '["최근 시간이나 비용을 이미 많이 투입했다는 이유만으로 출구 전략을 미루고 있는 프로젝트나 습관이 있나요?", "오늘 아무런 과거 지출이 없는 백지 상태에서 시작한다고 가정해도 같은 선택을 반복할 수 있을까요?", "실패를 인정하는 조직 문화와 사전 중단 기준(Kill Criteria)은 매몰비용 오류를 어떻게 줄일 수 있을까요?"]'
WHERE id = 2;

UPDATE articles
SET estimated_read_minutes = 12,
    key_takeaways_json = '["구텐베르크 인쇄술은 단순한 속도 향상이 아니라, 서로 다른 공간의 독자가 완전히 동일한 텍스트와 각주를 참조해 반박·검증하는 표준화된 지식 생태계를 열었다.", "집단 낭독에서 개인 묵독으로의 전환은 권위자의 구술 해석에서 벗어난 내면적 자아와 위르겐 하버마스가 말한 비판적 공론장의 전제 조건이 되었다.", "알고리즘 피드는 정보 배포의 한계비용을 0으로 낮추었지만, 선형적 논증을 끝까지 따라가는 깊은 주의력(deep attention)을 희소 자원으로 만들었다.", "미디어 전환기는 언제나 지식의 민주화와 확증 편향·극단화의 이중 효과를 동반한다."]',
    reflection_prompts_json = '["종이책의 선형적 텍스트와 링크로 연결된 디지털 글을 읽을 때, 나의 기억 방식과 반론 떠올리는 능력은 어떻게 달라지나요?", "오늘 하루 소비한 정보 가운데 실제로 검증 가능한 근거와 맥락을 끝까지 확인한 비율은 얼마나 되나요?", "공론장이 유지되기 위해 알고리즘 추천 시대에도 반드시 지켜야 할 최소한의 마찰(friction)은 무엇일까요?"]'
WHERE id = 3;

UPDATE articles
SET estimated_read_minutes = 13,
    key_takeaways_json = '["배제성은 낮고 경합성은 높은 공유자원은 개인의 단기적 합리성이 집단의 파국으로 이어지는 죄수의 딜레마(내쉬 균형) 구조를 띤다.", "개릿 하딘이 제시한 사유화·국유화 이분법은 공동체가 축적해 온 규범, 평판, 상호 신뢰의 조정 역량을 과소평가했다.", "엘리너 오스트롬은 전 세계 수백 개의 현장 사례를 분석해 명확한 경계, 참여적 규칙 제정, 상호 감시, 점진적 제재 등 8가지 설계 원리를 도출했다.", "오늘날 공유지의 비극은 목초지가 아니라 대기, 해양, 오픈소스 소프트웨어 생태계, 디지털 주의력에서 더 복잡한 형태로 재현된다."]',
    reflection_prompts_json = '["일상이나 직장, 오픈소스 커뮤니티에서 주인이 불분명해 방치되거나 무임승차가 발생하는 공유자원은 무엇인가요?", "오스트롬의 원칙 중 대규모 익명 디지털 환경(예: 온라인 커뮤니티, 탄소 배출)에 적용하기 가장 어려운 조건은 무엇인가요?", "규칙의 강제(처벌)와 공동체 신뢰(평판)는 어떤 비율로 결합될 때 가장 지속 가능할까요?"]'
WHERE id = 4;

-- 2. 아티클 1 (5개 블록 유지, block_order 3에 '동일하다고' 유지 — 기존 통합 테스트 호환)
UPDATE article_blocks
SET content_text = '끊임없이 교체되는 부품과 변하지 않는 이름'
WHERE article_id = 1 AND block_order = 0;

UPDATE article_blocks
SET content_text = '고대 그리스의 역사가 플루타르코스는 『테세우스전』에서 흥미로운 기록을 남긴다. 미노타우로스를 물리치고 크레타에서 돌아온 영웅 테세우스의 배를 아테네 사람들이 수백 년간 성스럽게 보존했다는 이야기다. 세월이 흐르면서 소금기에 삭은 낡은 참나무 판자는 하나씩 새 판자로 교체되었고, 마침내 원래 항구에 정박했던 초기 목재는 단 한 조각도 남지 않게 되었다. 이때 아테네의 철학자들은 날카로운 딜레마와 마주한다. 물리적 구성 요소가 100% 교체된 이 배는 여전히 테세우스의 배인가, 아니면 같은 이름을 빌려 쓸 뿐인 완전히 다른 배인가.\n\n17세기 철학자 토마스 홉스는 여기에 두 번째 분기를 덧붙였다. 만약 누군가 버려진 옛 판자들을 몰래 수거해 보관해 두었다가 원래의 설계도 그대로 다시 조립해 두 번째 배를 띄웠다면 어떻게 될까. 이제 항구에는 나란히 떠 있는 두 척의 배가 생긴다. 한 척은 수리와 항해의 역사를 끊임없이 이어 온 배(경로 A)이고, 다른 한 척은 처음의 물질을 그대로 되살려 낸 배(경로 B)다. 우리의 직관이 갈라지는 지점이 바로 여기에 있다. 물질적 연속성을 따르는 사람은 재조립된 배를 가리키지만, 기능과 인과적 역사의 연속성을 따르는 사람은 여전히 수리된 배를 진짜라고 부른다.'
WHERE article_id = 1 AND block_order = 1;

UPDATE article_blocks
SET content_text = '현대 분석철학은 이 질문을 유물에서 인간의 자아로 옮겨 온다. 생물학적으로 우리의 몸을 이루는 세포와 분자도 몇 년 주기로 대부분 대사·교체된다. 그럼에도 어제의 나와 오늘의 나를 같은 사람으로 묶어 주는 근거를 두고 철학계는 크게 세 축으로 나뉘어 왔다. 첫째, 신체적 연속성 이론은 동일한 뇌와 유기체의 물리적 지속을 자아의 토대로 본다. 기억을 완전히 잃은 치매 환자도 가족과 법이 같은 인격으로 대우하는 이유가 여기에 있다.\n\n둘째, 존 로크에서 출발한 심리적·기억 연속성 이론은 의식과 기억의 사슬을 핵심으로 삼는다. 그러나 조셉 버틀러는 기억이 이미 자아 동일성을 전제한다는 순환 논증을 지적했고, 토마스 리드는 젊은 장교·중년 장군·노년 은퇴자의 기억 이행성(추이성) 모순을 반례로 들었다. 20세기 철학자 데릭 파핏은 아예 『이유와 인격』에서 순간이동 복사기 사고실험을 통해 충격적인 결론을 내놓았다. 동일성은 있다/없다의 이분법적 문제가 아니라 생존에 중요한 것은 심리적 연결성과 연속성의 정도(Relation R)뿐이라는 것이다.\n\n셋째, 폴 리쾨르가 제안한 서사적 동일성(narrative identity)은 변화하지 않는 고정된 실체(idem)와 달리, 시간 속에서 흔들리면서도 자기 삶을 이야기로 엮고 타인과의 약속을 지키는 능동적 연속성(ipse)을 통해 자아를 파악한다.'
WHERE article_id = 1 AND block_order = 2;

UPDATE article_blocks
SET content_text = '우리가 무엇을 동일하다고 부를 때, 그것은 물질의 불변이 아니라 관계와 연속성, 그리고 지켜 낸 약속에 대한 공동체의 해석일지 모른다.'
WHERE article_id = 1 AND block_order = 3;

UPDATE article_blocks
SET content_text = '이 사고실험은 추상적인 강단 철학에 그치지 않는다. 오늘날 법률과 기업, 소프트웨어 아키텍처는 매일 테세우스의 배 문제를 실제로 판결한다. 100년 된 오케스트라는 창단 멤버가 한 명도 남지 않아도 같은 이름을 유지하며, 수천 번의 리팩토링과 클라우드 이전을 거친 금융 코어 시스템은 초기 코드 한 줄 없이도 동일한 서비스로 계약 책임을 진다.\n\n반면 창립자와 똑같은 제품 라인을 그대로 들고 있어도 핵심 가치와 고객 신뢰의 서사가 붕괴된 조직은 사람들은 더 이상 예전의 그 브랜드로 부르지 않는다. 반대로 우리 개인 역시 10년 전의 취향과 신념을 버린 채 살아가면서도 자신이 여전히 연속된 존재라고 느끼는 이유는, 과거의 실패와 선택을 현재의 이야기로 해석하고 미래의 목표와 연결하는 편집 능력을 행사하기 때문이다. 결국 동일성은 변하지 않는 바위 같은 본질을 찾는 일이 아니라, 무엇을 유지하고 무엇을 의식적으로 교체할지 결정하는 지속적인 설계의 문제다.'
WHERE article_id = 1 AND block_order = 4;

-- 3. 아티클 2 (block_order 2는 반드시 '반면 매몰비용은' 으로 시작 — 기존 highlights.id=1 [3,7)='매몰비용' 호환)
UPDATE article_blocks
SET content_text = '경제학에서 모든 선택에는 눈에 보이지 않는 가격표가 붙는다. 주말 오후 두 시간을 들여 철학 에세이를 읽기로 결정했다면, 그 선택의 진짜 비용은 책값이나 카페 음료값이 아니라 같은 두 시간 동안 누릴 수 있었던 가장 가치 있는 다른 활동—가령 깊은 수면, 운동, 혹은 핵심 업무 준비—즉 기회비용(opportunity cost)이다. 회계학이 현금 유출입 같은 명시적 비용만 집계한다면, 경제학은 포기한 최선의 대안이라는 암묵적 비용까지 포함해 의사결정의 실제 무게를 측정한다.\n\n현명한 판단은 무엇을 얻었는가가 아니라, 그것을 얻기 위해 포기한 가장 아까운 것이 무엇이었는가를 저울 위에 올리는 순간 시작된다.'
WHERE article_id = 2 AND block_order = 1;

UPDATE article_blocks
SET content_text = '반면 매몰비용은 이미 지출되어 어떤 선택을 하더라도 되돌릴 수 없는 비용이다. 재미없는 영화를 보러 영화관에 들어가 삼십 분 만에 지루함을 느꼈다면, 이미 결제한 티켓값은 남아 있든 나가든 돌려받을 수 없다.\n\n경제학적 관점에서 남은 한 시간 반을 어떻게 쓸지는 오직 앞으로 얻을 효용과 앞으로 치를 시간 비용만으로 판단해야 한다. 이미 지불한 15,000원을 아까워하며 지루한 90분을 추가로 버리는 선택은 돈을 되찾아 주는 것이 아니라, 사라진 돈에 소중한 시간 비용까지 이중으로 얹는 손해에 불과하다.'
WHERE article_id = 2 AND block_order = 2;

UPDATE article_blocks
SET content_text = '그러나 현실의 인간은 매몰비용을 교과서처럼 깔끔하게 지우지 못한다. 1985년 할 아키스(Hal Arkes)와 캐서린 블루머(Catherine Blumer)가 오하이오 대학 극장에서 수행한 고전적 실험은 이를 선명하게 증명했다. 시즌권을 정가(15달러)에 구매한 관객은 할인(8달러·13달러)을 받아 구매한 관객보다 시즌 전반기에 훨씬 더 자주 공연장을 찾았다. 같은 공연에서 얻을 미래의 즐거움은 가격과 무관하게 동일했지만, 더 많은 돈을 이미 쓴 집단일수록 지불한 금액의 가치를 회수하려 애썼다.\n\n대니얼 카너먼과 아모스 트버스키의 전망이론(Prospect Theory)은 이 심리를 손실 회피(loss aversion)로 설명한다. 인간은 기준점(reference point)으로부터 10만 원을 얻을 때의 기쁨보다 10만 원을 잃을 때의 고통을 약 2배에서 2.25배 더 크게 느낀다. 따라서 중도에 포기해 손실을 확정 짓는 대신, 본전을 회복할 작은 가능성에 기대어 위험을 감수하며 추가 자원을 투입하게 된다.'
WHERE article_id = 2 AND block_order = 3;

-- 아티클 2 추가 심화 블록 (block_order 4~7)
INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 2, 4, 'HEADING', '왜 조직과 리더는 개인보다 더 강하게 매몰비용에 갇히는가'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 2 AND block_order = 4);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 2, 5, 'PARAGRAPH', '매몰비용 오류는 개인의 심리적 편향에 머물지 않고 조직 차원에서 더욱 거대한 규모로 증폭된다. 행동경영학에서는 이를 몰입 상승(escalation of commitment)이라 부른다. 대규모 IT 프로젝트나 신사업이 시장 검증에 실패하고 있어도, 이를 승인하고 이끌어 온 의사결정자에게 프로젝트 중단은 단순한 자원 손실이 아니라 자신의 판단 오류를 공식적으로 인정하는 평판 리스크로 다가온다.\n\n여기에 조직의 대리인 문제까지 겹친다. 임원이나 부서장 입장에서는 자신의 임기 내에 실패를 확정하기보다 추가 예산을 투입해 결정을 다음 분기로 미루는 것이 개인적으로는 더 합리적일 수 있다. 콩코드 초음속 여객기 개발이 상업성 부재가 명확해진 뒤에도 수십 년간 중단되지 못했던 역사가 이 메커니즘을 상징해, 오늘날 매몰비용 오류는 콩코드의 오류(Concorde Fallacy)로도 불린다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 2 AND block_order = 5);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 2, 6, 'QUOTE', '과거의 지출은 나의 결정이 옳았음을 증명해야 할 부채가 아니라, 이미 수업료로 지불하고 끝난 데이터일 뿐이다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 2 AND block_order = 6);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 2, 7, 'PARAGRAPH', '편향을 의지력만으로 이기기는 어렵다. 그래서 숙련된 투자자와 엔지니어는 감정 대신 사전 규칙(pre-commitment)을 설계한다. 첫째, 프로젝트나 학습을 시작하기 전에 어떤 지표가 일정 기간 미달하면 무조건 중단하거나 방향을 바꿀지 사전 중단 기준(kill criteria)을 문서로 남겨 둔다.\n\n둘째, 의사결정 시점을 오늘로 리셋하는 백지 재선택 테스트를 사용한다. 지금 현금 1억 원과 시간 6개월이 새로 주어졌을 때, 현재 진행 중인 이 일에 똑같이 투자할 것인가를 묻는다. 셋째, 의사결정자와 중단 검토자의 역할을 분리하고, 실패한 가설을 일찍 접은 팀에게도 명확한 학습 보상을 제공하는 조직 문화를 만든다. 매몰비용을 끊어 내는 일은 포기가 아니라, 한정된 시간과 자원을 미래의 가장 가치 있는 기회비용으로 재배치하는 적극적인 선택이다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 2 AND block_order = 7);

-- 4. 아티클 3 (block_order 1에 '인쇄술' 유지 — 기존 동시성 테스트 호환)
UPDATE article_blocks
SET content_text = '인쇄술이 보급되기 전까지 유럽의 책은 극소수의 수도원과 궁정만 소유할 수 있는 희귀한 수공예품이었다. 양피지에 손으로 베껴 쓴 필사본은 복제 비용이 극단적으로 높았을 뿐 아니라, 필사자가 텍스트를 옮길 때마다 오탈자, 주석의 혼입, 의도적 삭제가 누적되었다. 따라서 중세 학문의 핵심 과업은 새로운 가설을 검증하는 일이 아니라 오염되지 않은 원전과 권위자의 구술 해석을 확보하는 데 있었다. 1450년경 구텐베르크의 금속활자 인쇄술은 단순히 책값만 낮춘 사건이 아니다. 역사학자 엘리자베스 아이젠스타인이 『초기 근대 유럽의 인쇄 혁명』에서 강조했듯, 인쇄술은 서로 다른 도시에 사는 수백 명의 학자가 토씨 하나, 쪽수 하나까지 완전히 동일한 텍스트를 펼쳐 놓고 반박하고 교정할 수 있는 표준화와 고정(fixity)의 인프라를 열었다. 과학 혁명이 폭발할 수 있었던 토대에는 관측 결과와 수학 공식을 오차 없이 축적·배포할 수 있는 인쇄 표준이 놓여 있었다.'
WHERE article_id = 3 AND block_order = 1;

UPDATE article_blocks
SET content_text = '책의 대량 복제는 지식을 접하는 신체의 습관과 자아의 구조까지 바꾸어 놓았다. 중세에는 한 사람이 책을 소리 내어 읽고 여럿이 둘러앉아 듣는 공동체적 낭독이 일반적이었지만, 인쇄본이 개인의 서재로 들어오면서 침묵 속에서 홀로 텍스트와 대면하는 묵독(silent reading)이 보편화되었다. 여백에 직접 밑줄을 긋고 반론을 메모하는 경험은 권위자의 해석을 거치지 않고 스스로 판단하는 근대적 개인을 길러냈다. 철학자 위르겐 하버마스는 바로 이 시기 커피하우스와 살롱에서 정기간행물과 팸플릿을 공유하며 벌어진 토론 문화에서 근대적 공론장(public sphere)의 기원을 찾았다. 혈통이나 직위가 아니라 논증의 설득력으로 승부하는 공간이 미디어 기술과 맞물려 탄생한 것이다.'
WHERE article_id = 3 AND block_order = 2;

UPDATE article_blocks
SET content_text = '그러나 인쇄술은 평온한 계몽만 가져오지 않았다. 역사적으로 새로운 정보 기술은 늘 기존 권위를 흔드는 동시에 극단적 선동과 가짜 뉴스의 확산 속도를 함께 끌어올렸다. 16세기 유럽에서 종교 개혁 팸플릿과 함께 마녀사냥 안내서 『마녀의 망치』 역시 베스트셀러로 폭발적으로 인쇄되었고, 100년에 걸친 종교 전쟁은 인쇄물이 증폭시킨 정체성 분열의 그늘이기도 했다. 오늘날의 디지털 플랫폼과 알고리즘 피드 역시 똑같은 이중성을 드러낸다. 정보의 복제·배포 비용이 사실상 0에 수렴하면서 누구나 지식을 발행하고 반박할 수 있게 되었지만, 동시에 체류 시간을 극대화하려는 추천 알고리즘은 차분한 논증보다 분노와 확증 편향을 자극하는 짧은 자극을 우선 노출한다.'
WHERE article_id = 3 AND block_order = 3;

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 3, 4, 'HEADING', '하이퍼링크 시대의 독서와 깊은 주의력의 위기'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 3 AND block_order = 4);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 3, 5, 'PARAGRAPH', '인지과학과 미디어 연구가 주목하는 핵심 변화는 주의력의 형태다. 선형적인 인쇄본은 독자에게 한 번에 한 논증을 끝까지 따라가는 깊은 주의력(deep attention)을 요구하며, 이 과정에서 새로운 정보는 장기 기억의 스키마와 정교하게 연결된다. 반면 끊임없이 알림과 링크가 끼어드는 디지털 환경은 빠른 스캔과 멀티태스킹에 최적화된 과잉 주의력(hyper attention)을 강화한다. 니콜라스 카가 경고했듯, 문제는 우리가 덜 읽는 것이 아니라 다르게 읽는다는 데 있다. 수십 개의 짧은 요약을 건너뛰며 정보를 많이 접한 듯한 유창성 착각(illusion of competence)에 빠지지만, 정작 복잡한 인과관계를 스스로 설명하거나 반론에 맞서 논증을 재구성할 힘은 약해진다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 3 AND block_order = 5);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 3, 6, 'QUOTE', '새로운 미디어가 등장할 때마다 인류는 더 많은 정보를 얻지만, 무엇을 천천히 읽고 깊게 의심할지는 의식적 습관으로 다시 설계해야 한다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 3 AND block_order = 6);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 3, 7, 'PARAGRAPH', '그렇다면 알고리즘 시대에도 개인의 깊은 독서와 건강한 공론장을 유지하는 해법은 무엇일까. 인쇄술의 충격이 지나간 뒤 서지 목록, 인용 규범, 동료 심사(peer review) 같은 사회적 마찰 장치들이 등장해 신뢰를 복원했듯, 현대의 독자 역시 의도적인 마찰(intentional friction)을 설계할 필요가 있다. 추천 피드가 밀어 주는 자극적인 단편을 그대로 소비하기보다 신뢰할 만한 1차 자료와 긴 호흡의 글을 선별해 저장하고, 읽은 문장에 직접 주석과 반론을 덧붙이며, 같은 질문을 다룬 서로 다른 관점의 자료를 병렬로 비교하는 습관이 그것이다. 기술이 정보의 속도를 결정할지언정, 사유의 깊이는 결국 우리가 어떤 읽기 환경을 선택하느냐에 달려 있다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 3 AND block_order = 7);

-- 5. 아티클 4 심화 갱신
UPDATE article_blocks
SET content_text = '누구나 울타리 없이 소를 풀어 풀을 뜯길 수 있는 마을 공동 목초지를 떠올려 보자. 목동 한 사람이 소를 한 마리 더 늘릴 때 얻는 우유와 고기 수익(+1)은 온전히 자신의 몫으로 귀속되지만, 풀이 깎여 나가고 토양이 황폐해지는 피해(-1)는 마을 전체 목동에게 균등하게 분산된다. 모든 목동이 다른 사람의 선택과 무관하게 자신에게 이득이 되는 계산을 따라 소를 늘리다 보면, 결국 목초지의 회복력을 넘어선 순간 공동의 터전이 붕괴하고 모두가 파국을 맞는다. 1968년 생태학자 개릿 하딘(Garrett Hardin)이 『사이언스』지에 발표한 이 사고실험이 바로 공유지의 비극(Tragedy of the Commons)이다. 게임이론으로 옮기면 이는 죄수의 딜레마와 동형이다. 모두가 자원을 아끼면 파레토 최적에 도달하지만, 개별 플레이어의 지배전략은 무임승차와 남획이기 때문에 안정 균형인 내쉬 균형이 항상 집단적 비극에 고착된다.'
WHERE article_id = 4 AND block_order = 1;

UPDATE article_blocks
SET content_text = '경제학은 재화를 배제성(대가를 지불하지 않은 사람을 막을 수 있는가)과 경합성(한 사람의 소비가 다른 사람의 소비 가능성을 줄이는가)이라는 두 축으로 나눈다. 국방이나 가로등처럼 배제성과 경합성이 모두 낮은 공공재와 달리, 지하수·연안 어장·지구 대기·마을 목초지 같은 공유자원(common-pool resources)은 누군가를 이용에서 배제하기는 어렵지만 내가 쓰는 만큼 남의 몫이 줄어든다. 하딘과 전통 경제학은 이 문제를 해결할 수 있는 처방이 단 두 가지뿐이라고 단정했다. 자원을 쪼개 개인 소유권을 부여하고 시장 가격에 맡기는 사유화(privatization), 혹은 국가라는 외부 권력이 강력한 규제와 처벌로 이용량을 통제하는 중앙집권적 국유화였다.'
WHERE article_id = 4 AND block_order = 2;

UPDATE article_blocks
SET content_text = '그러나 2009년 노벨경제학상을 수상한 정치경제학자 엘리너 오스트롬(Elinor Ostrom)은 하딘의 비극론이 실제 현실을 지나치게 단순화했다고 반박했다. 하딘의 목동들은 서로 한마디도 대화하지 못하고 규칙도 바꿀 수 없는 고립된 개인으로 가정되어 있었다. 오스트롬은 스위스 알프스의 고산 목초지, 일본의 공유 산림, 스페인 발렌시아의 관개 수로, 필리핀의 공동 농업 조합 등 수백 년간 붕괴하지 않고 유지된 현장 사례들을 비교 분석해 제3의 길을 입증했다. 국가도 시장도 아닌 당사자 공동체가 자율적 제도(self-governing institutions)를 설계함으로써 공유자원을 지속 가능하게 관리할 수 있었던 것이다. 오스트롬이 도출한 8가지 설계 원리 가운데 핵심은 명확한 이용 경계, 현장 조건에 맞춘 자율 규칙과 참여적 의사결정, 이용자 간의 상호 감시, 그리고 사소한 실수와 반복적 악의를 구분하는 점진적 제재(graduated sanctions)였다.'
WHERE article_id = 4 AND block_order = 3;

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 4, 4, 'HEADING', '현대 사회의 새로운 공유지: 탄소, 오픈소스, 그리고 디지털 주의력'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 4 AND block_order = 4);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 4, 5, 'PARAGRAPH', '오늘날 공유지의 비극은 풀밭이 아니라 훨씬 눈에 보이지 않는 영역에서 더 거대한 스케일로 전개된다. 지구 대기와 탄소 배출 공간, 항생제 내성, 우주 저궤도 쓰레기는 국경을 초월하기 때문에 이용자의 경계 설정과 위반 감시 자체가 극도로 어렵다. 소프트웨어 업계에도 닮은 구조가 존재한다. 전 세계 기업의 핵심 인프라를 떠받치는 수많은 오픈소스 라이브러리는 누구나 자유롭게 가져다 쓰지만, 유지보수와 보안 패치의 비용은 소수의 메인테이너 개인에게 떠넘겨진다. 로그포제이(Log4j) 취약점 사태가 드러낸 것은 기술적 결함 이전에 유지보수 인센티브의 실패, 즉 디지털 공유지의 비극이었다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 4 AND block_order = 5);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 4, 6, 'QUOTE', '인간의 이기심이 비극을 낳는 것이 아니라, 타인의 신뢰를 확인하고 규칙을 조정할 수 있는 제도의 부재가 비극을 낳는다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 4 AND block_order = 6);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 4, 7, 'PARAGRAPH', '오스트롬의 통찰은 규모의 문제를 어떻게 다룰 것인가로 이어진다. 소규모 마을 공동체와 달리 수억 명이 얽힌 글로벌 문제에서는 단일 규칙으로 모든 것을 통제할 수 없다. 그래서 오스트롬은 다층적 거버넌스(polycentric governance)를 강조한다. 지역, 국가, 국제 협약, 기업 스폰서십이 서로 겹치는 여러 층위에서 각자의 자율성과 상호 책임을 나눠 가질 때 시스템은 더 회복탄력적으로 작동한다. 결국 공유지를 지키는 가장 정교한 기술은 완벽한 통제 장치나 무조건적 선의가 아니라, 참여자가 규칙을 공정하다고 신뢰하고 함께 수정해 나갈 수 있는 투명한 거버넌스 설계다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 4 AND block_order = 7);

-- 6. 신규 아티클 6 (심리학 — 확증 편향과 베이즈적 사고, 과거 발행일로 featuredArticle=1 유지)
INSERT IGNORE INTO articles (
    id, title, subtitle, default_category_name, source_type, status, publish_date,
    estimated_read_minutes, key_takeaways_json, reflection_prompts_json, related_resources_json
)
VALUES (
    6,
    '확증 편향과 베이즈적 사고: 똑똑한 사람도 왜 자신의 가설에 갇히는가',
    '증거를 모을수록 더 편향되는 역설과 확률적 신념 갱신의 기술',
    '심리학', 'CURATED', 'PUBLISHED', DATE_SUB(CURDATE(), INTERVAL 4 DAY), 10,
    '["확증 편향은 정보를 단순히 무시하는 현상이 아니라, 기존 가설을 지지하는 증거는 낮은 문턱으로 수용하고 반대 증거에는 극도로 엄격한 기준을 적용하는 비대칭적 검증이다.", "높은 지능은 편향을 자동으로 제거하지 않고, 오히려 자신의 결론을 더 정교하게 방어하는 동기화된 추론(motivated reasoning)의 무기가 되기 쉽다.", "베이즈적 사고는 결론을 참/거짓의 이분법이 아니라 확률의 스펙트럼으로 다루며, 새로운 증거의 우도비(likelihood ratio)만큼만 신념을 갱신한다.", "기저율(base rate)을 무시한 채 생생한 단일 사례에 끌리는 오류를 막는 가장 확실한 방법은 반증 가능한 예측을 미리 적어 두는 것이다."]',
    '["최근 어떤 사안에 대해 결론을 먼저 정해 둔 뒤, 내 생각과 일치하는 기사나 댓글만 유독 설득력 있게 느꼈던 적이 있나요?", "내가 지금 굳게 믿고 있는 가설 하나를 골랐을 때, 그것이 틀렸음을 입증할 구체적 반증 증거는 무엇인가요?", "중요한 판단을 내릴 때 확신의 정도를 퍼센트(예: 65%)로 표현하는 습관은 사고방식을 어떻게 바꿀까요?"]',
    '[{"type":"BOOK","title":"신호와 소음 (The Signal and the Noise)","url":null,"author":"네이트 실버","reason":"정치·경제·기상 예측 현장에서 베이즈적 사고가 어떻게 과신을 줄이고 정확도를 높이는지 실증한 책"},{"type":"EXPERT_ARTICLE","title":"Confirmation Bias: A Ubiquitous Phenomenon in Many Guises (Nickerson, 1998)","url":"https://doi.org/10.1037/1089-2680.2.2.175","author":"Raymond S. Nickerson","reason":"인지심리학에서 확증 편향의 다양한 작동 방식을 종합 정리한 고전 리뷰 논문"},{"type":"BOOK","title":"스카우트 마인드셋","url":null,"author":"줄리아 갈레프","reason":"결론을 방어하는 병사 마인드셋과 진실을 탐색하는 정찰병 마인드셋을 명쾌하게 대비한 책"}]'
);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 6, 0, 'HEADING', '왜 증거를 더 찾아볼수록 우리는 더 확신하게 되는가'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 6 AND block_order = 0);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 6, 1, 'PARAGRAPH', '우리는 흔히 편향을 정보 부족의 문제로 오해한다. 관련 논문과 데이터를 충분히 찾아 읽으면 자연스럽게 진실에 수렴할 것이라 기대한다. 그러나 인지심리학의 가장 불편한 발견 가운데 하나는, 더 많은 정보를 수집하고 더 높은 분석력을 동원할수록 오히려 사람들이 처음 품었던 신념에 더욱 강하게 고착되는 경우가 많다는 사실이다. 1960년대 피터 웨이슨(Peter Wason)의 2-4-6 규칙 실험은 이 현상을 간결하게 포착했다. 피험자들은 숫자 배열에 숨은 규칙을 찾기 위해 자신이 떠올린 가설(예: 2씩 증가하는 짝수)에 들어맞는 사례만 반복해서 테스트했고, 그 가설을 깨뜨릴 수 있는 반례를 시도하는 데는 놀라울 만큼 인색했다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 6 AND block_order = 1);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 6, 2, 'PARAGRAPH', '실생활에서 확증 편향(confirmation bias)은 훨씬 은밀하게 작동한다. 그것은 반대 증거를 눈앞에서 아예 지워 버리는 행위가 아니라, 증거를 심사하는 문턱의 높이를 비대칭적으로 조절하는 습관이다. 내 생각과 부합하는 소식을 접하면 우리는 “그럴 수 있을까?”라고 묻는 대신 곧바로 수용한다. 반면 내 결론을 흔드는 연구나 데이터를 마주하면 “표본이 너무 작지 않나?”, “방법론에 편향이 있겠지”라며 온갖 날카로운 반론을 총동원한다. 심리학자 지바 쿤다(Ziva Kunda)는 이를 동기화된 추론(motivated reasoning)이라 불렀다. 정치가나 전문가, 똑똑한 엔지니어처럼 논리적 도구가 풍부한 사람일수록 이 함정에 더 깊이 빠질 수 있는데, 자신의 결론을 정당화하는 그럴듯한 반론을 남들보다 훨씬 유창하게 지어낼 수 있기 때문이다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 6 AND block_order = 2);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 6, 3, 'HEADING', '정찰병의 도구: 베이즈 정리로 신념을 점진적으로 갱신하기'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 6 AND block_order = 3);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 6, 4, 'PARAGRAPH', '확신에 찬 병사(soldier) 마인드셋의 대안으로 줄리아 갈레프는 지형을 사실 그대로 파악하려는 정찰병(scout) 마인드셋을 제안한다. 정찰병의 가장 강력한 수학적 직관이 바로 베이즈적 사고(Bayesian thinking)다. 베이즈 정리는 복잡해 보이지만 핵심 질문은 단 세 가지다. 첫째, 새로운 증거를 보기 전 이 가설의 사전 확률(prior)과 현실의 기저율(base rate)은 얼마인가. 둘째, 가설이 참일 때 이 증거가 관측될 가능성과 가설이 거짓일 때 이 증거가 관측될 가능성의 비율, 즉 우도비(likelihood ratio)는 얼마나 큰가. 셋째, 이 증거를 반영해 믿음을 얼마나 조금 더 올리거나 내릴 것인가.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 6 AND block_order = 4);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 6, 5, 'QUOTE', '좋은 판단자는 남보다 자주 정답을 맞히는 사람이 아니라, 틀렸다는 신호 앞에서 가장 빠르고 정직하게 확률을 수정하는 사람이다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 6 AND block_order = 5);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 6, 6, 'PARAGRAPH', '기저율 무시(base rate neglect)가 얼마나 위험한지 간단한 의학 예시로 확인해 보자. 발병률이 1,000명 중 1명(0.1%)인 희귀 질환을 99% 정확도(위양성률 1%)로 진단하는 검사가 있다고 하자. 양성 판정을 받은 사람이 실제로 환자일 확률은 직관적으로 99%처럼 보이지만, 실제로는 1,000명 중 진짜 환자 1명과 건강한데 양성으로 오진된 약 10명을 합친 11명 가운데 1명, 즉 약 9%에 불과하다. 눈에 띄는 단일 신호(양성 결과)에 압도되어 전체 배경 확률(0.1%)을 지워 버리는 순간, 똑똑한 전문가조차 극단적 오판에 빠진다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 6 AND block_order = 6);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 6, 7, 'HEADING', '일상과 의사결정에 적용하는 반증 훈련'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 6 AND block_order = 7);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 6, 8, 'PARAGRAPH', '베이즈적 사고는 공식을 암기하는 일이 아니라 사고의 겸손함을 구조화하는 훈련이다. 어떤 주장을 접했을 때 0%와 100% 대신 70%나 30% 같은 확률로 적는 것만으로도 반대 증거를 받아들일 여지가 생긴다. 또한 결정 전에 “만약 6개월 뒤 내 예측이 완전히 틀렸다면, 가장 그럴듯한 원인은 무엇일까?”를 미리 적는 사전 부검(pre-mortem)과, 내 가설에 가장 설득력 있는 반대 버전을 직접 정리하는 스틸매닝(steelmanning)을 실천해 보자. 생각을 바꾼다는 것은 지적인 패배가 아니라, 현실이라는 지도 위에 내 좌표를 더 정밀하게 보정하는 업데이트 과정이다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 6 AND block_order = 8);

-- 7. 신규 아티클 7 (국제관계 — 투키디데스의 함정과 국제질서의 전환)
INSERT IGNORE INTO articles (
    id, title, subtitle, default_category_name, source_type, status, publish_date,
    estimated_read_minutes, key_takeaways_json, reflection_prompts_json, related_resources_json
)
VALUES (
    7,
    '투키디데스의 함정과 세력 전이: 왜 패권국과 부상국은 충돌하기 쉬운가',
    '아테네와 스파르타의 공포에서 냉전의 억제까지, 국제질서 전환기의 구조적 딜레마',
    '국제관계', 'CURATED', 'PUBLISHED', DATE_SUB(CURDATE(), INTERVAL 5 DAY), 11,
    '["투키디데스의 함정은 개인 지도자의 악의가 아니라, 부상하는 강대국과 이를 경계하는 기존 패권국 사이에서 증폭되는 구조적 공포와 안보 딜레마를 가리킨다.", "그레이엄 앨리슨의 역사 사례 연구에서는 16차례 세력 전이 중 12차례가 전쟁으로 귀결되었지만, 반론 역시 표본 선택 편향과 행위자의 자율성을 지적한다.", "제1차 세계대전의 동맹 연쇄와 냉전기의 핵 억제·소통 핫라인은 구조가 같아도 제도와 신호 설계에 따라 결과가 극적으로 갈림을 보여 준다.", "안보 딜레마를 완화하는 핵심은 상대를 믿는 것이 아니라, 의도를 검증 가능한 신호와 위기 관리 채널로 제도화하는 데 있다."]',
    '["상대국의 방어적 조치가 나에게는 공격적 위협으로 인식될 때, 양측의 오판을 줄이는 현실적 장치는 무엇일까요?", "구조적 힘의 균형(현실주의)과 지도자·국내 정치·경제적 상호의존(자유주의) 중 국제질서의 평화를 설명하는 더 강력한 변수는 무엇이라고 보나요?", "전쟁 없이 세력 전이에 성공한 영·미 관계나 냉전 사례에서 현대 국제질서가 빌려 올 수 있는 제도적 교훈은 무엇일까요?"]',
    '[{"type":"BOOK","title":"예정된 전쟁 (Destined for War)","url":null,"author":"그레이엄 앨리슨","reason":"지난 500년간 16개 세력 전이 사례를 분석해 미·중 경쟁의 구조적 위험을 정식화한 책"},{"type":"EXPERT_ARTICLE","title":"The Thucydides Trap: Are the U.S. and China Headed for War?","url":"https://www.theatlantic.com/international/archive/2015/09/united-states-china-war-thucydides-trap/406756/","author":"Graham Allison","reason":"투키디데스의 함정 개념과 역사적 사례 요약을 압축해 다룬 대표 에세이"},{"type":"BOOK","title":"국제정치이론의 핵심 쟁점","url":null,"author":"케네스 월츠 외","reason":"구조적 현실주의와 안보 딜레마 개념을 원전 수준에서 깊게 이해할 수 있는 고전"}]'
);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 7, 0, 'HEADING', '2,400년 전 아테네와 스파르타가 남긴 구조적 질문'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 7 AND block_order = 0);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 7, 1, 'PARAGRAPH', '기원전 5세기 고대 그리스 역사가 투키디데스는 펠로폰네소스 전쟁의 원인을 수많은 외교적 마찰이나 동맹 분쟁이 아닌 단 한 문장으로 요약했다. “전쟁을 불가피하게 만든 것은 아테네의 부상과, 그로 인해 스파르타가 느낀 공포였다.” 하버드대 정치학자 그레이엄 앨리슨(Graham Allison)은 이를 투키디데스의 함정(Thucydides Trap)이라 명명하며 지난 500년간 기존 패권국과 급부상하는 도전국이 맞붙었던 16개 사례를 추적했다. 놀랍게도 그중 12번이 전면전으로 폭발했고, 전쟁 없이 질서를 재편한 경우는 단 4번뿐이었다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 7 AND block_order = 1);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 7, 2, 'PARAGRAPH', '이 현상의 배후에는 국제정치학의 핵심 개념인 안보 딜레마(security dilemma)가 자리한다. 국내 사회에는 계약을 강제하고 폭력을 독점하는 국가(리바이어던)가 존재하지만, 국제 사회는 최상위 정부가 없는 무정부 상태(anarchy)다. 따라서 어떤 국가도 상대국의 현재 평화적 의도가 10년 뒤에도 유지될 것이라고 보장받을 수 없다. 기존 패권국이 방어 목적으로 동맹을 강화하고 해군력을 증강하면, 부상국은 이를 자신을 봉쇄하려는 공격적 준비로 해석해 군비 확장에 나선다. 선의와 방어적 동기에서 출발한 조치가 오히려 상호 공포와 군비 경쟁을 증폭시키며, 결국 사소한 국지적 불씨마저 전면전으로 번지는 위험한 교차점이 형성된다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 7 AND block_order = 2);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 7, 3, 'HEADING', '함정은 숙명인가: 1차 대전의 실패와 냉전의 회피'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 7 AND block_order = 3);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 7, 4, 'PARAGRAPH', '그러나 역사학계와 국제정치학 내부에서는 투키디데스의 함정이 지나친 결정론이라는 비판도 적지 않다. 첫째, 16개 사례의 선정 기준 자체가 전쟁이 발생한 사건을 사후적으로 묶어 낸 표본 편향을 안고 있을 수 있다. 둘째, 경제적 상호의존도가 전례 없이 높은 현대와 과거의 영토 제국 경쟁을 단순 등치하기 어렵다. 실제로 같은 구조적 긴장 속에서도 결과가 극적으로 갈린 사례는 결정적 단서를 제공한다. 1914년 제1차 세계대전 직전, 영국과 독일은 사상 최대 수준의 교역 파트너였지만 경직된 동맹 약속과 빠른 동원 계획(슐리펜 계획)이라는 시간 압박 속에서 사라예보의 한 총성이 유럽 전체를 집어삼켰다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 7 AND block_order = 4);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 7, 5, 'QUOTE', '구조는 충돌의 압력을 높이지만, 방아쇠를 당기지 못하게 막는 안전장치는 결국 인간이 설계한 제도와 위기 관리의 몫이다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 7 AND block_order = 5);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 7, 6, 'PARAGRAPH', '반면 20세기 후반 미국과 소련의 냉전은 전쟁 없는 관리가 가능함을 보여 준 반례다. 양측은 이념·군사·우주 전반에서 극한으로 대립했고 쿠바 미사일 위기처럼 핵전쟁 직전까지 치달았지만, 상호확증파괴(MAD)라는 냉혹한 비용 계산과 더불어 직통전화(핫라인), 전략무기제한협상(SALT), 투명한 군사 검증 체계를 제도화해 오판에 의한 우발적 확전을 억제했다. 더 앞서 20세기 초 영국이 부상하는 미국에 서반구의 패권을 점진적으로 이양한 사례는 공통된 규범과 국내 여론, 그리고 유연한 외교적 타협이 세력 전이의 충돌 에너지를 흡수할 수 있음을 시사한다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 7 AND block_order = 6);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 7, 7, 'HEADING', '복잡한 국제질서를 읽는 다층적 렌즈'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 7 AND block_order = 7);

INSERT INTO article_blocks (article_id, block_order, block_type, content_text)
SELECT 7, 8, 'PARAGRAPH', '오늘날 미·중 기술 패권 경쟁이나 지역 분쟁 뉴스를 읽을 때, 우리는 흔히 “어느 한쪽이 나빠서” 혹은 “운명적으로 전쟁이 날 수밖에 없다”는 양극단의 서사에 끌리기 쉽다. 그러나 투키디데스의 함정은 예언서가 아니라 경고등이다. 국력 변화라는 거대한 현실주의적 압력을 직시하되, 동시에 무역·기후·공급망의 상호의존(자유주의), 지도자의 국내 정치적 압박, 상대의 위협 인식을 낮추는 신호 설계(구성주의와 제도)를 함께 겹쳐 볼 때 비로소 국제정치의 입체적인 윤곽이 드러난다. 공포가 전략을 압도하는 순간 역사는 반복되지만, 구조의 위험을 명확히 인식하고 안전핀을 설계하는 순간 선택지는 다시 열린다.'
WHERE NOT EXISTS (SELECT 1 FROM article_blocks WHERE article_id = 7 AND block_order = 8);
