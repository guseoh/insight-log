#!/usr/bin/env python3
"""
InsightLog 데일리 큐레이션 글 자동 발행 CLI (Codex / Dots 파이프라인 연동용).

사용 예시:
  # 1) 최근 하이라이트·노트 기반 개인화 프롬프트 컨텍스트 출력 (Dots/Codex 리서치 입력)
  python scripts/publish_daily.py --context

  # 2) Codex가 생성한 JSON 파일을 참고 링크 검증 후 초안(DRAFT) 또는 즉시 발행(PUBLISHED)
  python scripts/publish_daily.py --file daily_article.json --check-links
  python scripts/publish_daily.py --file daily_article.json --status DRAFT --check-links

  # 3) 초안 승인(발행 전환)
  python scripts/publish_daily.py --publish-id 8
"""

import argparse
import json
import sys
import urllib.error
import urllib.request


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


def main() -> int:
    parser = argparse.ArgumentParser(description="InsightLog 데일리 큐레이션 글 자동 발행 CLI")
    parser.add_argument("--api", default="http://localhost:8080", help="백엔드 API Base URL")
    parser.add_argument("--context", action="store_true", help="Dots/Codex 개인화 리서치용 최근 독서 컨텍스트 출력")
    parser.add_argument("--file", help="발행할 아티클 JSON 파일 경로 (생략 시 stdin)")
    parser.add_argument("--status", choices=["DRAFT", "SCHEDULED", "PUBLISHED"], help="JSON의 status 덮어쓰기")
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

    raw = open(args.file, "r", encoding="utf-8").read() if args.file else sys.stdin.read()
    payload = json.loads(raw)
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
