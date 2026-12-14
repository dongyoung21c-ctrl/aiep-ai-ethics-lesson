/* AIEP 수업꾸러미용 최소 cmi5 연동 모듈
   - AIEP 통합플레이어가 넘겨주는 endpoint/fetch/actor 등의 값이 있으면 학습 기록(xAPI)을 보냄
   - 값이 없으면(파일을 직접 열거나 미리보기) 조용히 꺼진 상태로 동작 */
window.CMI5 = (() => {
  const q = new URLSearchParams(location.search);
  const P = {
    endpoint: q.get('endpoint'),
    fetchUrl: q.get('fetch'),
    registration: q.get('registration'),
    activityId: q.get('activityId'),
    actor: q.get('actor')
  };
  const ENABLED = Boolean(P.endpoint && P.fetchUrl && P.actor && P.activityId);
  const CAT_CMI5 = { id: 'https://w3id.org/xapi/cmi5/context/categories/cmi5' };
  const CAT_MOVEON = { id: 'https://w3id.org/xapi/cmi5/context/categories/moveon' };
  const VERB = 'http://adlnet.gov/expapi/verbs/';
  const startedAt = Date.now();
  let auth = null;
  let contextTemplate = {};
  let launchMode = 'Normal';
  let completedSent = false;
  let terminated = false;

  const base = () => P.endpoint.replace(/\/?$/, '/');
  const headers = () => ({
    Authorization: auth,
    'X-Experience-API-Version': '1.0.3',
    'Content-Type': 'application/json'
  });
  const duration = () => 'PT' + (Math.round((Date.now() - startedAt) / 10) / 100) + 'S';
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    }));

  function statement(verb, display, { result, moveOn = false, cmi5 = true } = {}) {
    const context = JSON.parse(JSON.stringify(contextTemplate || {}));
    context.registration = P.registration;
    context.contextActivities = context.contextActivities || {};
    const cats = [...(context.contextActivities.category || [])];
    if (cmi5) cats.push(CAT_CMI5);
    if (moveOn) cats.push(CAT_MOVEON);
    if (cats.length) context.contextActivities.category = cats;
    const st = {
      id: uuid(),
      timestamp: new Date().toISOString(),
      actor: JSON.parse(P.actor),
      verb: { id: verb, display: { 'ko-KR': display, 'en-US': display } },
      object: { id: P.activityId, objectType: 'Activity' },
      context
    };
    if (result) st.result = result;
    return st;
  }

  async function post(st, keepalive = false) {
    if (!auth) return false;
    try {
      const r = await fetch(base() + 'statements', {
        method: 'POST', headers: headers(), body: JSON.stringify(st), keepalive
      });
      if (!r.ok) console.warn('[cmi5] 기록 전송 실패', r.status);
      return r.ok;
    } catch (e) {
      console.warn('[cmi5] 기록 전송 오류', e);
      return false;
    }
  }

  async function init() {
    if (!ENABLED) return false;
    try {
      const r = await fetch(P.fetchUrl, { method: 'POST' });
      const j = await r.json();
      if (!j['auth-token']) throw new Error('auth-token 없음');
      auth = 'Basic ' + j['auth-token'];
      const qs = new URLSearchParams({
        stateId: 'LMS.LaunchData', activityId: P.activityId,
        agent: P.actor, registration: P.registration || ''
      });
      const s = await fetch(base() + 'activities/state?' + qs, { headers: headers() });
      if (s.ok) {
        const d = await s.json();
        contextTemplate = d.contextTemplate || {};
        launchMode = d.launchMode || 'Normal';
      }
      await post(statement(VERB + 'initialized', 'initialized'));
      return true;
    } catch (e) {
      console.warn('[cmi5] 연결하지 않고 실행합니다.', e);
      auth = null;
      return false;
    }
  }

  const ready = init();

  async function complete() {
    await ready;
    if (!auth || completedSent || launchMode !== 'Normal') return;
    completedSent = true;
    await post(statement(VERB + 'completed', 'completed', {
      moveOn: true, result: { completion: true, duration: duration() }
    }));
  }

  async function score(raw, max, passed) {
    await ready;
    if (!auth || launchMode !== 'Normal') return;
    const verb = passed ? 'passed' : 'failed';
    await post(statement(VERB + verb, verb, {
      moveOn: true,
      result: {
        success: Boolean(passed),
        score: { raw, min: 0, max, scaled: max ? raw / max : 0 },
        duration: duration()
      }
    }));
  }

  /* cmi5 범주 없이 보내는 보조 기록(게임 결과, 학생이 쓴 규칙 등) */
  async function note(verbId, display, result) {
    await ready;
    if (!auth) return;
    await post(statement(verbId, display, { result, cmi5: false }));
  }

  function terminate() {
    if (!auth || terminated) return;
    terminated = true;
    post(statement(VERB + 'terminated', 'terminated', {
      result: { duration: duration() }
    }), true);
  }
  addEventListener('pagehide', terminate);

  return { ready, complete, score, note, terminate, enabled: ENABLED };
})();
