const login = document.getElementById('login');
const password = document.getElementById('password');
const dashboard = document.getElementById('dashboard');
const logout = document.getElementById('logout');
const notice = document.getElementById('notice');
const number = new Intl.NumberFormat();
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

const apiBase = location.pathname.startsWith('/tools/kdp-cover-fixer') ? '/tools/kdp-cover-fixer' : '';

async function request(action, data) {
  const response = await fetch(apiBase + '/api/owner/' + action, data === undefined ? { cache: 'no-store' } : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  const body = await response.json();
  if (!response.ok) throw Object.assign(new Error(body.error || 'Request failed.'), { status: response.status });
  return body;
}

function message(text, error = false) {
  notice.textContent = text;
  notice.classList.toggle('error', error);
}

function fillRows(id, rows, columns) {
  const tbody = document.getElementById(id);
  tbody.replaceChildren();
  if (!rows.length) {
    const cell = tbody.insertRow().insertCell();
    cell.colSpan = columns;
    cell.textContent = 'No activity yet.';
    return;
  }
  for (const values of rows) {
    const row = tbody.insertRow();
    for (const value of values) row.insertCell().textContent = value;
    row.lastElementChild.className = 'num';
  }
}

async function load() {
  try {
    const data = await request('stats');
    const { totals, daily, paths, purchases } = data;
    document.getElementById('views').textContent = number.format(daily.reduce((sum, item) => sum + item.views, 0));
    document.getElementById('customers').textContent = number.format(totals.customers);
    document.getElementById('orders').textContent = number.format(totals.orders);
    document.getElementById('gross').textContent = money.format(totals.gross_cents / 100);
    fillRows('daily', daily.map(item => [item.day, number.format(item.views)]), 2);
    fillRows('paths', paths.map(item => [item.path, number.format(item.views)]), 2);
    fillRows('purchases', purchases.map(item => [
      item.paid_at.slice(0, 10), item.email || 'Unavailable', item.order_id, item.capture_id, money.format(item.amount_cents / 100)
    ]), 5);
    login.hidden = true;
    dashboard.hidden = false;
    logout.hidden = false;
    message('');
  } catch (error) {
    dashboard.hidden = true;
    logout.hidden = true;
    login.hidden = error.status !== 401;
    message(error.status === 401 ? 'Sign in to view visits and purchase records.' : 'The dashboard is temporarily unavailable.', error.status !== 401);
  }
}

login.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = login.querySelector('button');
  submit.disabled = true;
  try {
    await request('login', { password: password.value });
    password.value = '';
    await load();
  } catch (error) {
    message(error.status === 401 ? 'The password was incorrect.' : 'Sign-in is temporarily unavailable.', true);
  } finally {
    submit.disabled = false;
  }
});

logout.addEventListener('click', async () => {
  logout.disabled = true;
  try {
    await request('logout', {});
    for (const id of ['daily', 'paths', 'purchases']) document.getElementById(id).replaceChildren();
    await load();
  } catch {
    message('Could not sign out. Please try again.', true);
  } finally {
    logout.disabled = false;
  }
});

void load();
