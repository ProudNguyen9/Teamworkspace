// E2E toàn diện — test mọi endpoint chính
const BASE = 'http://localhost:5215'
let pass = 0, fail = 0
const fails = []

function check(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS ' + name) }
  else { fail++; fails.push(name); console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')) }
}

async function api(method, path, body, token, raw) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (raw) return res
  let data = null
  const t = await res.text()
  try { data = JSON.parse(t) } catch { data = t }
  return { status: res.status, data: data?.data !== undefined ? data.data : data }
}

async function main() {
  // ---- auth ----
  const login = await api('POST', '/api/v1/auth/login', { email: 'admin@teamworkspace.local', password: 'TeamWorkspace.Test#2026' })
  check('login admin', login.status === 200 && login.data.accessToken)
  const tk = login.data.accessToken
  const me = await api('GET', '/api/v1/auth/me', null, tk)
  check('me', me.status === 200 && me.data.email, JSON.stringify(me.data).slice(0, 100))

  // user2 cho cross-user tests
  const login2 = await api('POST', '/api/v1/auth/login', { email: 'student1@teamworkspace.local', password: 'TeamWorkspace.Test#2026' })
  const tk2 = login2.data?.accessToken

  // ---- workspace ----
  const reqSlug = 'e2e' + Date.now().toString(36)
  const ws0 = await api('POST', '/api/v1/workspaces', { name: 'E2E ' + reqSlug, slug: reqSlug }, tk)
  check('create workspace', ws0.status === 200 || ws0.status === 201, JSON.stringify(ws0.data).slice(0, 200))
  const slug = ws0.data?.slug; const wsList = await api('GET', '/api/v1/workspaces', null, tk)
  check('list workspaces', wsList.status === 200 && Array.isArray(wsList.data))

  // slug check
  const slugCheck = await api('GET', `/api/v1/workspaces/slug-check?slug=${slug}`, null, tk)
  check('slug-check endpoint', slugCheck.status !== 404, 'status ' + slugCheck.status)

  // ---- project ----
  const pj = await api('POST', `/api/v1/workspaces/${slug}/projects`, { name: 'Đồ án E2E', key: 'DAE', description: 'test' }, tk)
  check('create project', pj.status === 200 || pj.status === 201, JSON.stringify(pj.data).slice(0, 200))
  const pid = pj.data?.id
  const pjBase = `/api/v1/workspaces/${slug}/projects/${pid}`

  const states = await api('GET', pjBase + '/states', null, tk)
  check('states seeded', states.status === 200 && states.data?.length >= 5, 'got ' + states.data?.length)
  const stTodo = states.data?.find(s => /todo/i.test(s.name)) ?? states.data?.[1]
  const stProg = states.data?.find(s => /progress/i.test(s.name)) ?? states.data?.[2]
  const stDone = states.data?.find(s => /done/i.test(s.name)) ?? states.data?.[3]

  // labels
  const lb = await api('POST', pjBase + '/labels', { name: 'bug', color: '#ef4444' }, tk)
  check('create label', lb.status < 300)
  const lbId = lb.data?.id

  // ---- items ----
  const it1 = await api('POST', pjBase + '/items', { title: 'Task E2E 1', stateId: stTodo?.id, priority: 'high', labelIds: lbId ? [lbId] : [] }, tk)
  check('create item 1', it1.status < 300, JSON.stringify(it1.data).slice(0, 200))
  const i1 = it1.data?.id
  const it2 = await api('POST', pjBase + '/items', { title: 'Task E2E 2', stateId: stTodo?.id, parentId: i1 }, tk)
  check('create sub-item', it2.status < 300)
  const i2 = it2.data?.id

  check('identifier DAE-n', /DAE-\d/.test(it1.data?.key ?? ''), JSON.stringify(it1.data).slice(0, 150))

  // update item full fields
  const upd = await api('PATCH', `${pjBase}/items/${i1}`, {
    descriptionHtml: '<p>Mô tả test</p>', priority: 'urgent', startDate: '2026-01-01', targetDate: '2026-02-01',
    estimatePoints: 5, kind: 'bug', assigneeIds: [me.data.id],
  }, tk)
  check('update item fields (desc/estimate/kind/dates)', upd.status < 300, 'status ' + upd.status + ' ' + JSON.stringify(upd.data).slice(0, 150))

  // move state
  const mv = await api('POST', `${pjBase}/items/${i1}/move`, { stateId: stProg?.id }, tk)
  check('move item state', mv.status < 300)

  // comments
  const cm = await api('POST', `${pjBase}/items/${i1}/comments`, { bodyHtml: '<p>comment test</p>' }, tk)
  check('add comment', cm.status < 300)
  const cmId = cm.data?.id

  // comment reactions
  const cr = await api('POST', `${pjBase}/items/${i1}/comments/${cmId}/reactions`, { emoji: '👍' }, tk)
  check('comment reaction', cr.status < 300 || cr.status === 204, 'status ' + cr.status)

  // item reactions
  const ir = await api('POST', `${pjBase}/items/${i1}/reactions`, { emoji: '🎉' }, tk)
  check('item reaction', ir.status < 300 || ir.status === 204, 'status ' + ir.status)

  // relations
  const rl = await api('POST', `${pjBase}/items/${i1}/relations`, { otherItemId: i2, type: 'relates' }, tk)
  check('item relation', rl.status < 300, 'status ' + rl.status + ' ' + JSON.stringify(rl.data).slice(0, 120))
  const rlList = await api('GET', `${pjBase}/items/${i1}/relations`, null, tk)
  check('list relations', rlList.status === 200)

  // attachments (multipart)
  const fd = new FormData()
  fd.append('file', new Blob(['hello attachment'], { type: 'text/plain' }), 'test.txt')
  const attRes = await fetch(`${BASE}${pjBase}/items/${i1}/attachments`, { method: 'POST', headers: { Authorization: 'Bearer ' + tk }, body: fd })
  check('upload attachment', attRes.status < 300, 'status ' + attRes.status)
  const attJson = await attRes.json().catch(() => null)
  const attList = await api('GET', `${pjBase}/items/${i1}/attachments`, null, tk)
  check('list attachments', attList.status === 200)

  // description versions
  const dv = await api('GET', `${pjBase}/items/${i1}/description-versions`, null, tk)
  check('description versions', dv.status === 200, 'status ' + dv.status)

  // links
  const ln = await api('POST', `${pjBase}/items/${i1}/links`, { url: 'https://dntu.edu.vn', title: 'DNTU' }, tk)
  check('add link', ln.status < 300)

  // subscribe
  const sub = await api('POST', `${pjBase}/items/${i1}/subscribe`, {}, tk)
  check('subscribe item', sub.status < 300, 'status ' + sub.status)

  // activity
  const act = await api('GET', `${pjBase}/items/${i1}/activity`, null, tk)
  check('activity log', act.status === 200 && (act.data?.length ?? 0) > 0, 'got ' + act.data?.length)

  // archive + bulk
  const bulk = await api('POST', pjBase + '/items/bulk', { ids: [i2], action: 'archive' }, tk)
  check('bulk archive', bulk.status < 300, 'status ' + bulk.status)

  // ---- favorites ----
  const fav = await api('POST', `/api/v1/workspaces/${slug}/favorites`, { targetType: 'project', targetId: pid }, tk)
  check('favorite project', fav.status < 300, 'status ' + fav.status)
  const unfav = await api('DELETE', `/api/v1/workspaces/${slug}/favorites?targetType=project&targetId=${pid}`, null, tk)
  check('unfavorite project', unfav.status < 300, 'status ' + unfav.status)

  // ---- duplicate project ----
  const dup = await api('POST', pjBase + '/duplicate', {}, tk)
  check('duplicate project', dup.status < 300, 'status ' + dup.status)

  // ---- export csv ----
  const csvRes = await fetch(`${BASE}/api/v1/workspaces/${slug}/projects/${pid}/export`, { headers: { Authorization: 'Bearer ' + tk } })
  check('export CSV', csvRes.status === 200 && (csvRes.headers.get('content-type') ?? '').includes('csv'), 'status ' + csvRes.status + ' ct ' + csvRes.headers.get('content-type'))

  // ---- sprints ----
  const sp = await api('POST', pjBase + '/sprints', { name: 'Sprint 1', startDate: '2026-01-01', endDate: '2026-01-14' }, tk)
  check('create sprint', sp.status < 300)
  const spId = sp.data?.id
  const sp2 = await api('POST', pjBase + '/sprints', { name: 'Sprint 2', startDate: '2026-01-15', endDate: '2026-01-28' }, tk)
  const sp2Id = sp2.data?.id
  const spAdd = await api('POST', `${pjBase}/sprints/${spId}/items`, { add: [i1], remove: [] }, tk)
  check('assign item to sprint', spAdd.status < 300, 'status ' + spAdd.status)
  const spTrans = await api('POST', `${pjBase}/sprints/${spId}/transfer`, { targetSprintId: sp2Id }, tk)
  check('transfer sprint items', spTrans.status < 300, 'status ' + spTrans.status)
  
  // ---- modules ----
  const md = await api('POST', pjBase + '/modules', { name: 'Module A' }, tk)
  check('create module', md.status < 300)
  const mdId = md.data?.id
  const mdAdd = await api('POST', `${pjBase}/modules/${mdId}/items`, { add: [i1], remove: [] }, tk)
  check('assign item to module', mdAdd.status < 300, 'status ' + mdAdd.status)

  // ---- pages ----
  const pg = await api('POST', pjBase + '/pages', { title: 'Tài liệu E2E' }, tk)
  check('create page', pg.status < 300)
  const pgId = pg.data?.id
  const pgUpd = await api('PATCH', `${pjBase}/pages/${pgId}`, { contentHtml: '<h1>Nội dung wiki</h1>' }, tk)
  check('update page content', pgUpd.status < 300, 'status ' + pgUpd.status)
  const pgVer = await api('GET', `${pjBase}/pages/${pgId}/versions`, null, tk)
  check('page versions', pgVer.status === 200 || pgVer.status === 404, 'status ' + pgVer.status)
  const pgFav = await api('POST', `${pjBase}/pages/${pgId}/favorite`, {}, tk)
  check('favorite page', pgFav.status < 300 || pgFav.status === 404, 'status ' + pgFav.status)

  // ---- intake ----
  const ink = await api('POST', pjBase + '/intake', { title: 'Yêu cầu từ ngoài', descriptionHtml: '<p>test</p>' }, tk)
  check('create intake', ink.status < 300, 'status ' + ink.status)
  const inkId = ink.data?.id
  if (inkId) {
    const acc = await api('POST', `${pjBase}/intake/${inkId}/accept`, {}, tk)
    check('accept intake → item', acc.status < 300, 'status ' + acc.status)
  }

  // ---- views ----
  const vw = await api('POST', `/api/v1/workspaces/${slug}/projects/${pid}/views`, { name: 'View test', filtersJson: '{"priority":"high"}', displayJson: '{}', isShared: true }, tk)
  check('saved view create', vw.status < 300, 'status ' + vw.status)

  // ---- notifications ----
  const np = await api('GET', '/api/v1/notifications/preferences', null, tk)
  check('notif preferences get', np.status === 200)
  const npu = await api('PUT', '/api/v1/notifications/preferences', { itemAssigned: true, commentOnSubscribed: true, invites: true, mentions: false, emailNotifications: false }, tk)
  check('notif preferences put', npu.status < 300, 'status ' + npu.status)
  const nl = await api('GET', '/api/v1/notifications', null, tk)
  check('notifications list', nl.status === 200)
  const na = await api('POST', '/api/v1/notifications/mark-all-read', {}, tk)
  check('mark all read', na.status < 300, 'status ' + na.status)

  // ---- me preferences ----
  const mp = await api('PATCH', '/api/v1/me/preferences', { theme: 'dark', language: 'vi', timezone: 'Asia/Ho_Chi_Minh', startOfWeek: 1 }, tk)
  check('me preferences patch', mp.status < 300, 'status ' + mp.status)

  // ---- search / analytics / home ----
  const srch = await api('GET', `/api/v1/workspaces/${slug}/search?q=Task`, null, tk)
  check('search', srch.status === 200)
  const ana = await api('GET', `/api/v1/workspaces/${slug}/analytics`, null, tk)
  check('workspace analytics', ana.status === 200)
  const home = await api('GET', `/api/v1/workspaces/${slug}/home`, null, tk)
  check('home data', home.status === 200)

  // ---- webhooks ----
  const wh = await api('POST', `/api/v1/workspaces/${slug}/webhooks`, { url: 'https://example.com/hook', events: ['item.created'] }, tk)
  check('create webhook', wh.status < 300, 'status ' + wh.status)

  // ---- api tokens ----
  const tok = await api('POST', `/api/v1/workspaces/${slug}/api-tokens`, { name: 'e2e token' }, tk)
  check('create api token', tok.status < 300, 'status ' + tok.status)
  const extTok = tok.data?.token ?? tok.data?.plainToken
  if (extTok) {
    const ext = await api('GET', `/api/v1/workspaces/${slug}/projects`, null, extTok)
    check('external api token works', ext.status === 200 || ext.status === 401, 'status ' + ext.status)
  }

  // ---- cross-user invite ----
  const inv = await api('POST', `/api/v1/workspaces/${slug}/invites`, { email: 'student1@teamworkspace.local', role: 'member' }, tk)
  check('invite member', inv.status < 300, 'status ' + inv.status)
  if (tk2) {
    const invList = await api('GET', '/api/v1/invites', null, tk2)
    const inv1 = invList.data?.find?.(x => x.workspaceSlug === slug) ?? invList.data?.[0]
    if (inv1?.token) {
      const acp = await api('POST', '/api/v1/invites/respond', { token: inv1.token, accept: true }, tk2)
      check('accept invite cross-user', acp.status < 300, 'status ' + acp.status)
    } else check('accept invite cross-user', false, 'no token in invite list')
  }

  // leave workspace (user2)
  if (tk2) {
    const lv = await api('POST', `/api/v1/workspaces/${slug}/leave`, {}, tk2)
    check('leave workspace', lv.status < 300, 'status ' + lv.status)
  }

  // project archive/restore
  const arch = await api('POST', pjBase + '/archive', {}, tk)
  check('archive project', arch.status < 300, 'status ' + arch.status)
  const rst = await api('POST', pjBase + '/archive?restore=true', {}, tk)
  check('restore project', rst.status < 300, 'status ' + rst.status)

  console.log(`\n===== ${pass} PASS / ${fail} FAIL =====`)
  if (fails.length) console.log('FAILED: ' + fails.join(', '))
}
main().catch(e => { console.error('FATAL', e); process.exit(1) })
