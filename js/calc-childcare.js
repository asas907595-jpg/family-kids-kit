/* ==========================================================================
   계산기 3 — 보육료·아이돌봄서비스 본인부담금
   2026년 성평등가족부 고시(제2025-12호)와 2026년 보육료 단가 기준입니다.
   - 아이돌봄 시간당: 시간제 기본형·영아종일제 12,790원 / 종합형 16,620원 / 질병감염 15,340원
   - 정부지원: 가형(중위 75% 이하) 85%, 나형(120%) 60%, 다형(150%) 30%, 라형(250%) 15%, 마형 0%
     (취학 아동은 가형 80%, 나형 50%, 다형 25%, 라형 10%)
   - 다자녀·인구감소지역은 본인부담금 10% 추가 할인
   ========================================================================== */
(function () {
  "use strict";

  var FK = (typeof window !== "undefined" ? window : this).FK;
  if (!FK) return;

  var MEDIAN = {
    2: 4199292,
    3: 5359036,
    4: 6494738,
    5: 7556719,
    6: 8555952,
    7: 9515150
  };

  var TYPE_LABEL = ["가형", "나형", "다형", "라형", "마형"];
  var TYPE_RANGE = [
    "기준 중위소득 75% 이하",
    "75% 초과 ~ 120% 이하",
    "120% 초과 ~ 150% 이하",
    "150% 초과 ~ 250% 이하",
    "250% 초과"
  ];
  var RATE_A = [85, 60, 30, 15, 0];
  var RATE_B = [80, 50, 25, 10, 0];

  var FEE = {
    basic: 12790,
    comprehensive: 16620,
    infant: 12790,
    sick: 15340
  };

  var SERVICE_LABEL = {
    basic: "시간제 기본형",
    comprehensive: "시간제 종합형",
    infant: "영아종일제",
    sick: "질병감염아동지원"
  };

  function judgeType(income, householdSize) {
    var size = FK.clamp(householdSize, 2, 7);
    var median = MEDIAN[size] || MEDIAN[4];
    var pct = median ? (income / median) * 100 : 0;
    var idx = pct <= 75 ? 0 : pct <= 120 ? 1 : pct <= 150 ? 2 : pct <= 250 ? 3 : 4;
    return {
      size: size,
      median: median,
      pct: pct,
      idx: idx,
      label: TYPE_LABEL[idx],
      range: TYPE_RANGE[idx]
    };
  }

  /** 아이돌봄 본인부담 계산. childGroup: 'A'(2019.1.1. 이후 출생) | 'B' */
  function computeCare(options) {
    var o = options || {};
    var income = FK.clamp(o.income, 0, 100000000);
    var judge = judgeType(income, o.householdSize);
    var group = o.childGroup === "B" ? "B" : "A";
    var service = FEE[o.service] ? o.service : "basic";
    var fee = FEE[service];
    var hours = FK.clamp(o.hours, 0, 400);

    var baseRate = (group === "B" ? RATE_B : RATE_A)[judge.idx];
    var rate = baseRate;
    if (service === "sick" && rate < 50) rate = 50; // 질병감염아동은 최소 50% 지원
    var supportPerHour = Math.round((fee * rate) / 100);
    var selfPerHour = fee - supportPerHour;

    var multiDiscountPerHour = 0;
    if (o.multiChild) {
      multiDiscountPerHour = Math.round(selfPerHour * 0.1);
      selfPerHour -= multiDiscountPerHour;
    }

    return {
      valid: true,
      judge: judge,
      group: group,
      service: service,
      serviceLabel: SERVICE_LABEL[service],
      fee: fee,
      rate: rate,
      supportPerHour: supportPerHour,
      selfPerHour: selfPerHour,
      multiDiscountPerHour: multiDiscountPerHour,
      hours: hours,
      monthlyFee: fee * hours,
      monthlySupport: supportPerHour * hours,
      monthlySelf: selfPerHour * hours,
      yearlySelf: selfPerHour * hours * 12
    };
  }

  /** 어린이집 재원 시 부모급여 현금 차액 (2026년). */
  function parentalGap(age) {
    if (String(age) === "0") {
      return {
        age: 0,
        parental: 1000000,
        childcare: 584000,
        gap: 416000,
        note: "0세반: 보육료 584,000원 + 부모급여 차액 416,000원"
      };
    }
    return {
      age: 1,
      parental: 500000,
      childcare: 515000,
      gap: 0,
      note: "1세반: 보육료 515,000원으로 부모급여 500,000원을 넘어 현금 차액 없음"
    };
  }

  FK.MEDIAN_2026 = MEDIAN;
  FK.judgeCareType = judgeType;
  FK.computeCare = computeCare;
  FK.parentalGap = parentalGap;

  /* ---------- 화면 연결 ---------- */

  function byId(id) { return document.getElementById(id); }

  function render() {
    var form = byId("careForm");
    if (!form) return;

    var result = computeCare({
      householdSize: byId("householdSize").value,
      income: byId("monthlyIncome").value,
      childGroup: byId("childGroup").value,
      service: byId("serviceType").value,
      hours: byId("careHours").value,
      multiChild: byId("multiChild").checked
    });

    byId("careType").textContent = result.judge.label + " (" + result.judge.range + ")";
    byId("carePct").textContent = result.judge.pct.toFixed(1) + "%";
    byId("careMedian").textContent = FK.won(result.judge.median);
    byId("careFee").textContent = FK.won(result.fee);
    byId("careRate").textContent = result.rate + "%";
    byId("careSupport").textContent = FK.won(result.supportPerHour);
    byId("careSelf").textContent = FK.won(result.selfPerHour);
    byId("careMonthlySupport").textContent = FK.won(result.monthlySupport);
    byId("careMonthlySelf").textContent = FK.won(result.monthlySelf);
    byId("careYearlySelf").textContent = FK.won(result.yearlySelf);
    byId("careHoursText").textContent = result.hours + "시간";
    byId("careDiscount").textContent = result.multiDiscountPerHour > 0
      ? "시간당 " + FK.won(result.multiDiscountPerHour) + " 할인 적용"
      : "다자녀 할인 미적용";

    var note = byId("careNote");
    if (note) {
      note.textContent = result.judge.idx >= 3
        ? "중위소득 150%를 넘으면 지원 비율이 크게 낮아집니다. 지자체의 추가 지원(다자녀·인구감소지역)이 있는지 함께 확인하세요."
        : "정부지원금은 시간당 요금에 지원 비율을 곱해 계산했습니다. 실제 청구액은 아이돌보미 매칭·야간·휴일 할증에 따라 달라집니다.";
    }
  }

  function renderGap() {
    var select = byId("gapAge");
    if (!select) return;
    var gap = parentalGap(select.value);
    byId("gapParental").textContent = FK.won(gap.parental);
    byId("gapChildcare").textContent = FK.won(gap.childcare);
    byId("gapAmount").textContent = FK.won(gap.gap);
    byId("gapNote").textContent = gap.note;
  }

  FK.renderCare = render;
  FK.renderParentalGap = renderGap;

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("DOMContentLoaded", function () {
      var form = byId("careForm");
      if (form) {
        form.addEventListener("input", render);
        form.addEventListener("change", render);
        form.addEventListener("submit", function (event) {
          event.preventDefault();
          render();
        });
        render();
      }
      var gap = byId("gapAge");
      if (gap) {
        gap.addEventListener("change", renderGap);
        renderGap();
      }
    });
  }
})();
