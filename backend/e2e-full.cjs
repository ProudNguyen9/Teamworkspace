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

async function realtimeRelayCheck(pageId, token, outsiderToken) {
  try {
    const { createRequire } = require('module')
    const req = createRequire(__dirname + '/../frontend/package.json')
    const signalR = req('@microsoft/signalr')
    const url = BASE + '/hubs/notifications?access_token=' + encodeURIComponent(token)
    const mk = () => new signalR.HubConnectionBuilder().withUrl(url, { transport: signalR.HttpTransportType.WebSockets }).build()
    const c1 = mk(), c2 = mk()
    let received = null
    c2.on('event', (kind, payload) => { if (kind === 'page-update' && payload?.pageId === pageId) received = payload })
    await c1.start(); await c2.start()
    await c1.invoke('JoinPage', pageId, 'E2E Admin', null)
    await c2.invoke('JoinPage', pageId, 'E2E Admin tab 2', null)
    const update = Buffer.from('crdt-update-e2e').toString('base64')
    await c1.invoke('BroadcastPageUpdate', pageId, update)
    for (let i = 0; i < 30 && !received; i++) await new Promise(r => setTimeout(r, 100))
    let deniedForNonMember = null
    if (outsiderToken) {
      const outsider = new signalR.HubConnectionBuilder().withUrl(BASE + '/hubs/notifications?access_token=' + encodeURIComponent(outsiderToken), { transport: signalR.HttpTransportType.WebSockets }).build()
      await outsider.start()
      deniedForNonMember = await outsider.invoke('JoinPage', pageId, 'Outsider', null).catch(() => null)
      await outsider.stop().catch(() => {})
    }
    await c1.stop().catch(() => {}); await c2.stop().catch(() => {})
    return { ok: received?.update === update, deniedForNonMember, detail: received ? 'received' : 'timeout' }
  } catch (e) { return { ok: false, detail: String(e?.message ?? e) } }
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

  const draft = await api('POST', pjBase + '/items', { title: 'Draft E2E', stateId: stTodo?.id, isDraft: true }, tk)
  check('create draft item', draft.status < 300, 'status ' + draft.status)
  const draftId = draft.data?.id
  const normalList = await api('GET', pjBase + '/items?pageSize=200', null, tk)
  check('draft hidden from normal list', normalList.status === 200 && !normalList.data?.items?.some?.(x => x.id === draftId))
  const draftList = await api('GET', pjBase + '/items?drafts=true&pageSize=200', null, tk)
  check('draft visible in drafts list', draftList.status === 200 && draftList.data?.items?.some?.(x => x.id === draftId))
  const publishDraft = await api('PATCH', pjBase + '/items/' + draftId, { isDraft: false }, tk)
  check('publish draft item', publishDraft.status < 300, 'status ' + publishDraft.status)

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
  const subFilter = await api('GET', `${pjBase}/items?subscriberId=${me.data.id}&includeSubtasks=true`, null, tk)
  check('subscriber filter items', subFilter.status === 200 && subFilter.data?.items?.some?.(x => x.id === i1), 'status ' + subFilter.status)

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

  // ---- import csv ----
  const imp = await api('POST', `${pjBase}/import`, { csv: 'title,state,priority\n"Việc import 1",,High\n"Việc import, có phẩy",,Low\n,,\n"Việc import 2",,Medium' }, tk)
  check('import CSV', imp.status === 200 && imp.data?.created === 3, 'status ' + imp.status + ' created ' + imp.data?.created + ' errors ' + JSON.stringify(imp.data?.errors))
  const impBad = await api('POST', `${pjBase}/import`, { csv: '' }, tk)
  check('import CSV rỗng bị từ chối', impBad.status === 400, 'status ' + impBad.status)

  // ---- workspace activity ----
  const actRes = await api("GET", `/api/v1/workspaces/${slug}/activity`, null, tk)
  check("workspace activity", actRes.status === 200 && Array.isArray(actRes.data) && actRes.data.length > 0 && !!actRes.data[0].itemKey, "status " + actRes.status)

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
  const bd = await api('GET', `${pjBase}/sprints/${sp2Id}/burndown`, null, tk)
  check('sprint burndown', bd.status === 200 && Array.isArray(bd.data?.days) && bd.data.days.length > 1, 'status ' + bd.status)
  
  // ---- modules ----
  const md = await api('POST', pjBase + '/modules', { name: 'Module A' }, tk)
  check('create module', md.status < 300)
  const mdId = md.data?.id
  const mdAdd = await api('POST', `${pjBase}/modules/${mdId}/items`, { add: [i1], remove: [] }, tk)
  check('assign item to module', mdAdd.status < 300, 'status ' + mdAdd.status)
  const mdItems = await api('GET', `${pjBase}/modules/${mdId}/items`, null, tk)
  check('module items list', mdItems.status === 200 && mdItems.data?.some?.(x => x.id === i1), 'status ' + mdItems.status)
  const mdLink = await api('POST', `${pjBase}/modules/${mdId}/links`, { title: 'Tài liệu module', url: 'https://example.com/spec' }, tk)
  check('module link add', mdLink.status < 300, 'status ' + mdLink.status)

  // ---- pages ----
  const pg = await api('POST', pjBase + '/pages', { title: 'Tài liệu E2E' }, tk)
  check('create page', pg.status < 300)
  const pgId = pg.data?.id
  const pgUpd = await api('PATCH', `${pjBase}/pages/${pgId}`, { contentHtml: '<h1>Nội dung wiki</h1>' }, tk)
  check('update page content', pgUpd.status < 300, 'status ' + pgUpd.status)
  const pgVer = await api('GET', `${pjBase}/pages/${pgId}/versions`, null, tk)
  check('page versions', pgVer.status === 200 && Array.isArray(pgVer.data), 'status ' + pgVer.status)
  const pgFav = await api('POST', `/api/v1/workspaces/${slug}/favorites`, { targetType: 'page', targetId: pgId }, tk)
  check('favorite page', pgFav.status === 200, 'status ' + pgFav.status)
  const pgLock = await api('PATCH', `${pjBase}/pages/${pgId}`, { isLocked: true }, tk)
  check('lock page', pgLock.status === 204 || pgLock.status === 200, 'status ' + pgLock.status)
  const pgLockedEdit = await api('PATCH', `${pjBase}/pages/${pgId}`, { contentHtml: '<p>Không được lưu</p>' }, tk)
  check('locked page rejects edit', pgLockedEdit.status === 400, 'status ' + pgLockedEdit.status)
  const pgUnlock = await api('PATCH', `${pjBase}/pages/${pgId}`, { isLocked: false }, tk)
  check('unlock page', pgUnlock.status === 204 || pgUnlock.status === 200, 'status ' + pgUnlock.status)
  const collabBefore = await api('GET', `${pjBase}/pages/${pgId}`, null, tk)
  const baseRevision = collabBefore.data?.collabRevision ?? 0
  const collabState1 = Buffer.from('crdt-state-v1').toString('base64')
  const cs1 = await api('PUT', `${pjBase}/pages/${pgId}/collab-state`, { collabState: collabState1, baseRevision, contentHtml: '<p>CRDT state v1</p>' }, tk)
  check('page collab state save', cs1.status === 200 && cs1.data?.revision === baseRevision + 1, 'status ' + cs1.status + ' body ' + JSON.stringify(cs1.data))
  const csStale = await api('PUT', `${pjBase}/pages/${pgId}/collab-state`, { collabState: collabState1, baseRevision, contentHtml: '<p>stale</p>' }, tk)
  check('page collab stale revision conflict', csStale.status === 409, 'status ' + csStale.status)
  const collabState2 = Buffer.from('crdt-state-v2').toString('base64')
  const cs2 = await api('PUT', `${pjBase}/pages/${pgId}/collab-state`, { collabState: collabState2, baseRevision: baseRevision + 1, contentHtml: '<p>CRDT state v2</p>' }, tk)
  check('page collab state retry after merge', cs2.status === 200 && cs2.data?.revision === baseRevision + 2, 'status ' + cs2.status)
  const pgDetail = await api('GET', `${pjBase}/pages/${pgId}`, null, tk)
  check('page detail exposes collab state', pgDetail.status === 200 && pgDetail.data?.collabRevision === baseRevision + 2 && pgDetail.data?.collabState === collabState2, 'status ' + pgDetail.status + ' rev ' + pgDetail.data?.collabRevision)

  const rt = await realtimeRelayCheck(pgId, tk, tk2)
  check('wiki realtime editing relay', rt.ok, rt.detail)
  check('wiki realtime blocks non-member', rt.deniedForNonMember === false, 'join result ' + rt.deniedForNonMember)

  const pgShare = await api('POST', `${pjBase}/pages/${pgId}/share?enable=true`, {}, tk)
  check('enable page share', pgShare.status === 200 && !!pgShare.data?.shareId, 'status ' + pgShare.status)
  if (pgShare.data?.shareId) {
    const pub = await api('GET', `/api/v1/public/pages/${pgShare.data.shareId}`, null, null)
    check('public shared page', pub.status === 200 && pub.data?.title === 'Tài liệu E2E', 'status ' + pub.status)
  }
  const pgUnshare = await api('POST', `${pjBase}/pages/${pgId}/share?enable=false`, {}, tk)
  check('disable page share', pgUnshare.status === 200 && pgUnshare.data?.enabled === false, 'status ' + pgUnshare.status)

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
  const pgSearch = await api('GET', `/api/v1/workspaces/${slug}/search/pages?q=Tài liệu`, null, tk)
  check('search wiki pages', pgSearch.status === 200 && pgSearch.data?.some?.(x => x.id === pgId), 'status ' + pgSearch.status)
  const ana = await api('GET', `/api/v1/workspaces/${slug}/analytics`, null, tk)
  check('workspace analytics', ana.status === 200 && typeof ana.data?.totalItems === 'number' && Array.isArray(ana.data?.byState) && Array.isArray(ana.data?.velocity) && Array.isArray(ana.data?.workload), 'status ' + ana.status + ' keys ' + Object.keys(ana.data ?? {}).join(','))
  const pan = await api('GET', `/api/v1/workspaces/${slug}/projects/${pid}/analytics`, null, tk)
  check('project analytics shape', pan.status === 200 && typeof pan.data?.totalItems === 'number' && Array.isArray(pan.data?.byPriority), 'status ' + pan.status)
  const esc = await api('PATCH', `/api/v1/workspaces/${slug}/projects/${pid}`, { estimateScale: 'Fibonacci' }, tk)
  check('estimate scale patch', esc.status < 300, 'status ' + esc.status)
  const plist = await api('GET', `/api/v1/workspaces/${slug}/projects?includeArchived=true`, null, tk)
  check('estimate scale persisted', plist.status === 200 && plist.data?.find?.(x => x.id === pid)?.estimateScale === 'Fibonacci', 'status ' + plist.status + ' scale ' + plist.data?.find?.(x => x.id === pid)?.estimateScale)
  const home = await api('GET', `/api/v1/workspaces/${slug}/home`, null, tk)
  check('home data', home.status === 200)
  const wsCsvRes = await fetch(BASE + '/api/v1/workspaces/' + slug + '/export', { headers: { Authorization: 'Bearer ' + tk } })
  const wsCsvText = await wsCsvRes.text()
  check('workspace csv export', wsCsvRes.status === 200 && wsCsvText.includes('project_key,project_name,item_key'), 'status ' + wsCsvRes.status)
  const adm = await api('GET', '/api/v1/admin/overview', null, tk)
  check('admin overview shape', adm.status === 200 && typeof adm.data?.totalUsers === 'number' && typeof adm.data?.totalWorkspaces === 'number', 'status ' + adm.status + ' keys ' + Object.keys(adm.data ?? {}).join(','))

  // ---- webhooks ----
  const wh = await api('POST', `/api/v1/workspaces/${slug}/webhooks`, { url: 'https://example.com/hook', onItemCreated: true, onItemUpdated: true }, tk)
  check('create webhook', wh.status < 300 && !!wh.data?.secret, 'status ' + wh.status)
  if (wh.data?.id) {
    const whd = await api('GET', `/api/v1/workspaces/${slug}/webhooks/${wh.data.id}/deliveries`, null, tk)
    check('webhook deliveries endpoint', whd.status === 200 && Array.isArray(whd.data), 'status ' + whd.status)
    // retry endpoint — delivery có thể chưa tồn tại nên chỉ kiểm tra endpoint phản hồi đúng contract khi có delivery
    if (whd.data?.length) {
      const retry = await api('POST', `/api/v1/workspaces/${slug}/webhooks/${wh.data.id}/deliveries/${whd.data[0].id}/retry`, {}, tk)
      check('webhook retry endpoint', retry.status === 200 && !!retry.data?.id, 'status ' + retry.status)
    }
  }

  // ---- api tokens ----
  const tok = await api('POST', `/api/v1/workspaces/${slug}/api-tokens`, { name: 'e2e token' }, tk)
  check('create api token', tok.status < 300, 'status ' + tok.status)
  const extTok = tok.data?.token ?? tok.data?.plainToken
  if (extTok) {
    const ext = await api('GET', `/openapi/v1/workspaces/${slug}/work-items?projectId=${pid}`, null, extTok)
    check('external api token works', ext.status === 200 && Array.isArray(ext.data), 'status ' + ext.status)
  }

  // ---- token scopes ----
  const roTok = await api('POST', `/api/v1/workspaces/${slug}/api-tokens`, { name: 'e2e readonly', scopes: ['read'] }, tk)
  check('create read-only token', roTok.status < 300, 'status ' + roTok.status)
  if (roTok.data?.token) {
    const roRead = await api('GET', `/openapi/v1/workspaces/${slug}/work-items?projectId=${pid}`, null, roTok.data.token)
    check('read-only token reads', roRead.status === 200, 'status ' + roRead.status)
    const roWrite = await api('POST', `/openapi/v1/workspaces/${slug}/work-items?projectId=${pid}`, { title: 'x' }, roTok.data.token)
    check('read-only token write blocked (403)', roWrite.status === 403, 'status ' + roWrite.status)
  }
  const tokList = await api('GET', `/api/v1/workspaces/${slug}/api-tokens`, null, tk)
  const roEntry = tokList.data?.find?.(t => t.name === 'e2e readonly')
  check('token list exposes scopes', Array.isArray(roEntry?.scopes) && roEntry.scopes.length === 1 && roEntry.scopes[0] === 'read', JSON.stringify(roEntry?.scopes))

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

  // mention notification (user2 vừa join, admin nhắc tới user2 trong comment)
  if (tk2) {
    const mc = await api('POST', `${pjBase}/items/${i1}/comments`, { bodyHtml: '<p>nhờ @student1@teamworkspace.local xem giúp</p>' }, tk)
    check('comment with mention', mc.status < 300, 'status ' + mc.status)
    await new Promise(r => setTimeout(r, 800))
    const notifs = await api('GET', '/api/v1/notifications', null, tk2)
    const hasMention = notifs.data?.items?.some?.(n => n.kind === "mention")
    check('mention notification received', !!hasMention, 'kinds: ' + (notifs.data?.map?.(n => n.kind).join(',') ?? 'none'))
  }

  // ---- teams ----
  const team = await api('POST', `/api/v1/workspaces/${slug}/teams`, { name: 'E2E Team', color: '#3366ff', description: 'test team' }, tk)
  check('create team', team.status === 201 && team.data?.id, 'status ' + team.status)
  const teamId = team.data?.id
  if (teamId) {
    const tlist = await api('GET', `/api/v1/workspaces/${slug}/teams`, null, tk)
    check('list teams', tlist.status === 200 && tlist.data?.some?.(t => t.id === teamId && t.memberCount >= 1), 'status ' + tlist.status)
    const tdetail = await api('GET', `/api/v1/workspaces/${slug}/teams/${teamId}`, null, tk)
    check('team detail has members', tdetail.status === 200 && tdetail.data?.members?.length >= 1, 'status ' + tdetail.status)
    const tpatch = await api('PATCH', `/api/v1/workspaces/${slug}/teams/${teamId}`, { description: 'updated' }, tk)
    check('update team', tpatch.status === 200 && tpatch.data?.description === 'updated', 'status ' + tpatch.status)
    const itTeam = await api('POST', pjBase + '/items', { title: 'Team assigned task', stateId: stTodo?.id, teamId }, tk)
    check('create item with team', itTeam.status === 201, 'status ' + itTeam.status)
    if (itTeam.data?.id) {
      const itGot = await api('GET', pjBase + '/items/' + itTeam.data.id, null, tk)
      check('item detail includes team', itGot.data?.teamId === teamId && itGot.data?.teamName === 'E2E Team', 'team: ' + itGot.data?.teamName)
      const itFilter = await api('GET', pjBase + '/items?teamId=' + teamId, null, tk)
      check('filter items by team', itFilter.status === 200 && itFilter.data?.items?.some?.(x => x.id === itTeam.data.id), 'status ' + itFilter.status)
      await api('PATCH', pjBase + '/items/' + itTeam.data.id, { clearTeam: true }, tk)
      const itGot2 = await api('GET', pjBase + '/items/' + itTeam.data.id, null, tk)
      check('clear item team', itGot2.data?.teamId == null, 'teamId: ' + itGot2.data?.teamId)
    }
    const tdel = await api('DELETE', `/api/v1/workspaces/${slug}/teams/${teamId}`, null, tk)
    check('delete team', tdel.status < 300, 'status ' + tdel.status)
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
