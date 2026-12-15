/* Rule poster maker: value tag + sentence rows, live poster, copy as text.
   initRules({ key, values, heading, count, needed, extra })
   - key: localStorage key   - values: tag names   - heading: poster title suffix
   - extra(): optional text appended when copying (e.g. vote results)
   Needs #team, #rules, #poster, #copy, #msg. Completes the AU (CMI5) once
   `needed` rules are filled. */
window.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

window.initRules = function (cfg) {
  const count = cfg.count || 3;
  const needed = cfg.needed || count;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(cfg.key) || '{}'); } catch (e) { saved = {}; }
  const data = {
    team: saved.team || '',
    rules: saved.rules || Array.from({ length: count }, (_, i) => ({ v: cfg.values[i % cfg.values.length], t: '' }))
  };
  let done = false;
  const team = document.getElementById('team');
  const box = document.getElementById('rules');
  const poster = document.getElementById('poster');
  const msg = document.getElementById('msg');
  team.value = data.team;

  box.innerHTML = data.rules.map((r, i) => `
    <div class="rule">
      <select id="v${i}" aria-label="약속 ${i + 1}의 가치">${cfg.values.map(v => `<option ${v === r.v ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <input id="t${i}" type="text" maxlength="70" placeholder="약속 ${i + 1}" aria-label="약속 ${i + 1}" value="${esc(r.t)}">
    </div>`).join('');

  const filled = () => data.rules.filter(r => r.t);
  const render = () => {
    data.team = team.value.trim();
    data.rules = data.rules.map((_, i) => ({ v: document.getElementById('v' + i).value, t: document.getElementById('t' + i).value.trim() }));
    try { localStorage.setItem(cfg.key, JSON.stringify(data)); } catch (e) { /* storage blocked */ }
    const f = filled();
    poster.innerHTML = `<h2>${esc(data.team || '우리 모둠')}의 ${esc(cfg.heading)}</h2>` + (f.length
      ? `<ol>${f.map(r => `<li><span class="tag">${esc(r.v)}</span>${esc(r.t)}</li>`).join('')}</ol>`
      : '<p class="empty">위에 약속을 적으면 여기에 포스터가 만들어져요.</p>');
    if (!done && f.length >= needed && window.CMI5) {
      done = true;
      CMI5.note('http://adlnet.gov/expapi/verbs/responded', 'responded', { response: f.map(r => `[${r.v}] ${r.t}`).join(' / ') });
      CMI5.complete();
    }
  };
  team.addEventListener('input', render);
  box.addEventListener('input', render);
  box.addEventListener('change', render);
  render();

  document.getElementById('copy').addEventListener('click', async () => {
    const f = filled();
    if (!f.length) { msg.textContent = '약속을 먼저 적어 주세요.'; msg.className = 'note'; return; }
    const text = `${data.team || '우리 모둠'}의 ${cfg.heading}\n` + f.map((r, i) => `${i + 1}. [${r.v}] ${r.t}`).join('\n') + (cfg.extra ? '\n' + cfg.extra() : '');
    try { await navigator.clipboard.writeText(text); msg.textContent = '복사했어요! 학급 게시판에 붙여 넣으세요.'; msg.className = 'copied'; }
    catch (e) { msg.textContent = '복사가 안 되면 포스터를 보고 옮겨 적어 주세요.'; msg.className = 'note'; }
  });
};

/* Agree/disagree voting on case cards with a reason box.
   initVotes({ key, labels:[yes,no] }) on .case[data-id] elements. Returns summary(). */
window.initVotes = function (cfg) {
  let state = {};
  try { state = JSON.parse(localStorage.getItem(cfg.key) || '{}'); } catch (e) { state = {}; }
  const cards = [...document.querySelectorAll('.case[data-id]')];
  const save = () => { try { localStorage.setItem(cfg.key, JSON.stringify(state)); } catch (e) { /* storage blocked */ } };
  cards.forEach(card => {
    const id = card.dataset.id;
    const s = state[id] || (state[id] = { v: null, r: '' });
    const vote = document.createElement('div');
    vote.className = 'vote';
    vote.innerHTML = cfg.labels.map((l, k) => `<button type="button" data-k="${k}" aria-pressed="false">${l}</button>`).join('');
    const ta = document.createElement('textarea');
    ta.maxLength = 100;
    ta.placeholder = '우리 모둠이 그렇게 생각한 까닭';
    ta.setAttribute('aria-label', card.querySelector('h3').textContent + ' 까닭');
    ta.value = s.r;
    card.append(vote, ta);
    const paint = () => vote.querySelectorAll('button').forEach(b => {
      const on = s.v === +b.dataset.k;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
    vote.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; s.v = +b.dataset.k; paint(); save(); });
    ta.addEventListener('input', () => { s.r = ta.value.trim(); save(); });
    paint();
  });
  return () => cards.map(c => {
    const s = state[c.dataset.id];
    return `- ${c.querySelector('h3').textContent}: ${s.v === null ? '(선택 안 함)' : cfg.labels[s.v]}${s.r ? ` — ${s.r}` : ''}`;
  }).join('\n');
};
