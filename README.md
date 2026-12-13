# 다둥이육아랩 (FamilyKids Kit)

2026년 다자녀·육아 지원금을 계산하고 신청 체크리스트를 제공하는 정적 웹사이트입니다.
빌드 도구 없이 HTML·CSS·바닐라 JS만으로 동작하며, GitHub Pages의 `/family-kids-kit/` 서브패스와
추후 커스텀 도메인 루트(`/`) 양쪽에서 깨지지 않도록 모든 내부 링크를 상대경로로 작성했습니다.

## 페이지 구성 (HTML 18개)

| 경로 | 내용 |
| --- | --- |
| `index.html` | 허브 메인 · 연령별 혜택 · 다자녀 체크리스트 · 이번 달 챙길 것 |
| `calculators/index.html` | 계산기 4종 안내 |
| `calculators/parental-benefit.html` | 부모급여·아동수당·양육수당 총수령액 |
| `calculators/multichild-discount.html` | 다자녀 혜택 자가진단·감면액 |
| `calculators/childcare-cost.html` | 보육료·아이돌봄 본인부담금 |
| `calculators/child-tax-credit.html` | 자녀세액공제·출산세액공제 |
| `guides/index.html` | 가이드 6편 목록 |
| `guides/multichild-discount-refund.html` | 다자녀 할인·소급 환급 |
| `guides/parental-benefit-vs-childcare-fee.html` | 부모급여 차액 구조 |
| `guides/daycare-preparation-checklist.html` | 입소 준비물·계절 행사 |
| `guides/multichild-card-guide.html` | 아이플러스카드·다둥이카드 |
| `guides/forest-cabin-booking-strategy.html` | 휴양림 추첨·우선예약 |
| `guides/vaccination-schedule.html` | 예방접종·건강검진 |
| `about.html` · `privacy.html` · `terms.html` · `contact.html` | 정책 페이지 |
| `404.html` | 오류 페이지 (AdSense 스크립트 제외) |

## 데이터 기준

금액·제도는 2026년 12월 기준 공개 자료를 사용했습니다. 주요 출처:

- 보건복지부 부모급여·아동수당·양육수당 안내, 2026년 기준 중위소득 고시
- 성평등가족부 고시 제2025-12호(2026년 아이돌봄서비스 비용·소득기준)
- 교육부 2026년도 누리과정 부담비용 고시, 2026학년도 유아학비 지원계획
- 국세청 소득세법 제59조의2(2026.1.1. 시행) 자녀·출산 세액공제
- 행정안전부 지방세특례제한법 제22조의2(다자녀 취득세), 2026년 다자녀 통행료 할인
- 산림청 국립자연휴양림 이용료 기준·다자녀 감면, 숲나들e 예약 안내
- 질병관리청 국가예방접종 표준일정, 2026년 HPV 남아 확대

계산 로직의 단가는 아래 파일 상단 상수에 모아 두었습니다. 제도가 바뀌면 이 값과 해당 페이지의
표·본문을 함께 갱신하고, 하단의 기준 시점 문구도 업데이트하세요.

- `js/calc-benefit.js` — `R` (부모급여·보육료·유아학비·양육수당·아동수당·첫만남이용권)
- `js/calc-multichild.js` — 감면율·한도 (취득세, 전기, 가스, 수도, 체육, 휴양림, KTX, K-패스, 고속도로)
- `js/calc-childcare.js` — `MEDIAN`, `RATE_A/B`, `FEE`
- `js/calc-tax.js` — 자녀 수별·출산 순위별 공제액

## 로컬 미리보기

```bash
cd family-kids-kit
python3 -m http.server 8000
# http://localhost:8000/
```

## 검증

```bash
python3 scripts/verify_site.py --run-js
```

검사 항목:

1. 필수 파일(.nojekyll, ads.txt, robots.txt, sitemap.xml, CSS/JS)
2. 모든 페이지의 `lang="ko"`, charset, viewport, title 중복, description 길이
3. canonical 일치, AdSense 스크립트(404 제외), h1 1개, 중복 id 없음
4. 상대경로 내부 링크·앵커 대상 존재, 절대경로/사이트 밖 링크 금지
5. JSON-LD 파싱, 본문 분량(가이드 3,500자 이상), FAQ 4개 이상
6. sitemap URL·robots·ads.txt 형식
7. 계산 로직 단위 테스트 86개(dukpy)
8. 계산기 4종의 DOM id 배선 및 기본 입력값 렌더 결과

`--run-js`는 `dukpy`가 필요합니다(`pip install dukpy`).

## 배포 메모

- 기준 URL: `https://asas907595-jpg.github.io/family-kids-kit`
- GitHub Pages는 `.nojekyll`이 있어야 `_`로 시작하는 파일도 그대로 배포됩니다.
- `ads.txt`는 AdSense가 **도메인 루트**에서 읽습니다. 이 저장소를 서브패스로 배포하는 경우
  `asas907595-jpg.github.io` 루트에도 동일한 ads.txt 레코드가 있어야 하며, 기존 사용자 사이트
  저장소의 `ads.txt`가 그 역할을 합니다.
- Search Console에는 `https://asas907595-jpg.github.io/family-kids-kit/sitemap.xml`을 제출하세요.
- 커스텀 도메인으로 옮길 때는 모든 canonical·sitemap URL을 새 도메인으로 일괄 변경해야 합니다.

## 문의

asas907595@gmail.com
