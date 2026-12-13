/* 계산 로직 단위 테스트 — dukpy에서 실행됩니다. 결과는 JSON으로 반환합니다. */
(function () {
  var FK = window.FK;
  var failures = [];
  var passed = 0;

  function eq(name, actual, expected) {
    if (actual === expected) {
      passed += 1;
    } else {
      failures.push(name + ": 기대 " + expected + " / 실제 " + actual);
    }
  }

  function ok(name, condition) {
    if (condition) passed += 1;
    else failures.push(name);
  }

  /* ---------- 공통 유틸 ---------- */

  eq("comma", FK.comma(1234567), "1,234,567");
  eq("won", FK.won(416000), "416,000원");
  eq("toNumber", FK.toNumber("1,234만"), 1234);
  eq("parseDate", FK.parseDate("2026-01-01").m, 1);
  eq("parseDate invalid", FK.parseDate("2026-13-01"), null);
  eq("ageInMonths 1", FK.ageInMonths(FK.parseDate("2026-01-01"), FK.parseDate("2026-12-13")), 11);
  eq("ageInMonths 2", FK.ageInMonths(FK.parseDate("2026-01-01"), FK.parseDate("2027-01-01")), 12);
  eq("ageInMonths 3", FK.ageInMonths(FK.parseDate("2026-01-31"), FK.parseDate("2026-02-28")), 0);
  eq("addMonths", FK.addMonths(FK.parseDate("2026-01-31"), 1), "2026-02-28");

  /* ---------- 1. 부모급여 ---------- */

  var b1 = FK.computeBenefit({ birth: "2026-01-01", ref: "2026-12-13", care: "home", order: "first" });
  ok("benefit valid", b1.valid);
  eq("benefit 0세 ageMonths", b1.ageMonths, 11);
  eq("benefit 0세 lifetime", b1.lifetime, 37000000);
  eq("benefit 0세 future", b1.future, 22900000);
  eq("benefit 0세 past", b1.past, 12100000);
  eq("benefit 0세 current", b1.current.total, 1100000);
  eq("benefit 0세 cash", b1.current.cash, 1100000);
  eq("benefit 0세 voucher", b1.current.voucher, 0);
  eq("benefit 아동수당 종료일", b1.targetDate, "2034-12-31");

  var b2 = FK.computeBenefit({ birth: "2026-01-01", ref: "2026-12-13", care: "daycare", order: "first" });
  eq("benefit daycare lifetime", b2.lifetime, 46172000);
  eq("benefit daycare voucher", b2.current.voucher, 584000);
  eq("benefit daycare cash", b2.current.cash, 516000);
  eq("benefit daycare total", b2.current.total, 1100000);

  var b3 = FK.computeBenefit({ birth: "2025-12-01", ref: "2026-12-13", care: "daycare", order: "other" });
  eq("benefit 1세 ageMonths", b3.ageMonths, 12);
  eq("benefit 1세 voucher", b3.current.voucher, 515000);
  eq("benefit 1세 cash", b3.current.cash, 100000);
  eq("benefit 1세 total", b3.current.total, 615000);

  var b4 = FK.computeBenefit({ birth: "2020-03-01", ref: "2026-12-13", care: "home", order: "first" });
  eq("benefit 81개월 ageMonths", b4.ageMonths, 81);
  eq("benefit 81개월 future", b4.future, 3200000);
  eq("benefit 81개월 current", b4.current.total, 200000);

  var b5 = FK.computeBenefit({ birth: "", ref: "2026-12-13", care: "home", order: "first" });
  eq("benefit invalid", b5.valid, false);

  var b6 = FK.computeBenefit({ birth: "2016-01-01", ref: "2026-12-13", care: "home", order: "first" });
  eq("benefit 9세 이후 future", b6.future, 0);
  eq("benefit 9세 이후 remainingMonths", b6.remainingMonths, 0);

  var b7 = FK.computeBenefit({ birth: "2027-01-01", ref: "2026-12-13", care: "home", order: "other" });
  eq("benefit 출생 전 ageMonths", b7.ageMonths, 0);
  eq("benefit 출생 전 past", b7.past, 0);
  eq("benefit 출생 전 future=월 지원 전체", b7.future, b7.lifetime - b7.firstMeet);

  var b8 = FK.computeBenefit({ birth: "2026-01-01", ref: "2026-12-13", care: "unknown", order: "first" });
  eq("benefit 알 수 없는 양육형태는 가정양육", b8.current.total, 1100000);

  /* ---------- 2. 다자녀 ---------- */

  var m1 = FK.computeMulti({
    children: 2, carTax: 2800000, carSeats: "under6", electricity: 60000, gasType: "heating",
    water: 20000, waterRate: 30, gym: 60000, gymRate: 30, forestPrice: 120000, nights: 2,
    season: "weekday", ktx: 600000, kpass: 60000, highway: 20000
  });
  eq("multi 2자녀 total", m1.total, 1480000);
  eq("multi 2자녀 rows", m1.rows.length, 9);
  eq("multi 2자녀 전기 미대상", m1.rows[1].eligible, false);
  eq("multi 2자녀 취득세", m1.rows[0].saving, 700000);

  var m2 = FK.computeMulti({
    children: 3, carTax: 2800000, carSeats: "over7", electricity: 60000, gasType: "heating",
    water: 20000, waterRate: 30, gym: 60000, gymRate: 50, forestPrice: 120000, nights: 2,
    season: "weekday", ktx: 600000, kpass: 60000, highway: 20000
  });
  eq("multi 3자녀 total", m2.total, 3875760);
  eq("multi 3자녀 취득세", m2.rows[0].saving, 2380000);
  eq("multi 3자녀 전기", m2.rows[1].saving, 192000);
  eq("multi 3자녀 가스", m2.rows[2].saving, 91760);

  var m3 = FK.computeMulti({ children: 1 });
  eq("multi 1자녀 total", m3.total, 0);
  eq("multi 1자녀 대상 없음", m3.eligibleCount, 0);

  var m4 = FK.computeMulti({ children: 2, carTax: 1000000, carSeats: "under6" });
  eq("multi 2자녀 70만 한도", m4.rows[0].saving, 500000);

  var m5 = FK.computeMulti({ children: 0 });
  eq("multi 자녀 0명 보정", m5.children, 1);

  var m6 = FK.computeMulti({ children: 5, carTax: 2000000, carSeats: "over7" });
  eq("multi 3자녀 200만 경계", m6.rows[0].saving, 2000000);

  /* ---------- 3. 보육료·아이돌봄 ---------- */

  eq("median 4인", FK.MEDIAN_2026[4], 6494738);

  var c1 = FK.judgeCareType(5200000, 4);
  eq("care 유형 나형", c1.label, "나형");
  eq("care 유형 idx", c1.idx, 1);
  ok("care 중위 비율", Math.abs(c1.pct - 80.06) < 0.1);

  var c1b = FK.judgeCareType(4000000, 4);
  eq("care 가형 경계", c1b.label, "가형");
  ok("care 가형 비율", Math.abs(c1b.pct - 61.59) < 0.1);

  eq("care 다형", FK.judgeCareType(8000000, 4).label, "다형");
  eq("care 마형", FK.judgeCareType(17000000, 4).label, "마형");
  eq("care 가형", FK.judgeCareType(3000000, 4).label, "가형");

  var c2 = FK.computeCare({ householdSize: 4, income: 5200000, childGroup: "A", service: "basic", hours: 40, multiChild: true });
  eq("care 시간당 지원", c2.supportPerHour, 7674);
  eq("care 시간당 본인", c2.selfPerHour, 4604);
  eq("care 월 지원", c2.monthlySupport, 306960);
  eq("care 월 본인", c2.monthlySelf, 184160);
  eq("care 연 본인", c2.yearlySelf, 2209920);

  var c3 = FK.computeCare({ householdSize: 4, income: 5200000, childGroup: "B", service: "basic", hours: 40, multiChild: false });
  eq("care 취학 본인", c3.selfPerHour, 6395);

  var c4 = FK.computeCare({ householdSize: 4, income: 8000000, childGroup: "A", service: "sick", hours: 10, multiChild: false });
  eq("care 질병감염 최소 50%", c4.rate, 50);
  eq("care 질병감염 본인", c4.selfPerHour, 7670);

  eq("gap 0세", FK.parentalGap(0).gap, 416000);
  eq("gap 1세", FK.parentalGap(1).gap, 0);

  var c5 = FK.computeCare({ householdSize: 4, income: 0, childGroup: "A", service: "basic", hours: 0, multiChild: false });
  eq("care 소득 0 가형", c5.judge.label, "가형");
  eq("care 0시간", c5.monthlySelf, 0);

  /* ---------- 4. 세액공제 ---------- */

  eq("childCredit 0", FK.childTaxCredit(0), 0);
  eq("childCredit 1", FK.childTaxCredit(1), 250000);
  eq("childCredit 2", FK.childTaxCredit(2), 550000);
  eq("childCredit 3", FK.childTaxCredit(3), 950000);
  eq("childCredit 4", FK.childTaxCredit(4), 1350000);
  eq("birthCredit 첫째", FK.birthTaxCredit("first"), 300000);
  eq("birthCredit 둘째", FK.birthTaxCredit("second"), 500000);
  eq("birthCredit 셋째", FK.birthTaxCredit("third"), 700000);
  eq("birthCredit 없음", FK.birthTaxCredit("none"), 0);

  var t1 = FK.computeTax({ older: 1, younger: 1, rank: "none", taxLiability: 0 });
  eq("tax 기본", t1.baseCredit, 250000);
  eq("tax 환급", t1.refund, 250000);

  var t2 = FK.computeTax({ older: 2, younger: 1, rank: "third", taxLiability: 0 });
  eq("tax 합계", t2.totalCredit, 1250000);
  eq("tax 자녀수", t2.totalChildren, 3);

  var t3 = FK.computeTax({ older: 3, younger: 0, rank: "none", taxLiability: 400000 });
  eq("tax 산출세액 한도", t3.refund, 400000);
  eq("tax capped", t3.capped, true);

  var t4 = FK.computeTax({ older: 0, younger: 2, rank: "first", taxLiability: 0 });
  eq("tax 출산만", t4.totalCredit, 300000);
  eq("tax 자녀수 2", t4.totalChildren, 2);

  return JSON.stringify({ passed: passed, total: passed + failures.length, failures: failures });
})();
