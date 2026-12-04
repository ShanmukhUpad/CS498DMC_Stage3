// The questions. Each one calls its own route in app.py (/api/<id>)
// and draws its rows in the form that suits the answer.
const QUERIES = [
  {
    id: 'thread',
    title: 'Reply thread',
    description: 'Finds the reply thread around a user’s tweets',
    input: { name: 'screen_name', label: 'Screen name', value: 'blcklcfr', hint: 'Without the @, capitals must match' },
    draw: drawThread,
  },
  {
    id: 'countries',
    title: 'Most active country',
    description: 'Finds the country that sent the most tweets',
    draw: (data) => drawBoard(data, (r) => r.country, null, (r) => `${r.country} sent the most tweets, ${fmt(r.tweetCount)}`),
  },
  {
    id: 'users',
    title: 'Most active user',
    description: 'Finds the user who posted the most tweets',
    draw: (data) => drawBoard(data, (r) => r.name, (r) => `@${r.screenName}`, (r) => `${r.name} posted the most, ${fmt(r.tweetCount)} tweets`),
  },
  {
    id: 'hashtags',
    title: 'Trending hashtags',
    description: 'Counts the tweets for each hashtag, top 100',
    draw: (data) => drawBoard(data, (r) => `#${r._id}`, null, (r) => `#${r._id} was used the most, in ${fmt(r.tweetCount)} tweets`),
  },
  {
    id: 'trios',
    title: 'Reply trios',
    description: 'Finds groups of three users who all replied to each other',
    draw: drawTrios,
  },
  {
    id: 'engagement',
    title: 'Verified accounts',
    description: 'Shows the percentage of each tweet type for every verified user',
    draw: drawShares,
  },
];

const $ = (id) => document.getElementById(id);
const fmt = (n) => new Intl.NumberFormat('en-US').format(n);
const saved = new Map(); // last answer per question, kept while switching
let current = QUERIES[0];

// Small element builder: el('p', {class: 'x'}, 'text', child)
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value != null && value !== false) node.setAttribute(key, value);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

// Status line in the header
fetch('/api/status')
  .then((res) => res.json().then((body) => (res.ok ? body : Promise.reject(body))))
  .then((body) => { $('status').textContent = `${fmt(body.tweets)} tweets loaded`; })
  .catch(() => {
    $('status').classList.add('is-error');
    $('status').textContent = 'Can’t reach the database';
  });

// Question picker
$('picker').append(...QUERIES.map((q) =>
  el('li', {}, el('a', { href: `?q=${q.id}`, 'data-id': q.id }, q.title))));
$('picker').addEventListener('click', (e) => {
  const link = e.target.closest('a[data-id]');
  if (!link) return;
  e.preventDefault();
  choose(link.dataset.id, null);
  history.pushState(null, '', `?q=${current.id}`);
});

function choose(id, value) {
  current = QUERIES.find((q) => q.id === id) || QUERIES[0];
  for (const link of $('picker').querySelectorAll('a')) {
    if (link.dataset.id === current.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = `${current.title}, Eurovision 2018 tweets`;
  $('question').textContent = current.description;

  const input = current.input;
  $('fields').replaceChildren(...(input ? [el('div', { class: 'field' },
    el('label', { for: 'input' }, input.label),
    el('input', { id: 'input', name: input.name, value: value || input.value, autocomplete: 'off', spellcheck: 'false', 'aria-describedby': 'hint' }))] : []));
  $('hint').textContent = input ? input.hint : '';
  $('form').hidden = false;

  const last = saved.get(current.id);
  if (last) show(last);
  else note('Press Run to see the answer');
}

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  run();
});

async function run() {
  const query = current;
  const params = new URLSearchParams({ q: query.id });
  if (query.input) params.set(query.input.name, $('input').value.trim() || query.input.value);
  history.replaceState(null, '', `?${params}`);
  params.delete('q');

  busy(true);
  note('Asking the database…');
  try {
    const res = await fetch(`/api/${query.id}?${params}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `The server answered ${res.status}`);
    data.asked = params.get('screen_name');
    saved.set(query.id, data);
    if (current === query) show(data);
  } catch (err) {
    if (current === query) failed(err.message);
  } finally {
    busy(false);
  }
}

function busy(on) {
  $('run').disabled = on;
  $('answer').setAttribute('aria-busy', String(on));
  $('run').textContent = on ? 'Running…' : 'Run';
}

// One quiet line in the answer area
function note(text) {
  $('answer').replaceChildren(el('p', { class: 'answer__meta' }, text));
}

function failed(message) {
  $('answer').replaceChildren(
    el('p', { class: 'answer__line answer__error', role: 'alert' }, 'The question didn’t finish'),
    el('p', { class: 'answer__meta' }, message));
}

function show(data) {
  if (!data.rows.length) {
    $('answer').replaceChildren(
      el('p', { class: 'answer__line' }, data.asked ? `No tweets from @${data.asked}` : 'Nothing found'),
      el('p', { class: 'answer__meta' }, data.asked ? 'Check the spelling and capitals, then press Run again' : 'The database has no tweets for this question'));
    return;
  }
  $('answer').replaceChildren(...current.draw(data).filter(Boolean));
}

// Countries, users and hashtags: ranked rows, bar length is the count
function drawBoard(data, name, sub, sentence) {
  const max = data.rows[0].tweetCount;
  return [
    el('p', { class: 'answer__line' }, sentence(data.rows[0])),
    data.rows.length > 1 && el('ol', { class: 'board answer__body' }, data.rows.map((r, i) =>
      el('li', {},
        el('span', { class: 'board__rank' }, i + 1),
        el('span', { class: 'board__name' }, name(r), sub ? el('small', {}, sub(r)) : null),
        el('span', { class: 'board__track', 'aria-hidden': 'true' },
          el('span', { class: 'board__bar', style: `width: ${Math.max(1, (r.tweetCount / max) * 100)}%` })),
        el('span', { class: 'board__count' }, fmt(r.tweetCount))))),
  ];
}

// Reply thread: every tweet in posting order, the asked-about user's own marked
function drawThread(data) {
  const when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
  const own = data.rows.filter((r) => r.screenName === data.asked).length;
  return [
    el('p', { class: 'answer__line' }, `${fmt(data.rows.length)} tweets in the conversation, ${fmt(own)} from @${data.asked}`),
    el('ol', { class: 'thread answer__body' }, data.rows.map((r) =>
      el('li', { class: r.screenName === data.asked ? 'is-own' : null },
        el('p', { class: 'thread__who' }, r.name, ' ', el('span', {}, `@${r.screenName}`)),
        el('p', {}, r.text),
        el('p', { class: 'thread__when' },
          el('time', { datetime: new Date(r.createdAt).toISOString() }, `${when.format(new Date(r.createdAt))} UTC`))))),
  ];
}

// Trios: three people per row
function drawTrios(data) {
  return [
    el('p', { class: 'answer__line' }, `${fmt(data.rows.length)} ${data.rows.length === 1 ? 'group of three' : 'groups of three'} all replied to one another`),
    el('ul', { class: 'trios answer__body' }, data.rows.map((r) =>
      el('li', {}, r.map((u) => el('span', {}, u.name, el('small', {}, `@${u.screenName}`)))))),
  ];
}

// Verified accounts: one row each with the percentage of each tweet type
function drawShares(data) {
  const kinds = [['simple', 'Own posts'], ['reply', 'Replies'], ['retweet', 'Retweets'], ['quote', 'Quotes']];
  return [
    el('p', { class: 'answer__line' }, `How ${fmt(data.rows.length)} verified accounts split their tweets`),
    el('div', { class: 'table-scroll answer__body', tabindex: '0', role: 'region', 'aria-label': 'Verified accounts' },
      el('table', { class: 'shares' },
        el('thead', {}, el('tr', {},
          el('th', { scope: 'col' }, 'Account'),
          el('th', { scope: 'col', class: 'num' }, 'Tweets'),
          kinds.map(([, label]) => el('th', { scope: 'col', class: 'num' }, `${label} %`)))),
        el('tbody', {}, data.rows.map((r) => el('tr', {},
          el('td', {}, r.name, el('small', {}, `@${r.screenName}`)),
          el('td', { class: 'num' }, fmt(r.total)),
          kinds.map(([k]) => el('td', { class: 'num' }, r[k].toFixed(1)))))))),
  ];
}

// Open the question named in the address bar, so a result can be bookmarked
function fromUrl() {
  const params = new URLSearchParams(location.search);
  choose(params.get('q'), params.get('screen_name'));
}
window.addEventListener('popstate', fromUrl);
fromUrl();
