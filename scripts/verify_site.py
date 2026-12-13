#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
다둥이육아랩 사이트 검증 스크립트

1) 구조·메타·canonical·애드센스·상대경로 링크·앵커·중복 id·JSON-LD 검사
2) 본문 분량(가이드 3,500자 이상) 검사
3) 계산기 JS 단위 테스트(dukpy) 및 DOM 배선 테스트 실행
4) sitemap·robots·ads.txt 검사

사용법:
    python3 scripts/verify_site.py
    python3 scripts/verify_site.py --run-js
"""

import argparse
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent
BASE_URL = "https://asas907595-jpg.github.io/family-kids-kit"
BASE_PATH = ""  # 서브패스 배포: 사이트 루트가 /family-kids-kit/

PAGES = [
    "index.html",
    "about.html",
    "contact.html",
    "privacy.html",
    "terms.html",
    "404.html",
    "calculators/index.html",
    "calculators/parental-benefit.html",
    "calculators/multichild-discount.html",
    "calculators/childcare-cost.html",
    "calculators/child-tax-credit.html",
    "guides/index.html",
    "guides/multichild-discount-refund.html",
    "guides/parental-benefit-vs-childcare-fee.html",
    "guides/daycare-preparation-checklist.html",
    "guides/multichild-card-guide.html",
    "guides/forest-cabin-booking-strategy.html",
    "guides/vaccination-schedule.html",
]

CALC_PAGES = {
    "calculators/parental-benefit.html": "js/calc-benefit.js",
    "calculators/multichild-discount.html": "js/calc-multichild.js",
    "calculators/childcare-cost.html": "js/calc-childcare.js",
    "calculators/child-tax-credit.html": "js/calc-tax.js",
}

GUIDE_PAGES = [p for p in PAGES if p.startswith("guides/") and p != "guides/index.html"]

MIN_CHARS = {}
for p in PAGES:
    if p == "404.html":
        MIN_CHARS[p] = 0
    elif p in GUIDE_PAGES:
        MIN_CHARS[p] = 3500
    elif p in CALC_PAGES:
        MIN_CHARS[p] = 1200
    elif p.endswith("index.html"):
        MIN_CHARS[p] = 900
    else:
        MIN_CHARS[p] = 300

ADSENSE_CLIENT = "ca-pub-2724184968728867"
ADS_TXT_LINE = "google.com, pub-2724184968728867, DIRECT, f08c47fec0942fa0"

REQUIRED_FILES = [
    ".nojekyll", "ads.txt", "robots.txt", "sitemap.xml",
    "css/style.css", "js/common.js", "assets/favicon.svg",
    "js/calc-benefit.js", "js/calc-multichild.js",
    "js/calc-childcare.js", "js/calc-tax.js",
    "scripts/test_calculators.js",
]

SKIP_TAGS = {"script", "style", "header", "footer", "nav", "aside", "noscript"}

failures = []
warnings = []


def fail(msg):
    failures.append(msg)


def warn(msg):
    warnings.append(msg)


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.lang = None
        self.ids = []
        self.links = []
        self.titles = []
        self.descriptions = []
        self.canonical = []
        self.h1 = 0
        self.details = 0
        self.tables = 0
        self.ad_slots = 0
        self.adsense = False
        self.jsonld = []
        self.main_text = []
        self.visible_text = []
        self._in_title = False
        self._title_buf = []
        self._script_type = None
        self._script_buf = []
        self._script_src = ""
        self._skip = 0
        self._in_main = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang")
        if "id" in a:
            self.ids.append(a["id"])
        if tag in ("a", "link", "script", "img", "source", "iframe"):
            for key in ("href", "src"):
                if key in a:
                    self.links.append((tag, key, a[key]))
        if tag == "title":
            self._in_title = True
            self._title_buf = []
        if tag == "meta":
            name = (a.get("name") or "").lower()
            if name == "description":
                self.descriptions.append(a.get("content", ""))
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical.append(a.get("href", ""))
        if tag == "h1":
            self.h1 += 1
        if tag == "details":
            self.details += 1
        if tag == "table":
            self.tables += 1
        if "ad-slot" in (a.get("class") or ""):
            self.ad_slots += 1
        if tag == "main":
            self._in_main = True
        if tag == "script":
            src = a.get("src") or ""
            if "adsbygoogle.js" in src and ADSENSE_CLIENT in src:
                self.adsense = True
            self._script_type = a.get("type")
            self._script_buf = []
        if tag in SKIP_TAGS:
            self._skip += 1

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag in SKIP_TAGS:
            self._skip = max(0, self._skip - 1)
        if tag == "title":
            self._in_title = False
        if tag == "script":
            self._script_type = None
            self._script_buf = []

    def handle_endtag(self, tag):
        if tag == "title" and self._in_title:
            self._in_title = False
            self.titles.append("".join(self._title_buf).strip())
        if tag == "script":
            if self._script_type == "application/ld+json":
                self.jsonld.append("".join(self._script_buf).strip())
            self._script_type = None
            text = "".join(self._script_buf)
            if "adsbygoogle.js" in text and ADSENSE_CLIENT in text:
                self.adsense = True
            self._script_buf = []
        if tag == "main":
            self._in_main = False
        if tag in SKIP_TAGS:
            self._skip = max(0, self._skip - 1)

    def handle_data(self, data):
        if self._in_title:
            self._title_buf.append(data)
        if self._script_type == "application/ld+json":
            self._script_buf.append(data)
            return
        if not self._skip:
            self.visible_text.append(data)
            if self._in_main:
                self.main_text.append(data)


def resolve(page_rel, value):
    """상대경로 내부 링크를 실제 파일 경로로 변환. 외부/특수 링크면 None."""
    if not value:
        return None
    v = value.strip()
    if v.startswith(("http://", "https://", "mailto:", "tel:", "data:", "javascript:")):
        return None
    v = unquote(v.split("#", 1)[0].split("?", 1)[0])
    if not v:
        return None
    if v.startswith("/"):
        return ("ABSOLUTE", v)
    target = (ROOT / page_rel).parent / v
    try:
        rel = target.resolve().relative_to(ROOT)
    except ValueError:
        return ("OUTSIDE", v)
    if v.endswith("/"):
        rel = rel / "index.html"
    return rel


IDS_BY_PAGE = {}


def expected_canonical(page):
    if page == "index.html":
        return BASE_URL + "/"
    if page.endswith("/index.html"):
        return BASE_URL + "/" + page[: -len("index.html")]
    return BASE_URL + "/" + page


def check_structure():
    for asset in REQUIRED_FILES:
        if not (ROOT / asset).exists():
            fail("필수 파일 없음: %s" % asset)

    titles = {}
    for page in PAGES:
        path = ROOT / page
        if not path.exists():
            fail("페이지 없음: %s" % page)
            continue

        html = path.read_text(encoding="utf-8")
        parser = PageParser()
        parser.feed(html)
        parser.close()
        IDS_BY_PAGE[page] = parser.ids

        if parser.lang != "ko":
            fail("%s: html lang='ko' 아님 (%s)" % (page, parser.lang))
        if '<meta charset="utf-8">' not in html.lower():
            fail("%s: charset 선언 없음" % page)
        if 'name="viewport"' not in html:
            fail("%s: viewport 메타 없음" % page)

        if len(parser.titles) != 1 or not parser.titles[0]:
            fail("%s: title 태그가 1개가 아니거나 비어 있음" % page)
        else:
            t = parser.titles[0]
            if len(t) > 70:
                warn("%s: title 길이 %d자 (70자 이하 권장)" % (page, len(t)))
            if t in titles:
                fail("%s: title이 %s와 중복" % (page, titles[t]))
            titles[t] = page

        if not parser.descriptions:
            fail("%s: meta description 없음" % page)
        else:
            d = parser.descriptions[0]
            if not (50 <= len(d) <= 200):
                warn("%s: description 길이 %d자 (50~200자 권장)" % (page, len(d)))

        if page != "404.html":
            if not parser.canonical:
                fail("%s: canonical 없음" % page)
            elif parser.canonical[0] != expected_canonical(page):
                fail("%s: canonical 불일치 — %s (기대 %s)" % (page, parser.canonical[0], expected_canonical(page)))

            if not parser.adsense:
                fail("%s: AdSense 스크립트(%s) 없음" % (page, ADSENSE_CLIENT))
        else:
            if parser.adsense:
                warn("404.html: AdSense 스크립트가 포함되어 있음 (불필요)")

        if parser.h1 != 1:
            fail("%s: h1 개수 %d (1개여야 함)" % (page, parser.h1))

        if len(parser.ids) != len(set(parser.ids)):
            dupes = sorted({i for i in parser.ids if parser.ids.count(i) > 1})
            fail("%s: 중복 id — %s" % (page, ", ".join(dupes)))

        # 본문 분량(공백 제외)
        text = "".join(parser.main_text)
        compact = re.sub(r"\s+", "", text)
        if len(compact) < MIN_CHARS[page]:
            fail("%s: 본문 %d자 (기준 %d자 이상)" % (page, len(compact), MIN_CHARS[page]))

        # 한자(중국어) 혼입 검사 — 한국어 본문에 섞이면 오타로 간주
        hanja = sorted({ch for ch in "".join(parser.visible_text) if "\u4e00" <= ch <= "\u9fff"})
        if hanja:
            fail("%s: 한자 혼입 의심 — %s" % (page, " ".join(hanja)))

        # 내부 링크
        for tag, attr, value in parser.links:
            target = resolve(page, value)
            if target is None:
                continue
            if isinstance(target, tuple):
                kind, val = target
                if kind == "ABSOLUTE":
                    fail("%s: 절대경로 내부 링크 %s[%s]='%s' (상대경로 필요)" % (page, tag, attr, val))
                else:
                    fail("%s: 사이트 밖을 가리키는 링크 %s[%s]='%s'" % (page, tag, attr, val))
                continue
            if not (ROOT / target).exists():
                fail("%s: 깨진 %s[%s]='%s'" % (page, tag, attr, value))

        # 앵커 링크 확인(같은 페이지·다른 페이지 모두)
        for tag, attr, value in parser.links:
            if tag != "a" or "#" not in value or value.startswith(("http", "mailto", "tel")):
                continue
            file_part, _, anchor = value.partition("#")
            if not anchor:
                continue
            if not file_part:
                target_ids = parser.ids
                label = page
            else:
                rel = resolve(page, file_part)
                if rel is None or isinstance(rel, tuple):
                    continue
                label = str(rel)
                target_ids = IDS_BY_PAGE.get(label)
                if target_ids is None:
                    p = PageParser()
                    p.feed((ROOT / rel).read_text(encoding="utf-8"))
                    p.close()
                    target_ids = p.ids
                    IDS_BY_PAGE[label] = target_ids
            if anchor not in target_ids:
                fail("%s: 앵커 대상 없음 '%s' (%s)" % (page, value, label))

        # JSON-LD
        for block in parser.jsonld:
            try:
                json.loads(block)
            except json.JSONDecodeError as exc:
                fail("%s: JSON-LD 파싱 실패 — %s" % (page, exc))

        if page in CALC_PAGES or page in GUIDE_PAGES:
            if parser.details < 4:
                fail("%s: FAQ(details) %d개 (4개 이상 필요)" % (page, parser.details))
            if "<h2>자주 묻는 질문</h2>" not in html:
                fail("%s: FAQ 섹션 제목 없음" % page)

        if page in CALC_PAGES:
            if parser.tables < 1:
                fail("%s: 참고 표 없음" % page)
            js_rel = CALC_PAGES[page]
            if not (ROOT / js_rel).exists():
                fail("%s: 계산 스크립트 없음 %s" % (page, js_rel))
            elif "../" + js_rel not in html:
                fail("%s: 계산 스크립트 태그 없음 (%s)" % (page, js_rel))

        if "TODO" in html or "FIXME" in html:
            fail("%s: TODO/FIXME 남아 있음" % page)

        # 필수 안내 링크(정책 페이지)
        for required in ["privacy.html", "terms.html", "contact.html", "about.html"]:
            if page != "404.html" and ('href="%s"' % required) not in html:
                if page.count("/") == 0:
                    fail("%s: %s 링크 없음" % (page, required))
                elif ('href="../%s"' % required) not in html:
                    fail("%s: %s 링크 없음" % (page, required))

    check_sitemap()
    check_robots_ads()


def check_sitemap():
    sm_path = ROOT / "sitemap.xml"
    if not sm_path.exists():
        return
    sm = sm_path.read_text(encoding="utf-8")
    locs = re.findall(r"<loc>([^<]+)</loc>", sm)
    indexable = [p for p in PAGES if p != "404.html"]
    if len(locs) != len(indexable):
        fail("sitemap URL %d개 (색인 대상 페이지 %d개)" % (len(locs), len(indexable)))
    listed = set()
    for loc in locs:
        if not loc.startswith(BASE_URL + "/"):
            fail("sitemap: 기준 URL과 다른 주소 %s" % loc)
            continue
        rel = loc[len(BASE_URL) + 1:]
        if rel == "" or rel.endswith("/"):
            rel = rel + "index.html"
        if not (ROOT / rel).exists():
            fail("sitemap: 존재하지 않는 URL %s" % loc)
            continue
        listed.add(rel)
    for page in indexable:
        if page not in listed:
            fail("sitemap: %s 누락" % page)
    if "404.html" in sm:
        fail("sitemap: 404 페이지가 포함되어 있음")


def check_robots_ads():
    robots = (ROOT / "robots.txt").read_text(encoding="utf-8") if (ROOT / "robots.txt").exists() else ""
    if "Sitemap:" not in robots:
        fail("robots.txt: Sitemap 항목 없음")
    if "Mediapartners-Google" not in robots:
        warn("robots.txt: AdSense 크롤러 허용 항목 없음")
    if "Allow: /" not in robots:
        fail("robots.txt: Allow 항목 없음")

    ads = (ROOT / "ads.txt").read_text(encoding="utf-8") if (ROOT / "ads.txt").exists() else ""
    active = [ln.strip() for ln in ads.splitlines() if ln.strip() and not ln.strip().startswith("#")]
    if ADS_TXT_LINE not in active:
        fail("ads.txt: 활성 레코드 누락 또는 형식 오류")


def check_js():
    try:
        import dukpy
    except ImportError:
        fail("--run-js: dukpy가 설치되어 있지 않습니다 (pip install dukpy)")
        return

    prelude = """
var window = {};
var document = {
  addEventListener: function () {},
  getElementById: function () { return null; },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; }
};
var navigator = {};
"""
    parts = [prelude]
    for js in ["js/common.js", "js/calc-benefit.js", "js/calc-multichild.js",
               "js/calc-childcare.js", "js/calc-tax.js"]:
        parts.append((ROOT / js).read_text(encoding="utf-8"))
    parts.append((ROOT / "scripts/test_calculators.js").read_text(encoding="utf-8"))

    try:
        raw = dukpy.evaljs("\n".join(parts))
    except Exception as exc:
        fail("단위 테스트 실행 오류: %s" % exc)
        return

    result = json.loads(raw)
    for f in result["failures"]:
        fail("계산 테스트: " + f)
    print("  계산 로직 단위 테스트: %d/%d 통과" % (result["passed"], result["total"]))


def parse_defaults(html):
    """HTML의 input/select/textarea 기본값을 뽑아냅니다."""
    defaults = {}
    checked = []

    class DefaultParser(HTMLParser):
        def handle_starttag(self, tag, attrs):
            a = dict(attrs)
            if tag == "input" and a.get("id"):
                if a.get("type") == "checkbox":
                    if "checked" in a:
                        checked.append(a["id"])
                    defaults[a["id"]] = ""
                else:
                    defaults[a["id"]] = a.get("value", "")
            elif tag == "select" and a.get("id"):
                defaults.setdefault(a["id"], "")
            elif tag == "option":
                pass
            elif tag == "textarea" and a.get("id"):
                defaults[a["id"]] = ""

        def handle_startendtag(self, tag, attrs):
            self.handle_starttag(tag, attrs)

    p = DefaultParser()
    p.feed(html)
    # select 기본값: selected 옵션 → 없으면 첫 옵션
    for m in re.finditer(r'<select[^>]*id="([^"]+)"[^>]*>(.*?)</select>', html, re.S):
        sid, body = m.group(1), m.group(2)
        sel = re.search(r'<option[^>]*value="([^"]+)"[^>]*selected', body)
        if not sel:
            sel = re.search(r'<option[^>]*value="([^"]+)"', body)
        defaults[sid] = sel.group(1) if sel else ""
    return defaults, checked


DOM_EXPECTATIONS = {
    "calculators/parental-benefit.html": {
        "overrides": {"refDate": "2026-12-13"},
        "expect": {
            "resultFuture": "22,900,000원",
            "resultLifetime": "38,000,000원",
            "resultMonthly": "1,100,000원",
            "resultCash": "1,100,000원",
        },
    },
    "calculators/multichild-discount.html": {
        "overrides": {},
        "expect": {
            "multiTotal": "1,450,000원",
            "multiMonthly": "120,833원",
            "multiCount": "7개 항목",
        },
    },
    "calculators/childcare-cost.html": {
        "overrides": {},
        "expect": {
            "careType": "나형 (75% 초과 ~ 120% 이하)",
            "careMonthlySelf": "184,160원",
            "careSupport": "7,674원",
            "gapAmount": "416,000원",
        },
    },
    "calculators/child-tax-credit.html": {
        "overrides": {},
        "expect": {
            "taxRefund": "250,000원",
            "taxBase": "250,000원",
            "taxTotal": "250,000원",
        },
    },
}


def check_dom():
    try:
        import dukpy
    except ImportError:
        fail("--run-js: dukpy가 설치되어 있지 않습니다 (pip install dukpy)")
        return

    for page, js_rel in CALC_PAGES.items():
        html = (ROOT / page).read_text(encoding="utf-8")
        parser = PageParser()
        parser.feed(html)
        parser.close()
        ids = parser.ids

        # JS가 참조하는 id가 HTML에 모두 있는지
        js = (ROOT / js_rel).read_text(encoding="utf-8")
        used = set(re.findall(r'(?:getElementById|byId)\("([^"]+)"\)', js))
        missing = sorted(used - set(ids))
        if missing:
            fail("%s: JS가 참조하는 id가 HTML에 없음 — %s" % (page, ", ".join(missing)))

        defaults, checked = parse_defaults(html)
        spec = DOM_EXPECTATIONS[page]
        defaults.update(spec["overrides"])

        stub = """
var __ELEMENTS = {};
var __ready = [];
function __mkEl(id) {
  return {
    id: id, value: "", textContent: "", innerHTML: "", checked: false, hidden: false,
    style: {},
    classList: { add: function(){}, remove: function(){}, toggle: function(){ return false; }, contains: function(){ return false; } },
    setAttribute: function(){}, getAttribute: function(){ return null; },
    addEventListener: function(){}, focus: function(){},
    querySelector: function(){ return null; }, querySelectorAll: function(){ return []; }
  };
}
var __IDS = %s;
for (var __i = 0; __i < __IDS.length; __i++) { __ELEMENTS[__IDS[__i]] = __mkEl(__IDS[__i]); }
var window = {};
var document = {
  addEventListener: function (t, f) { if (t === "DOMContentLoaded") __ready.push(f); },
  getElementById: function (id) { return __ELEMENTS[id] || null; },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; },
  createElement: function () { return __mkEl("tmp"); }
};
var navigator = {};
""" % json.dumps(ids, ensure_ascii=False)

        driver_prelude = """
var __DEFAULTS = %s;
var __CHECKED = %s;
for (var __k in __DEFAULTS) {
  if (__ELEMENTS[__k]) __ELEMENTS[__k].value = __DEFAULTS[__k];
}
for (var __c = 0; __c < __CHECKED.length; __c++) {
  if (__ELEMENTS[__CHECKED[__c]]) __ELEMENTS[__CHECKED[__c]].checked = true;
}
""" % (json.dumps(defaults, ensure_ascii=False), json.dumps(checked, ensure_ascii=False))

        driver_post = """
for (var __r = 0; __r < __ready.length; __r++) { __ready[__r](); }
var __out = {};
var __keys = %s;
for (var __j = 0; __j < __keys.length; __j++) {
  var __el = __ELEMENTS[__keys[__j]];
  __out[__keys[__j]] = __el ? String(__el.textContent) : null;
}
JSON.stringify({ outputs: __out, band: __ELEMENTS["bandBody"] ? __ELEMENTS["bandBody"].innerHTML.length : 0, rows: __ELEMENTS["multiBody"] ? __ELEMENTS["multiBody"].innerHTML.length : 0 });
""" % json.dumps(list(spec["expect"].keys()), ensure_ascii=False)

        code = "\n".join([
            stub,
            driver_prelude,
            (ROOT / "js/common.js").read_text(encoding="utf-8"),
            js,
            driver_post,
        ])
        try:
            raw = dukpy.evaljs(code)
        except Exception as exc:
            fail("DOM 테스트(%s) 실행 오류: %s" % (page, exc))
            continue

        result = json.loads(raw)
        for key, expected in spec["expect"].items():
            actual = result["outputs"].get(key)
            if actual != expected:
                fail("DOM 테스트(%s): %s 기대 '%s' / 실제 '%s'" % (page, key, expected, actual))
        if page.endswith("parental-benefit.html") and result.get("band", 0) < 100:
            fail("DOM 테스트(%s): 구간 표가 생성되지 않음" % page)
        if page.endswith("multichild-discount.html") and result.get("rows", 0) < 100:
            fail("DOM 테스트(%s): 항목 표가 생성되지 않음" % page)
        print("  DOM 배선 테스트(%s): 통과" % page)


def main():
    ap = argparse.ArgumentParser(description="다둥이육아랩 사이트 검증")
    ap.add_argument("--run-js", action="store_true", help="계산 로직·DOM 테스트도 실행")
    args = ap.parse_args()

    print("다둥이육아랩 사이트 검증")
    print("=" * 52)
    check_structure()
    if args.run_js:
        check_js()
        check_dom()

    if warnings:
        print("\n경고:")
        for w in warnings:
            print("  · " + w)

    print("\n결과:")
    if failures:
        for f in failures:
            print("  ✗ " + f)
        print("\n실패 %d건" % len(failures))
        return 1
    print("  ✓ 모든 검사 통과")
    return 0


if __name__ == "__main__":
    sys.exit(main())
