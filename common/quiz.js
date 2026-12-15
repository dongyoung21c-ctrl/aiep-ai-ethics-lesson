/* Multiple-choice quiz with instant feedback.
   runQuiz({ items:[{q,o:[...],a,e}], pass, passTitle, passText, failText })
   Needs #status, #bar, #list, #result in the page. Reports the score via CMI5. */
window.runQuiz = function (cfg) {
  const items = cfg.items;
  const answers = Array(items.length).fill(null);
  const list = document.getElementById('list');
  const status = document.getElementById('status');
  const bar = document.getElementById('bar');
  const result = document.getElementById('result');
  const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  list.innerHTML = items.map((x, i) => `
    <div class="q card" id="q${i}">
      <h3><b>Q${i + 1}</b>${x.q}</h3>
      <div class="opts">${x.o.map((o, j) => `<button data-q="${i}" data-o="${j}">${j + 1}. ${o}</button>`).join('')}</div>
      <div class="fb" hidden></div>
    </div>`).join('');

  const finish = () => {
    const score = answers.filter((a, i) => a === items[i].a).length;
    const pass = score >= cfg.pass;
    result.innerHTML = `
      <div class="result">
        <div class="big">${score} / ${items.length}</div>
        <h2>${pass ? cfg.passTitle : '한 번 더 살펴봐요'}</h2>
        <p>${pass ? cfg.passText : cfg.failText}</p>
        <button class="ghost" id="retry">다시 풀기</button>
      </div>`;
    document.getElementById('retry').addEventListener('click', () => location.reload());
    result.scrollIntoView({ behavior: smooth });
    if (window.CMI5) CMI5.score(score, items.length, pass).then(() => CMI5.complete());
  };

  const progress = () => {
    const n = answers.filter(a => a !== null).length;
    status.textContent = `${items.length}문제 중 ${n}문제 풀었어요.`;
    bar.style.width = (n / items.length * 100) + '%';
    if (n === items.length) return finish();
    const next = answers.indexOf(null);
    document.getElementById('q' + next).scrollIntoView({ behavior: smooth, block: 'center' });
  };

  list.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    const i = +b.dataset.q, j = +b.dataset.o;
    if (answers[i] !== null) return;
    answers[i] = j;
    const box = document.getElementById('q' + i);
    box.querySelectorAll('button').forEach((x, k) => {
      x.disabled = true;
      if (k === items[i].a) x.classList.add('right');
      else if (k === j) x.classList.add('wrong');
    });
    const fb = box.querySelector('.fb');
    fb.hidden = false;
    fb.innerHTML = `<b>${j === items[i].a ? '정답이에요!' : '아쉬워요.'}</b> ${items[i].e}`;
    progress();
  });
  status.textContent = `${items.length}문제 중 0문제 풀었어요.`;
};
