// All times are human-occupied minutes. Background machine time only counts
// when it prevents the person using their computer for other work.
const limits = {
  runsPerDay: [0, 1000],
  workingDays: [1, 31],
  manualMinutes: [0, 1440],
  occupiedMinutes: [0, 1440],
  setupMinutes: [0, 100000],
  maintenanceMinutes: [0, 100000]
};

export function calculateSavings(input) {
  for (const [key, [min, max]] of Object.entries(limits)) {
    if (!Number.isFinite(input[key]) || input[key] < min || input[key] > max) return null;
  }
  if (!Number.isInteger(input.workingDays)) return null;
  const runs = input.runsPerDay * input.workingDays;
  const manual = runs * input.manualMinutes;
  const remaining = runs * input.occupiedMinutes;
  const recurring = manual - remaining - input.maintenanceMinutes;
  return {
    runs,
    manual,
    remaining,
    recurring,
    firstMonth: recurring - input.setupMinutes,
    // Maintenance is spread evenly through each estimated working month.
    // With no ongoing saving, setup can never earn back its time cost.
    breakEvenMonths: recurring > 0 ? input.setupMinutes / recurring : null
  };
}

export function timeWords(minutes) {
  if (minutes === 0) return '0 min';
  const absolute = Math.abs(minutes);
  if (absolute < 0.1) return minutes < 0 ? 'Under 0.1 min extra' : 'Under 0.1 min';
  const sign = minutes < 0 ? '−' : '';
  if (absolute < 60) return `${sign}${Number(absolute.toFixed(1))} min`;
  const rounded = Math.round(absolute);
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return `${sign}${hours} h${rest ? ` ${rest} min` : ''}`;
}

export function mountSavingsCalculator(document) {
  const calculator = document.querySelector('[data-savings-calculator]');
  if (!calculator) return;
  const fields = {
    runsPerDay: 'calc-runs', workingDays: 'calc-days', manualMinutes: 'calc-manual',
    occupiedMinutes: 'calc-occupied', setupMinutes: 'calc-setup', maintenanceMinutes: 'calc-maintenance'
  };
  const controls = Object.fromEntries(Object.entries(fields).map(([key, id]) => [key, document.getElementById(id)]));
  const result = document.getElementById('calc-result');
  const error = document.getElementById('calc-error');
  const first = document.getElementById('calc-first');
  const recurring = document.getElementById('calc-recurring');
  const breakEven = document.getElementById('calc-break-even');
  const explanation = document.getElementById('calc-explanation');
  function update() {
    const input = Object.fromEntries(Object.entries(controls).map(([key, control]) => [key, control.valueAsNumber]));
    const savings = calculateSavings(input);
    const valid = savings !== null;
    error.hidden = valid;
    result.hidden = !valid;
    if (!valid) return;
    first.textContent = timeWords(savings.firstMonth);
    recurring.textContent = timeWords(savings.recurring);
    if (savings.breakEvenMonths === null) {
      breakEven.textContent = 'No break-even at these values';
    } else if (savings.breakEvenMonths === 0) {
      breakEven.textContent = 'No setup time to recover';
    } else if (savings.breakEvenMonths < 0.1) {
      breakEven.textContent = 'Under 0.1 months';
    } else {
      breakEven.textContent = `About ${Number(savings.breakEvenMonths.toFixed(1))} months`;
    }
    explanation.textContent = savings.recurring <= 0
      ? 'This task would not save time at these values.'
      : savings.firstMonth < 0
        ? 'Setup takes longer than the first month to earn back. Later months can still save time.'
        : 'Setup is counted once. Remaining work and maintenance are counted every month.';
  }
  for (const control of Object.values(controls)) control.addEventListener('input', update);
  update();
}
