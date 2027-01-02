/**
 * PriceHub Egypt — Interactive Cash vs Installment Calculator (/tools/cash-vs-installment)
 * Pure MSA Arabic, localStorage last-calculation persistence, GA4 calculator_calculate event (zero PII),
 * and compliant live Amazon Egypt check link (tag=samotech-21, rel="noopener noreferrer sponsored").
 */
import {
  calculateCashVsInstallment,
  buildAmazonEgyptSearchUrl
} from '../lib/pricehub-core.mjs?v=20261227-4';

const LAST_CALC_STORAGE_KEY = 'pricehub_cash_calc_last_v1';

const currencyFmt = new Intl.NumberFormat('ar-EG', {
  style: 'currency',
  currency: 'EGP',
  maximumFractionDigits: 0
});

const pctFmt = new Intl.NumberFormat('ar-EG', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
});

function trackCalcEvent(result) {
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'calculator_calculate', {
        months: result.months,
        calc_mode: result.mode,
        has_admin_fee: result.adminFeePercent > 0,
        verdict: result.verdictCode
      });
    }
  } catch {
    // Analytics must never block UX
  }
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(LAST_CALC_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveLastState(payload) {
  try {
    localStorage.setItem(LAST_CALC_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

function initCalculator() {
  const form = document.getElementById('cash-installment-form');
  if (!form) return;

  const cashInput = document.getElementById('calc-cash-price');
  const modeMonthlyRadio = document.getElementById('calc-mode-monthly');
  const modeTotalRadio = document.getElementById('calc-mode-total');
  const monthlyGroup = document.getElementById('calc-monthly-group');
  const totalGroup = document.getElementById('calc-total-group');
  const monthlyInput = document.getElementById('calc-monthly-amount');
  const totalInput = document.getElementById('calc-total-amount');
  const monthsSelect = document.getElementById('calc-months');
  const downInput = document.getElementById('calc-down-payment');
  const adminFeeInput = document.getElementById('calc-admin-fee');
  const cashDiscountInput = document.getElementById('calc-cash-discount');
  const productQueryInput = document.getElementById('calc-product-query');

  const resultBox = document.getElementById('calc-result-box');
  const verdictBanner = document.getElementById('calc-verdict-banner');
  const outTotalInstallment = document.getElementById('out-total-installment');
  const outEffectiveCash = document.getElementById('out-effective-cash');
  const outDiffEgp = document.getElementById('out-diff-egp');
  const outMarkupPct = document.getElementById('out-markup-pct');
  const outEffectiveApr = document.getElementById('out-effective-apr');
  const outAdminFee = document.getElementById('out-admin-fee');
  const outEffectiveMonthly = document.getElementById('out-effective-monthly');
  const outSavedNote = document.getElementById('calc-saved-note');
  const amazonCheckBtn = document.getElementById('calc-amazon-live-btn');
  const resetBtn = document.getElementById('calc-reset-btn');

  function getMode() {
    return modeTotalRadio && modeTotalRadio.checked ? 'total' : 'monthly';
  }

  function syncModeFields() {
    const mode = getMode();
    if (monthlyGroup) monthlyGroup.classList.toggle('hidden', mode !== 'monthly');
    if (totalGroup) totalGroup.classList.toggle('hidden', mode !== 'total');
  }

  function updateAmazonLink() {
    if (!amazonCheckBtn) return;
    const q = (productQueryInput?.value || '').trim();
    const targetUrl = buildAmazonEgyptSearchUrl(q || 'موبايل');
    amazonCheckBtn.setAttribute('href', targetUrl);
    amazonCheckBtn.textContent = q ? 'ابحث عن الموديل على أمازون مصر ↗' : 'ابحث عن موبايلات على أمازون مصر ↗';
  }

  function readInputs() {
    return {
      cashPrice: Number(cashInput?.value || 0),
      mode: getMode(),
      monthlyInstallment: Number(monthlyInput?.value || 0),
      totalInstallmentPrice: Number(totalInput?.value || 0),
      months: Number(monthsSelect?.value || 12),
      downPayment: Number(downInput?.value || 0),
      adminFeePercent: Number(adminFeeInput?.value || 0),
      cashDiscountAmount: Number(cashDiscountInput?.value || 0),
      productQuery: (productQueryInput?.value || '').trim()
    };
  }

  function renderResult(res, { shouldTrack = false, shouldSave = false, inputs = null } = {}) {
    if (!resultBox || !verdictBanner) return;

    if (!res.valid) {
      verdictBanner.className = 'calc-verdict calc-verdict-warn';
      verdictBanner.textContent =
        res.error === 'invalid_cash_price'
          ? 'يرجى إدخال السعر النقدي (الكاش) بالجنيه المصري برقم أكبر من صفر.'
          : 'يرجى إدخال مبلغ القسط الشهري أو إجمالي سعر التقسيط برقم أكبر من صفر.';
      if (outTotalInstallment) outTotalInstallment.textContent = '—';
      if (outEffectiveCash) outEffectiveCash.textContent = '—';
      if (outDiffEgp) outDiffEgp.textContent = '—';
      if (outMarkupPct) outMarkupPct.textContent = '—';
      if (outEffectiveApr) outEffectiveApr.textContent = '—';
      if (outAdminFee) outAdminFee.textContent = '—';
      if (outEffectiveMonthly) outEffectiveMonthly.textContent = '—';
      return;
    }

    if (outTotalInstallment) outTotalInstallment.textContent = currencyFmt.format(res.totalInstallmentCost);
    if (outEffectiveCash) outEffectiveCash.textContent = currencyFmt.format(res.effectiveCashPrice);
    if (outAdminFee) outAdminFee.textContent = currencyFmt.format(res.adminFeeAmount);
    if (outEffectiveMonthly) outEffectiveMonthly.textContent = `${currencyFmt.format(res.effectiveMonthlyPayment)} / شهر`;

    const absDiff = Math.abs(res.differenceEgp);
    if (outDiffEgp) {
      outDiffEgp.textContent =
        res.verdictCode === 'equal'
          ? '0 ج.م'
          : `${res.differenceEgp > 0 ? '+' : '−'}${currencyFmt.format(absDiff)}`;
    }
    if (outMarkupPct) {
      outMarkupPct.textContent = `${res.markupPercent > 0 ? '+' : ''}${pctFmt.format(res.markupPercent)}%`;
    }
    if (outEffectiveApr) {
      outEffectiveApr.textContent =
        res.effectiveAnnualCostPercent > 0
          ? `${pctFmt.format(res.effectiveAnnualCostPercent)}% سنويًا`
          : '0.0% سنويًا';
    }

    if (res.verdictCode === 'cash_cheaper') {
      verdictBanner.className = 'calc-verdict calc-verdict-cash';
      verdictBanner.textContent = `الدفع النقدي (الكاش) أوفر بـ ${currencyFmt.format(absDiff)} مقارنة بإجمالي تكلفة التقسيط (بزيادة فعلية ${pctFmt.format(res.markupPercent)}% ومعدل تكلفة سنوي تقريبي ${pctFmt.format(res.effectiveAnnualCostPercent)}%).`;
    } else if (res.verdictCode === 'equal') {
      verdictBanner.className = 'calc-verdict calc-verdict-equal';
      verdictBanner.textContent = 'التقسيط بدون تكلفة إضافية فعلية مقارنة بالسعر النقدي (تأكّد من عدم وجود رسوم تأمين أو إصدار إضافية لدى الجهة الممولة).';
    } else {
      verdictBanner.className = 'calc-verdict calc-verdict-installment';
      verdictBanner.textContent = `إجمالي عرض التقسيط أقل من السعر النقدي المدخل بـ ${currencyFmt.format(absDiff)} — تحقّق من شروط العرض والمصاريف الإدارية والضمان قبل التعاقد.`;
    }

    if (shouldSave && inputs) {
      saveLastState({ ...inputs, savedAt: new Date().toISOString() });
      if (outSavedNote) {
        outSavedNote.textContent = 'تم حفظ آخر عملية حسابية محليًا على جهازك للرجوع إليها لاحقًا.';
      }
    }
    if (shouldTrack) {
      trackCalcEvent(res);
    }
  }

  function runCalculation({ shouldTrack = false, shouldSave = true } = {}) {
    syncModeFields();
    updateAmazonLink();
    const inputs = readInputs();
    const res = calculateCashVsInstallment(inputs);
    renderResult(res, { shouldTrack, shouldSave, inputs });
  }

  // Restore last calculation if present
  const saved = loadSavedState();
  if (saved && typeof saved === 'object') {
    if (cashInput && saved.cashPrice) cashInput.value = String(saved.cashPrice);
    if (saved.mode === 'total' && modeTotalRadio) {
      modeTotalRadio.checked = true;
    } else if (modeMonthlyRadio) {
      modeMonthlyRadio.checked = true;
    }
    if (monthlyInput && saved.monthlyInstallment) monthlyInput.value = String(saved.monthlyInstallment);
    if (totalInput && saved.totalInstallmentPrice) totalInput.value = String(saved.totalInstallmentPrice);
    if (monthsSelect && saved.months) monthsSelect.value = String(saved.months);
    if (downInput && saved.downPayment !== undefined) downInput.value = String(saved.downPayment);
    if (adminFeeInput && saved.adminFeePercent !== undefined) adminFeeInput.value = String(saved.adminFeePercent);
    if (cashDiscountInput && saved.cashDiscountAmount !== undefined) cashDiscountInput.value = String(saved.cashDiscountAmount);
    if (productQueryInput && saved.productQuery) productQueryInput.value = String(saved.productQuery);
    if (outSavedNote) {
      outSavedNote.textContent = 'تم استرجاع آخر عملية حسابية محفوظة محليًا على جهازك.';
    }
  }

  // Deep-link prefill from product pages (?cash=25000&name=... or ?price=25000&name=...)
  const urlParams = new URLSearchParams(window.location.search);
  const queryPrice = Number(urlParams.get('cash') || urlParams.get('price') || 0);
  const queryName = (urlParams.get('name') || '').trim();
  if (Number.isFinite(queryPrice) && queryPrice > 0 && cashInput) {
    cashInput.value = String(Math.round(queryPrice));
    const monthsVal = Number(monthsSelect?.value || 12) || 12;
    if (monthlyInput) monthlyInput.value = String(Math.round(queryPrice / monthsVal));
    if (totalInput) totalInput.value = String(Math.round(queryPrice));
    if (queryName && productQueryInput) productQueryInput.value = queryName;
    if (outSavedNote) {
      outSavedNote.textContent = 'تم تعبئة السعر النقدي مباشرة من صفحة المنتج — عدّل القسط الشهري أو المصاريف الإدارية للمقارنة الفورية.';
    }
  }

  // Preset quick scenarios (e.g., 0% interest + 10% admin fee trap)
  for (const presetBtn of document.querySelectorAll('.calc-example-btn')) {
    presetBtn.addEventListener('click', () => {
      const cash = presetBtn.dataset.cash || '20000';
      const mode = presetBtn.dataset.mode || 'monthly';
      const monthly = presetBtn.dataset.monthly || '1667';
      const total = presetBtn.dataset.total || '20000';
      const months = presetBtn.dataset.months || '12';
      const admin = presetBtn.dataset.admin || '10';
      const down = presetBtn.dataset.down || '0';
      const discount = presetBtn.dataset.discount || '0';

      if (cashInput) cashInput.value = cash;
      if (mode === 'total' && modeTotalRadio) modeTotalRadio.checked = true;
      else if (modeMonthlyRadio) modeMonthlyRadio.checked = true;
      if (monthlyInput) monthlyInput.value = monthly;
      if (totalInput) totalInput.value = total;
      if (monthsSelect) monthsSelect.value = months;
      if (downInput) downInput.value = down;
      if (adminFeeInput) adminFeeInput.value = admin;
      if (cashDiscountInput) cashDiscountInput.value = discount;
      runCalculation({ shouldTrack: true, shouldSave: true });
    });
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    runCalculation({ shouldTrack: true, shouldSave: true });
  });

  for (const el of [
    cashInput,
    modeMonthlyRadio,
    modeTotalRadio,
    monthlyInput,
    totalInput,
    monthsSelect,
    downInput,
    adminFeeInput,
    cashDiscountInput,
    productQueryInput
  ]) {
    if (!el) continue;
    el.addEventListener('input', () => runCalculation({ shouldTrack: false, shouldSave: true }));
    el.addEventListener('change', () => runCalculation({ shouldTrack: false, shouldSave: true }));
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (cashInput) cashInput.value = '20000';
      if (modeMonthlyRadio) modeMonthlyRadio.checked = true;
      if (monthlyInput) monthlyInput.value = '1667';
      if (totalInput) totalInput.value = '20000';
      if (monthsSelect) monthsSelect.value = '12';
      if (downInput) downInput.value = '0';
      if (adminFeeInput) adminFeeInput.value = '10';
      if (cashDiscountInput) cashDiscountInput.value = '0';
      if (productQueryInput) productQueryInput.value = '';
      try {
        localStorage.removeItem(LAST_CALC_STORAGE_KEY);
      } catch {}
      if (outSavedNote) outSavedNote.textContent = 'تمت إعادة ضبط الحاسبة إلى المثال الافتراضي.';
      runCalculation({ shouldTrack: false, shouldSave: false });
    });
  }

  // Initial render (without firing GA4 until user interacts/submits)
  runCalculation({ shouldTrack: false, shouldSave: false });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCalculator);
} else {
  initCalculator();
}
