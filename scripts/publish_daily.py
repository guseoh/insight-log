#!/usr/bin/env python3
"""
InsightLog 데일리 큐레이션 글 자동 발행 및 daily/ 폴더 일괄 동기화 CLI (Codex · Dots 연동용).

사용 예시:
  # 1) 최근 하이라이트·노트 기반 개인화 프롬프트 컨텍스트 출력
  python scripts/publish_daily.py --context

  # 2) Dots 마크다운(.md) 또는 JSON(.json) 단건 발행
  python scripts/publish_daily.py --file daily/2026-12-25.md --check-links
  python scripts/publish_daily.py --file daily_article.json --status DRAFT --check-links

  # 3) GitHub daily/ 폴더 내 모든 새 칼럼(.md/.json) 일괄 동기화 (이미 등록된 발행일은 자동 건너뜀)
  python scripts/publish_daily.py --sync-dir daily --check-links

  # 4) 초안 승인(발행 전환)
  python scripts/publish_daily.py --publish-id 8
"""

import argparse
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

KST = timezone(timedelta(hours=9))
SLUG_CATEGORY_MAP = {
    "philosophy": "철학",
    "psychology": "심리학",
    "economics": "경제",
    "economy": "경제",
    "humanities": "인문학",
    "politics": "정치와 정부",
    "science": "과학",
    "history": "역사",
    "tech": "기술",
    "technology": "기술",
    "art": "예술",
    "sociology": "사회학",
    "literature": "문학",
    "international": "국제관계",
}
TRACKING_PARAMS = {
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "fbclid",
    "gclid",
}


def http_json(url: str, method: str = "GET", payload: dict | None = None, timeout: int = 15):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8") if payload is not None else None
    headers = {"Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read().decode("utf-8")
            return resp.status, json.loads(body) if body else None
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        try:
            return err.code, json.loads(raw)
        except Exception:
            return err.code, {"message": raw}


def clean_tracking_url(raw_url: str) -> str | None:
    try:
        parsed = urllib.parse.urlsplit(raw_url.strip())
        if parsed.scheme not in ("http", "https") or not parsed.hostname:
            return None
        host = parsed.hostname.lower()
        if host in ("example.com", "example.tistory.com") or host.endswith(".example.com"):
            return None
        query_items = [
            (k, v)
            for k, v in urllib.parse.parse_qsl(parsed.query, keep_blank_values=True)
            if k.lower() not in TRACKING_PARAMS
        ]
        cleaned_query = urllib.parse.urlencode(query_items)
        return urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, parsed.path, cleaned_query, parsed.fragment))
    except Exception:
        return None


def parse_date_from_text(text: str, fallback_date: str) -> str | None:
    m = re.search(r"(\d{4})-(\d{1,2})-(\d{1,2})", text)
    if m:
        return f"{m.group(1)}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
    m = re.search(r"(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일", text)
    if m:
        return f"{m.group(1)}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
    m = re.search(r"(\d{1,2})월\s*(\d{1,2})일", text)
    if m:
        return f"{fallback_date[:4]}-{int(m.group(1)):02d}-{int(m.group(2)):02d}"
    return None


def parse_category_from_filename(filename_hint: str) -> str | None:
    m = re.match(r"^\d{4}-\d{1,2}-\d{1,2}-([a-zA-Z0-9_-]+)\.(?:md|json)$", filename_hint.strip())
    if not m:
        return None
    slug = m.group(1).lower()
    return SLUG_CATEGORY_MAP.get(slug, slug)


def parse_dots_markdown(raw_text: str, filename_hint: str = "") -> dict:
    fallback_date = datetime.now(KST).strftime("%Y-%m-%d")
    hint_date = parse_date_from_text(filename_hint, fallback_date)
    if hint_date:
        fallback_date = hint_date
    hint_category = parse_category_from_filename(filename_hint)

    lines = [line.strip() for line in raw_text.replace("\r\n", "\n").split("\n") if line.strip()]
    if len(lines) < 2:
        raise ValueError("Dots 칼럼 본문이 너무 짧습니다.")

    cursor = 0
    publish_date = fallback_date
    if re.match(r"^(?:매일\s*읽는|데일리|오늘의).*?(?:\d{1,2}월\s*\d{1,2}일|\d{4}-\d{2}-\d{2})", lines[0]):
        extracted = parse_date_from_text(lines[0], fallback_date)
        if extracted:
            publish_date = extracted
        cursor = 1

    title = re.sub(r"^#{1,3}\s*", "", lines[cursor]).strip()[:200]
    cursor += 1

    blocks: list[dict] = []
    categories: list[str] = []
    key_takeaways: list[str] = []
    related_resources: list[dict] = []
    subtitle: str | None = None
    in_references = False
    in_conclusion = False

    for line in lines[cursor:]:
        if re.match(r"^(?:#{1,3}\s*)?(?:같이\s*읽을\s*자료|참고\s*자료|더\s*읽을\s*자료)\s*$", line):
            if in_conclusion and blocks and blocks[-1]["blockType"] == "PARAGRAPH" and len(blocks[-1]["contentText"]) <= 180:
                blocks[-1]["blockType"] = "QUOTE"
            in_references = True
            in_conclusion = False
            continue

        if in_references:
            ref_m = re.match(r"^(?:[-*]\s*)?\[([^\]]+)\]\((https?://[^)]+)\)\s*[:：-]?\s*(.*)$", line)
            if ref_m:
                related_resources.append({
                    "type": "EXPERT_ARTICLE",
                    "title": ref_m.group(1).strip(),
                    "url": clean_tracking_url(ref_m.group(2)),
                    "author": None,
                    "reason": ref_m.group(3).strip() or "함께 읽어볼 참고 자료",
                })
            continue

        if re.match(r"^(?:#{1,3}\s*)?(?:마무리|결론|맺으며)\s*$", line):
            in_conclusion = True
            blocks.append({"blockType": "HEADING", "contentText": re.sub(r"^#{1,3}\s*", "", line).strip()})
            continue

        sec_m = re.match(r"^(?:#{1,3}\s*)?\d+\.\s*([^|]+)\|\s*(.+)$", line)
        if sec_m:
            cat = sec_m.group(1).strip()
            heading = sec_m.group(2).strip()
            if cat and cat not in categories:
                categories.append(cat)
            key_takeaways.append(heading)
            blocks.append({"blockType": "HEADING", "contentText": f"{cat} · {heading}"})
            continue

        md_h = re.match(r"^#{1,3}\s+(.+)$", line)
        if md_h:
            blocks.append({"blockType": "HEADING", "contentText": md_h.group(1).strip()})
            continue

        md_img = re.match(r"^!\[([^\]]*)\]\((https?://[^)]+)\)$", line)
        if md_img:
            cleaned_img_url = clean_tracking_url(md_img.group(2))
            if cleaned_img_url:
                blocks.append({
                    "blockType": "IMAGE",
                    "contentText": f"![{md_img.group(1).strip()}]({cleaned_img_url})",
                })
            continue

        cleaned = re.sub(r"\s*\[([^\]]+)\]\((https?://[^)]+)\)", "", line)
        cleaned = re.sub(r"\*\*([^*]+)\*\*", r"\1", cleaned).strip()
        if not cleaned:
            continue
        if subtitle is None and not blocks:
            subtitle = cleaned[:280]
        blocks.append({"blockType": "PARAGRAPH", "contentText": cleaned})

    if in_conclusion and blocks and blocks[-1]["blockType"] == "PARAGRAPH" and len(blocks[-1]["contentText"]) <= 180:
        blocks[-1]["blockType"] = "QUOTE"

    if not blocks:
        raise ValueError("파싱된 본문 블록이 없습니다.")

    if hint_category:
        default_category = hint_category[:50]
    elif not categories:
        default_category = "교양"
    elif len(categories) == 1:
        default_category = categories[0][:50]
    else:
        default_category = f"{categories[0]} · {categories[1]}"[:50]

    return {
        "title": title,
        "subtitle": subtitle,
        "defaultCategoryName": default_category,
        "status": "PUBLISHED",
        "publishDate": publish_date,
        "blocks": blocks,
        "keyTakeaways": key_takeaways[:6],
        "reflectionPrompts": [
            f"‘{title}’에서 오늘 가장 새롭게 다가온 관점은 무엇인가요?",
            "이 글의 개념을 최근 나의 판단이나 경험에 대입해 본다면 어떤 장면이 떠오르나요?",
        ],
        "relatedResources": related_resources,
    }


def load_article_payload(file_path: Path | None, raw_stdin: str | None = None) -> dict:
    if file_path is not None:
        text = file_path.read_text(encoding="utf-8")
        if file_path.suffix.lower() == ".json":
            return json.loads(text)
        return parse_dots_markdown(text, filename_hint=file_path.name)
    text = raw_stdin or ""
    stripped = text.lstrip()
    if stripped.startswith("{"):
        return json.loads(text)
    return parse_dots_markdown(text)


def print_context(api_base: str) -> int:
    _, passages = http_json(f"{api_base}/api/v1/archive/passages")
    _, notes = http_json(f"{api_base}/api/v1/notes")
    _, articles = http_json(f"{api_base}/api/v1/articles")

    context = {
        "existingTitles": [a.get("title") for a in (articles or [])[:20]],
        "recentHighlights": [
            {"articleTitle": p.get("articleTitle"), "selectedText": p.get("selectedText"), "memo": p.get("inlineMemo")}
            for p in (passages or [])[:10]
        ],
        "recentNotes": [
            {"title": n.get("title"), "category": n.get("categoryName"), "snippet": (n.get("contentMd") or "")[:180]}
            for n in (notes or [])[:5]
        ],
    }
    print(json.dumps(context, ensure_ascii=False, indent=2))
    return 0


def verify_links(payload: dict) -> list[str]:
    errors: list[str] = []
    for res in payload.get("relatedResources") or []:
        url = (res or {}).get("url")
        if not url:
            continue
        req = urllib.request.Request(url, headers={"User-Agent": "InsightLogLinkCheck/1.0"}, method="HEAD")
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status >= 400:
                    errors.append(f"{url} -> HTTP {resp.status}")
        except urllib.error.HTTPError as err:
            if err.code == 405:
                try:
                    get_req = urllib.request.Request(url, headers={"User-Agent": "InsightLogLinkCheck/1.0"}, method="GET")
                    with urllib.request.urlopen(get_req, timeout=10) as resp:
                        if resp.status >= 400:
                            errors.append(f"{url} -> HTTP {resp.status}")
                except Exception as inner:
                    errors.append(f"{url} -> {inner}")
            else:
                errors.append(f"{url} -> HTTP {err.code}")
        except Exception as exc:
            errors.append(f"{url} -> {exc}")
    return errors


def sync_directory(api_base: str, dir_path: Path, status_override: str | None, check_links: bool) -> int:
    if not dir_path.exists() or not dir_path.is_dir():
        print(f"동기화 폴더가 없습니다: {dir_path}", file=sys.stderr)
        return 1

    files = sorted(
        p for p in dir_path.iterdir()
        if p.is_file() and p.suffix.lower() in (".md", ".json") and p.name.lower() != "readme.md"
    )
    if not files:
        print(f"동기화할 데일리 칼럼 파일이 없습니다: {dir_path}")
        return 0

    summary = {"published": 0, "skipped": 0, "failed": 0}
    for file_path in files:
        try:
            payload = load_article_payload(file_path)
            if status_override:
                payload["status"] = status_override
            if check_links:
                link_errors = verify_links(payload)
                if link_errors:
                    print(f"[FAIL-LINKS] {file_path.name}: {link_errors}", file=sys.stderr)
                    summary["failed"] += 1
                    continue
            code, body = http_json(f"{api_base}/api/v1/admin/articles", method="POST", payload=payload)
            if 200 <= code < 300:
                print(f"[PUBLISHED] {file_path.name} -> id={body.get('id')} ({payload['publishDate']} · {payload['defaultCategoryName']})")
                summary["published"] += 1
            elif code == 409 and (body or {}).get("code") == "ARTICLE_PUBLISH_DATE_DUPLICATE":
                print(f"[SKIPPED]   {file_path.name} ({payload['publishDate']} · {payload['defaultCategoryName']} 이미 등록됨)")
                summary["skipped"] += 1
            else:
                print(f"[FAILED]    {file_path.name} -> HTTP {code}: {body}", file=sys.stderr)
                summary["failed"] += 1
        except Exception as exc:
            print(f"[ERROR]     {file_path.name}: {exc}", file=sys.stderr)
            summary["failed"] += 1

    print(json.dumps(summary, ensure_ascii=False))
    return 0 if summary["failed"] == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser(description="InsightLog 데일리 큐레이션 글 자동 발행 및 daily/ 동기화 CLI")
    parser.add_argument("--api", default="http://localhost:8080", help="백엔드 API Base URL")
    parser.add_argument("--context", action="store_true", help="Dots/Codex 개인화 리서치용 최근 독서 컨텍스트 출력")
    parser.add_argument("--file", help="발행할 Dots 마크다운(.md) 또는 JSON(.json) 파일 경로 (생략 시 stdin)")
    parser.add_argument("--sync-dir", help="daily/ 폴더 내 모든 .md/.json 칼럼을 일괄 동기화")
    parser.add_argument("--status", choices=["DRAFT", "SCHEDULED", "PUBLISHED"], help="status 덮어쓰기")
    parser.add_argument("--check-links", action="store_true", help="발행 전 relatedResources URL HTTP 응답 검증")
    parser.add_argument("--publish-id", help="기존 DRAFT/SCHEDULED 아티클 ID를 PUBLISHED로 전환")
    args = parser.parse_args()

    api_base = args.api.rstrip("/")

    if args.context:
        return print_context(api_base)

    if args.publish_id:
        code, body = http_json(f"{api_base}/api/v1/admin/articles/{args.publish_id}/publish", method="PATCH")
        print(json.dumps({"status": code, "response": body}, ensure_ascii=False, indent=2))
        return 0 if 200 <= code < 300 else 1

    if args.sync_dir:
        return sync_directory(api_base, Path(args.sync_dir), args.status, args.check_links)

    payload = load_article_payload(Path(args.file) if args.file else None, None if args.file else sys.stdin.read())
    if args.status:
        payload["status"] = args.status

    if args.check_links:
        link_errors = verify_links(payload)
        if link_errors:
            print("참고 자료 URL 검증 실패:", file=sys.stderr)
            for err in link_errors:
                print(f"  - {err}", file=sys.stderr)
            return 2

    code, body = http_json(f"{api_base}/api/v1/admin/articles", method="POST", payload=payload)
    print(json.dumps({"status": code, "response": body}, ensure_ascii=False, indent=2))
    return 0 if 200 <= code < 300 else 1


if __name__ == "__main__":
    raise SystemExit(main())
