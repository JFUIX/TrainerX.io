const currency = document.querySelector('#pricing-currency');
const priceStatus = document.querySelector('#pricing-status');
const countryCurrencies = {PK:'PKR', US:'USD', GB:'GBP', AE:'AED', SA:'SAR', QA:'QAR', KW:'KWD', CA:'CAD', AU:'AUD',
  DE:'EUR', FR:'EUR', IT:'EUR', ES:'EUR', IE:'EUR', NL:'EUR', PT:'EUR', BE:'EUR', AT:'EUR', FI:'EUR', GR:'EUR'};
const basePrices = [2999, 4999, 7999];
let priceRequest;

function updatePrices(values, code) {
  const format = new Intl.NumberFormat(undefined, {
    style:'currency', currency:code, currencyDisplay:'code',
    ...(code === 'PKR' ? {maximumFractionDigits:0, minimumFractionDigits:0} : {})
  });
  document.querySelectorAll('[data-price]').forEach((element, index) => {
    element.textContent = values ? format.format(values[index]) : 'Unavailable';
  });
}

async function showPrices() {
  const code = currency.value;
  if (code === 'PKR') {
    updatePrices(basePrices, code);
    priceStatus.textContent = '';
    return;
  }
  priceStatus.textContent = 'Getting the latest available conversion…';
  document.querySelectorAll('[data-price]').forEach(element => { element.textContent = '…'; });
  try {
    priceRequest ??= fetch('/public-prices').then(response => {
      if (!response.ok) throw new Error('Prices unavailable');
      return response.json();
    }).catch(error => {priceRequest = undefined; throw error;});
    const {prices, updated} = await priceRequest;
    if (code !== currency.value) return;
    updatePrices(prices[code], code);
    priceStatus.textContent = Number.isFinite(updated)
      ? 'Estimated conversion · Rate date ' + new Intl.DateTimeFormat(undefined, {dateStyle:'medium', timeZone:'UTC'}).format(updated * 1000)
      : 'Estimated conversion';
  } catch {
    if (code !== currency.value) return;
    updatePrices(null, code);
    priceStatus.textContent = 'Conversion temporarily unavailable. Select PKR to see base prices.';
  }
}

let selected;
try {selected = localStorage.getItem('trainerx-price-currency');} catch {}
const region = new Intl.Locale(navigator.language).region;
const available = Array.from(currency.options, option => option.value);
currency.value = available.includes(selected) ? selected : countryCurrencies[region] ?? 'PKR';
currency.addEventListener('change', () => {
  try {localStorage.setItem('trainerx-price-currency', currency.value);} catch {}
  void showPrices();
});
void showPrices();
