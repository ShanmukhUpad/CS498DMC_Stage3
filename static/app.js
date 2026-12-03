// The questions. Each one calls its own route in app.py (/api/<id>)
// and draws its rows in the form that suits the answer.
const QUERIES = [
  {
    id: 'thread',
    title: 'Reply thread',
    question: 'What did the conversation around a user’s tweets look like?',
    how: 'Finds the user’s tweets, follows the replies down and the earlier tweets up with $graphLookup, and lists everything in the order it was posted.',
    input: { name: 'screen_name', label: 'Screen name', value: 'blcklcfr', hint: 'Without the @. Capitals must match.' },
    draw: drawThread,
  },
  {
    id: 'countries',
    title: 'Most active country',
    question: 'Which country were the most tweets sent from?',
    how: 'Only tweets with a location have a country. Those are grouped by country and counted.',
    draw: (data) => drawBoard(data, (r) => r.country, null, (r) => `${r.country} sent the most located tweets: ${fmt(r.tweetCount)}.`),
  },
  {
    id: 'users',
    title: 'Most active user',
    question: 'Who posted the most tweets?',
    how: 'Every tweet is grouped by the account that posted it and counted.',
    draw: (data) => drawBoard(data, (r) => r.name, (r) => `@${r.screenName}`, (r) => `${r.name} (@${r.screenName}) posted the most: ${fmt(r.tweetCount)} tweets.`),
  },
  {
    id: 'hashtags',
    title: 'Trending hashtags',
    question: 'Which hashtags were used the most? The top 100.',
    how: 'Each tweet’s hashtags are split out one by one, then grouped and counted. A tweet with three hashtags counts once for each.',
    draw: (data) => drawBoard(data, (r) => `#${r._id}`, null, (r) => `#${r._id} was used the most, in ${fmt(r.tweetCount)} tweets.`),
  },
  {
    id: 'trios',
    title: 'Reply trios',
    question: 'Which three people all replied to one another?',
    how: 'Each reply is matched to the tweet it answered to see who replied to whom. Pairs that replied both ways are kept, then groups of three are found.',
    draw: drawTrios,
  },
  {
    id: 'engagement',
    title: 'Verified accounts',
    question: 'How do verified accounts tweet: their own posts, replies, retweets or quotes?',
    how: 'Each verified account’s tweets are counted by kind, and each count is shown as a share of the account’s total.',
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
  .then((body) => {
    $('status').replaceChildren('Connected to ', el('strong', {}, body.database), `, ${fmt(body.tweets)} tweets loaded.`);
  })
  .catch(() => {
    $('status').classList.add('is-error');
    $('status').replaceChildren(el('strong', {}, 'Can’t reach the database.'), ' Check MONGO_URI in .env and restart python app.py.');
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
  $('question').textContent = current.question;
  $('how-short').textContent = current.how;

  const input = current.input;
  $('fields').replaceChildren(...(input ? [el('div', { class: 'field' },
    el('label', { for: 'input' }, input.label),
    el('input', { id: 'input', name: input.name, value: value || input.value, autocomplete: 'off', spellcheck: 'false', 'aria-describedby': 'hint' }))] : []));
  $('hint').textContent = input ? input.hint : '';
  $('form').hidden = false;

  const last = saved.get(current.id);
  if (last) show(last);
  else idle();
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
  loading();
  const started = performance.now();
  try {
    const res = await fetch(`/api/${query.id}?${params}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `The server answered ${res.status}.`);
    data.seconds = (performance.now() - started) / 1000;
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
  $('run').replaceChildren(...(on ? [el('span', { class: 'spinner', 'aria-hidden': 'true' }), 'Running'] : ['Run']));
}

function pipeline(steps) {
  const pre = $('pipeline-code').parentElement;
  pre.hidden = !steps;
  $('pipeline-code').textContent = steps ? JSON.stringify(steps, null, 2) : '';
  $('pipeline-note').textContent = steps
    ? 'The aggregation pipeline the server sent for this answer, stage by stage.'
    : 'Run the question to see the exact pipeline sent to MongoDB.';
}

function idle() {
  pipeline(null);
  $('answer').replaceChildren(el('div', { class: 'message' },
    el('h2', {}, 'Press Run to get the answer'),
    el('p', {}, 'Big questions read every tweet in the database, so they can take a minute.')));
}

function loading() {
  $('answer').replaceChildren(el('p', { class: 'answer__meta' }, 'Asking the database…'),
    el('ul', { class: 'board loading answer__body', 'aria-hidden': 'true' },
      [1, 2, 3, 4, 5].map(() => el('li', {}, el('span', {})))));
}

function failed(message) {
  pipeline(null);
  $('answer').replaceChildren(el('div', { class: 'message message--error', role: 'alert' },
    el('h2', {}, 'The question didn’t finish'),
    el('p', {}, 'If this mentions a connection or timeout, check MONGO_URI in .env and that your IP address is allowed in Atlas, then press Run again.'),
    el('pre', {}, message)));
}

function show(data) {
  pipeline(data.pipeline);
  if (!data.rows.length) {
    $('answer').replaceChildren(el('div', { class: 'message' },
      el('h2', {}, data.asked ? `No tweets from @${data.asked}` : 'Nothing found'),
      el('p', {}, data.asked
        ? 'Screen names have to match exactly, capitals included. Check the spelling and press Run again.'
        : 'The question ran but found nothing. Check that loader.py has loaded the tweets.')));
    return;
  }
  const meta = el('p', { class: 'answer__meta' },
    `${fmt(data.rows.length)} ${data.rows.length === 1 ? 'row' : 'rows'}, answered in ${data.seconds.toFixed(1)} s.`);
  $('answer').replaceChildren(...current.draw(data, meta).filter(Boolean));
}

// Countries, users and hashtags: the scoreboard, winner first in gold
function drawBoard(data, name, sub, sentence) {
  const top = data.rows[0];
  const max = top.tweetCount;
  return [
    el('p', { class: 'answer__line' }, sentence(top)),
    data.rows.length > 1 ? el('p', { class: 'answer__meta' }, `Showing the top ${fmt(data.rows.length)}.`) : null,
    el('ol', { class: 'board answer__body' }, data.rows.map((r, i) =>
      el('li', { class: i === 0 ? 'is-top' : null },
        el('span', { class: 'board__rank' }, i + 1),
        el('span', { class: 'board__name' }, name(r), sub ? el('small', {}, sub(r)) : null),
        el('span', { class: 'board__bar', 'aria-hidden': 'true' },
          el('span', { style: `width: ${Math.max(1, (r.tweetCount / max) * 100)}%` })),
        el('span', { class: 'board__count' }, fmt(r.tweetCount))))),
  ];
}

// Reply thread: every tweet in posting order, the asked-about user's own marked
function drawThread(data, meta) {
  const when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC' });
  const own = data.rows.filter((r) => r.screenName === data.asked).length;
  return [
    el('p', { class: 'answer__line' }, `${fmt(data.rows.length)} tweets in the conversation, ${fmt(own)} of them from @${data.asked}.`),
    meta,
    el('ol', { class: 'thread answer__body' }, data.rows.map((r) =>
      el('li', { class: r.screenName === data.asked ? 'is-own' : null },
        el('p', { class: 'thread__who' }, r.name, ' ', el('span', {}, `@${r.screenName}`)),
        el('p', { class: 'thread__text' }, r.text),
        el('p', { class: 'thread__when' },
          el('time', { datetime: new Date(r.createdAt).toISOString() }, `${when.format(new Date(r.createdAt))} UTC`),
          r.inReplyToId ? `, a reply to tweet ${r.inReplyToId}` : ', starts the thread',
          `. Tweet ${r.id}.`)))),
  ];
}

// Trios: three people per row
function drawTrios(data, meta) {
  return [
    el('p', { class: 'answer__line' }, `${fmt(data.rows.length)} ${data.rows.length === 1 ? 'group of three' : 'groups of three'} all replied to one another.`),
    el('p', { class: 'answer__meta' }, `${fmt(data.mutualPairs)} pairs of people replied to each other in both directions.`),
    el('ul', { class: 'trios answer__body' }, data.rows.map((r) =>
      el('li', {}, r.map((u) => el('span', {}, u.name, el('small', {}, `@${u.screenName}`)))))),
  ];
}

// Engagement: one split bar per verified account, with the numbers beside it
function drawShares(data, meta) {
  const kinds = [['simple', 'Own posts'], ['reply', 'Replies'], ['retweet', 'Retweets'], ['quote', 'Quotes']];
  return [
    el('p', { class: 'answer__line' }, `How ${fmt(data.rows.length)} verified accounts split their tweets.`),
    meta,
    el('ul', { class: 'legend answer__body' }, kinds.map(([k, label]) =>
      el('li', {}, el('i', { class: `kind-${k}`, 'aria-hidden': 'true' }), label))),
    el('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Verified accounts' },
      el('table', { class: 'shares' },
        el('thead', {}, el('tr', {},
          el('th', { scope: 'col' }, 'Account'),
          el('th', { scope: 'col', class: 'num' }, 'Tweets'),
          el('th', { scope: 'col' }, 'Split'),
          kinds.map(([, label]) => el('th', { scope: 'col', class: 'num' }, `${label} %`)))),
        el('tbody', {}, data.rows.map((r) => el('tr', {},
          el('td', {}, r.name, el('small', {}, `@${r.screenName}`)),
          el('td', { class: 'num' }, fmt(r.total)),
          el('td', {}, el('span', { class: 'split', 'aria-hidden': 'true' },
            kinds.map(([k]) => el('span', { class: `kind-${k}`, style: `width: ${r[k]}%` })))),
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
