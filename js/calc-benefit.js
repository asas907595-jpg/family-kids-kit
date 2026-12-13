/* ==========================================================================
   계산기 1 — 부모급여·아동수당·양육수당 총수령액
   2026년 보건복지부 기준 단가를 사용합니다.
   - 부모급여: 0세 월 100만원 / 1세 월 50만원
   - 어린이집: 0세반 584,000원 / 1세반 515,000원 / 2세반 426,000원 / 3~5세반 280,000원
   - 유아학비: 사립 280,000원 / 국공립 100,000원
   - 가정양육수당: 24~86개월 미만 월 100,000원
   - 아동수당: 만 9세 미만(0~107개월) 월 100,000원
   ========================================================================== */
(function () {
  "use strict";

  var FK = (typeof window !== "undefined" ? window : this).FK;
  if (!FK) return;

  var R = {
    parental0: 1000000,
    parental1: 500000,
    childcare0: 584000,
    childcare1: 515000,
    childcare2: 426000,
    childcare3to5: 280000,
    kindergartenPrivate: 280000,
    kindergartenPublic: 100000,
    homeAllowance: 100000,
    childAllowance: 100000,
    firstMeetFirst: 2000000,
    firstMeetOther: 3000000,
    horizon: 108
  };

  var BANDS = [
    { key: "m0", label: "만 0세 (0~11개월)", from: 0, to: 11 },
    { key: "m1", label: "만 1세 (12~23개월)", from: 12, to: 23 },
    { key: "m2", label: "만 2세 (24~35개월)", from: 24, to: 35 },
    { key: "m3", label: "만 3~5세 (36~71개월)", from: 36, to: 71 },
    { key: "m4", label: "만 6~7세 (72~85개월)", from: 72, to: 85 },
    { key: "m5", label: "만 8세 이후 (86개월~)", from: 86, to: 107 }
  ];

  function isDaycare(care) { return care === "daycare"; }
  function isKindergarten(care) { return care === "kindergarten_private" || care === "kindergarten_public"; }

  /** 특정 월령(0부터 시작)에 받는 지원을 현금/바우처로 나눠 계산합니다. */
  function monthlyAt(month, care) {
    var out = {
      parental: 0,
      childcare: 0,
      allowance: 0,
      childAllowance: 0,
      cash: 0,
      voucher: 0,
      total: 0
    };
    if (month < 0) return out;

    if (month < 12) {
      out.parental = R.parental0;
      if (isDaycare(care)) {
        out.voucher = R.childcare0;
        out.cash = R.parental0 - R.childcare0; // 416,000원
      } else {
        out.cash = R.parental0;
      }
    } else if (month < 24) {
      out.parental = R.parental1;
      if (isDaycare(care)) {
        out.childcare = R.childcare1; // 515,000원 — 부모급여보다 커서 현금 차액 없음
        out.voucher = R.childcare1;
        out.cash = 0;
      } else {
        out.cash = R.parental1;
      }
    } else if (month < 36) {
      if (isDaycare(care)) {
        out.childcare = R.childcare2;
        out.voucher = R.childcare2;
      } else {
        out.allowance = R.homeAllowance;
        out.cash = R.homeAllowance;
      }
    } else if (month < 72) {
      if (isDaycare(care)) {
        out.childcare = R.childcare3to5;
        out.voucher = R.childcare3to5;
      } else if (care === "kindergarten_private") {
        out.childcare = R.kindergartenPrivate;
        out.voucher = R.kindergartenPrivate;
      } else if (care === "kindergarten_public") {
        out.childcare = R.kindergartenPublic;
        out.voucher = R.kindergartenPublic;
      } else {
        out.allowance = R.homeAllowance;
        out.cash = R.homeAllowance;
      }
    } else if (month < 86) {
      if (!isDaycare(care) && !isKindergarten(care)) {
        out.allowance = R.homeAllowance;
        out.cash = R.homeAllowance;
      }
    }

    // 부모급여와 보육료는 같은 재원을 나눠 받는 구조이므로 큰 쪽만 인정합니다.
    var core = Math.max(out.parental, out.childcare) + out.allowance;
    out.childAllowance = month < R.horizon ? R.childAllowance : 0;
    out.cash += out.childAllowance;
    out.total = core + out.childAllowance;
    return out;
  }

  function sumRange(from, to, care) {
    var sum = 0;
    for (var m = from; m <= to; m++) sum += monthlyAt(m, care).total;
    return sum;
  }

  /** 전체 계산. birth/ref는 'YYYY-MM-DD'. */
  function computeBenefit(options) {
    var opts = options || {};
    var birth = FK.parseDate(opts.birth);
    var ref = FK.parseDate(opts.ref) || FK.parseDate(FK.todayString());
    var care = opts.care || "home";
    var order = opts.order === "first" ? "first" : "other";

    if (!birth) {
      return { valid: false, reason: "생년월일을 확인해 주세요." };
    }
    var ageMonths = FK.ageInMonths(birth, ref);
    var cappedAge = Math.min(ageMonths, R.horizon);
    var lifetime = sumRange(0, R.horizon - 1, care);
    var past = sumRange(0, cappedAge - 1, care);
    var future = sumRange(cappedAge, R.horizon - 1, care);
    var firstMeet = order === "first" ? R.firstMeetFirst : R.firstMeetOther;
    var current = monthlyAt(cappedAge, care);
    var remainingMonths = Math.max(0, R.horizon - cappedAge);

    var bands = [];
    for (var i = 0; i < BANDS.length; i++) {
      var b = BANDS[i];
      var bandTotal = sumRange(b.from, b.to, care);
      var sample = monthlyAt(b.from, care);
      bands.push({
        label: b.label,
        months: b.to - b.from + 1,
        monthly: sample.total,
        total: bandTotal
      });
    }

    return {
      valid: true,
      ageMonths: ageMonths,
      care: care,
      order: order,
      firstMeet: firstMeet,
      lifetime: lifetime + firstMeet,
      monthlySupport: lifetime,
      past: past,
      future: future,
      current: current,
      remainingMonths: remainingMonths,
      futureAverage: remainingMonths ? future / remainingMonths : 0,
      bands: bands,
      targetDate: FK.addDays(FK.addMonths(birth, R.horizon), -1)
    };
  }

  FK.RULES_BENEFIT = R;
  FK.monthlyBenefitAt = monthlyAt;
  FK.computeBenefit = computeBenefit;

  /* ---------- 화면 연결 ---------- */

  function byId(id) { return document.getElementById(id); }

  function careLabel(care) {
    if (care === "daycare") return "어린이집";
    if (care === "kindergarten_private") return "사립 유치원";
    if (care === "kindergarten_public") return "국공립 유치원";
    return "가정양육";
  }

  function render() {
    var form = byId("benefitForm");
    if (!form) return;

    var result = computeBenefit({
      birth: byId("birthDate").value,
      ref: byId("refDate").value,
      care: byId("careType").value,
      order: byId("birthOrder").value
    });

    var error = byId("formError");
    var body = byId("bandBody");

    if (!result.valid) {
      if (error) { error.textContent = result.reason; error.hidden = false; }
      return;
    }
    if (error) error.hidden = true;

    byId("resultFuture").textContent = FK.won(result.future);
    byId("resultLifetime").textContent = FK.won(result.lifetime);
    byId("resultPast").textContent = FK.won(result.past);
    byId("resultMonthly").textContent = FK.won(result.current.total);
    byId("resultCash").textContent = FK.won(result.current.cash);
    byId("resultVoucher").textContent = FK.won(result.current.voucher);
    byId("resultUntil").textContent = result.remainingMonths + "개월";
    byId("resultAvg").textContent = FK.won(result.futureAverage);
    byId("resultAge").textContent = result.ageMonths + "개월";
    byId("resultCareLabel").textContent = careLabel(result.care);
    byId("resultDate").textContent = result.targetDate;

    if (body) {
      var html = "";
      for (var i = 0; i < result.bands.length; i++) {
        var b = result.bands[i];
        html += "<tr><th scope=\"row\">" + b.label + "</th><td class=\"num\">" +
          FK.won(b.monthly) + "</td><td class=\"num\">" + b.months + "개월</td><td class=\"num\">" +
          FK.won(b.total) + "</td></tr>";
      }
      body.innerHTML = html;
    }

    var note = byId("resultNote");
    if (note) {
      note.textContent = "첫만남이용권 " + FK.won(result.firstMeet) +
        "(출생 1회)을 포함한 금액입니다. 지금까지 받은 금액은 현재 양육 형태가 과거에도 같았다고 가정해 계산했습니다.";
    }
  }

  FK.renderBenefit = render;

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("DOMContentLoaded", function () {
      var form = byId("benefitForm");
      if (!form) return;
      var ref = byId("refDate");
      if (ref && !ref.value) ref.value = FK.todayString();
      form.addEventListener("input", render);
      form.addEventListener("change", render);
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        render();
      });
      render();
    });
  }
})();
