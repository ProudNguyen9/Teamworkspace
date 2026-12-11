// E2E cho 16 chức năng nâng cao (F41–F59): transition rules, approvals, automation,
// recurring, custom fields, templates, worklogs, milestones, releases, initiatives,
// repo links, public intake, teamspaces, cross-project items/views, dashboards, export.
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

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function main() {
  const login = await api('POST', '/api/v1/auth/login', { email: 'admin@teamworkspace.local', password: 'TeamWorkspace.Test#2026' })
  check('login admin', login.status === 200 && login.data.accessToken)
  const tk = login.data.accessToken
  const login2 = await api('POST', '/api/v1/auth/login', { email: 'student1@teamworkspace.local', password: 'TeamWorkspace.Test#2026' })
  const tk2 = login2.data?.accessToken
  const me = await api('GET', '/api/v1/auth/me', null, tk)
  const me2 = await api('GET', '/api/v1/auth/me', null, tk2)
  check('login student', !!tk2 && !!me2.data?.id)

  const wsSlug = 'adv' + Date.now().toString(36)
  const ws = await api('POST', '/api/v1/workspaces', { name: 'E2E Adv ' + wsSlug, slug: wsSlug }, tk)
  check('create workspace', ws.status < 300, JSON.stringify(ws.data).slice(0, 150))
  const slug = ws.data?.slug

  const pj = await api('POST', `/api/v1/workspaces/${slug}/projects`, { name: 'Đồ án nâng cao', key: 'ADV' }, tk)
  check('create project', pj.status < 300, JSON.stringify(pj.data).slice(0, 150))
  const pid = pj.data?.id
  const pjBase = `/api/v1/workspaces/${slug}/projects/${pid}`

  const states = await api('GET', pjBase + '/states', null, tk)
  const stTodo = states.data?.find(s => /todo|chưa/i.test(s.name)) ?? states.data?.[1]
  const stProg = states.data?.find(s => /prog|đang/i.test(s.name)) ?? states.data?.[2]
  const stDone = states.data?.find(s => /done|hoàn|completed/i.test(s.group + ' ' + s.name)) ?? states.data?.[3]
  check('states seeded', states.status === 200 && stTodo && stDone, JSON.stringify(states.data).slice(0, 200))

  // thêm student làm project member (role Member — không phải lead/admin)
  const inv = await api('POST', `/api/v1/workspaces/${slug}/invites`, { email: 'student1@teamworkspace.local', role: 'member' }, tk)
  check('invite student', inv.status < 300, 'status ' + inv.status)
  const invList = await api('GET', '/api/v1/invites', null, tk2)
  const inv1 = invList.data?.find?.(i => i.workspaceSlug === slug || i.workspace?.slug === slug) ?? invList.data?.[0]
  if (inv1?.token) {
    const acp = await api('POST', '/api/v1/invites/respond', { token: inv1.token, accept: true }, tk2)
    check('student accepts invite', acp.status < 300, 'status ' + acp.status)
  } else check('student accepts invite', false, 'no invite found: ' + JSON.stringify(invList.data).slice(0, 200))
  const addM = await api('POST', `${pjBase}/members`, { userId: me2.data.id, role: 'member' }, tk)
  check('add student as project member', addM.status < 300 || addM.status === 409, 'status ' + addM.status)

  const lb = await api('POST', pjBase + '/labels', { name: 'auto-tag', color: '#ab1f24' }, tk)
  const lbId = lb.data?.id

  // ================= F41: quy tắc chuyển trạng thái =================
  const rule = await api('POST', pjBase + '/transition-rules', { fromStateId: null, toStateId: stDone.id, minRole: 'admin' }, tk)
  check('F41 create transition rule', rule.status === 201 || rule.status === 200, 'status ' + rule.status + ' ' + JSON.stringify(rule.data).slice(0, 120))
  const ruleId = typeof rule.data === 'string' ? rule.data : rule.data?.id
  const rulesList = await api('GET', pjBase + '/transition-rules', null, tk)
  check('F41 list transition rules', rulesList.status === 200 && rulesList.data?.length >= 1)

  const trItem = await api('POST', pjBase + '/items', { title: 'Item cần admin duyệt chuyển', stateId: stTodo.id }, tk)
  const trItemId = trItem.data?.id
  const denyMove = await api('PATCH', `${pjBase}/items/${trItemId}`, { stateId: stDone.id }, tk2)
  check('F41 member blocked from admin-only transition', denyMove.status === 403, 'status ' + denyMove.status)
  const denyMove2 = await api('POST', `${pjBase}/items/${trItemId}/move`, { stateId: stDone.id }, tk2)
  check('F41 member blocked via move endpoint', denyMove2.status === 403, 'status ' + denyMove2.status)
  const okMove = await api('PATCH', `${pjBase}/items/${trItemId}`, { stateId: stDone.id }, tk)
  check('F41 admin passes transition', okMove.status === 200, 'status ' + okMove.status)
  const patchRule = await api('PATCH', `${pjBase}/transition-rules/${ruleId}`, { minRole: 'member' }, tk)
  check('F41 patch rule role', patchRule.status < 300, 'status ' + patchRule.status)
  const trItem2 = await api('POST', pjBase + '/items', { title: 'Item member được chuyển', stateId: stTodo.id }, tk)
  const okMove2 = await api('POST', `${pjBase}/items/${trItem2.data?.id}/move`, { stateId: stProg.id }, tk2)
  check('F41 member can do unrestricted transition', okMove2.status === 200, 'status ' + okMove2.status)
  const delRule = await api('DELETE', `${pjBase}/transition-rules/${ruleId}`, null, tk)
  check('F41 delete transition rule', delRule.status === 204)

  // ================= F42: phê duyệt công việc =================
  const needApr = await api('PATCH', pjBase, { requireApprovalToComplete: true }, tk)
  check('F42 enable require-approval-to-complete', needApr.status < 300, 'status ' + needApr.status)
  const apItem = await api('POST', pjBase + '/items', { title: 'Item cần phê duyệt', stateId: stTodo.id }, tk)
  const apItemId = apItem.data?.id
  const blocked = await api('PATCH', `${pjBase}/items/${apItemId}`, { stateId: stDone.id }, tk)
  check('F42 completing without approval blocked', blocked.status === 400, 'status ' + blocked.status)
  const badApprover = await api('POST', `${pjBase}/items/${apItemId}/approvals`, { approverId: me2.data.id, note: 'nhờ em duyệt' }, tk)
  check('F42 non-lead approver rejected', badApprover.status === 400, 'status ' + badApprover.status)
  const apr = await api('POST', `${pjBase}/items/${apItemId}/approvals`, { approverId: me.data.id, note: 'Duyệt giúp anh' }, tk)
  check('F42 request approval', apr.status === 201, 'status ' + apr.status + ' ' + JSON.stringify(apr.data).slice(0, 150))
  const aprId = apr.data?.id
  const aprList = await api('GET', `${pjBase}/items/${apItemId}/approvals`, null, tk)
  check('F42 list approvals', aprList.status === 200 && aprList.data?.[0]?.status === 'Pending')
  const decideWrong = await api('POST', `${pjBase}/items/${apItemId}/approvals/${aprId}/decide`, { approve: true }, tk2)
  check('F42 outsider cannot decide', decideWrong.status === 403, 'status ' + decideWrong.status)
  const decide = await api('POST', `${pjBase}/items/${apItemId}/approvals/${aprId}/decide`, { approve: true, note: 'OK' }, tk)
  check('F42 approver approves', decide.status === 200 && decide.data?.status === 'Approved', 'status ' + decide.status)
  const nowOk = await api('PATCH', `${pjBase}/items/${apItemId}`, { stateId: stDone.id }, tk)
  check('F42 completion allowed after approval', nowOk.status === 200, 'status ' + nowOk.status)
  const aprItem2 = await api('POST', pjBase + '/items', { title: 'Item hủy duyệt', stateId: stTodo.id }, tk)
  const apr2 = await api('POST', `${pjBase}/items/${aprItem2.data?.id}/approvals`, { approverId: me.data.id }, tk)
  const cancel = await api('DELETE', `${pjBase}/items/${aprItem2.data?.id}/approvals/${apr2.data?.id}`, null, tk)
  check('F42 requester can cancel pending approval', cancel.status === 204, 'status ' + cancel.status)
  await api('PATCH', pjBase, { requireApprovalToComplete: false }, tk)

  // ================= F43: automation =================
  const autoRule = await api('POST', pjBase + '/automation-rules', {
    name: 'Khi vào Đang làm → urgent', trigger: 'StateChanged', triggerStateId: stProg.id,
    action: 'SetPriority', actionValue: 'urgent',
  }, tk)
  check('F43 create automation rule', autoRule.status === 201, 'status ' + autoRule.status + ' ' + JSON.stringify(autoRule.data).slice(0, 120))
  const autoItem = await api('POST', pjBase + '/items', { title: 'Item automation', stateId: stTodo.id }, tk)
  await api('POST', `${pjBase}/items/${autoItem.data?.id}/move`, { stateId: stProg.id }, tk)
  const autoCheck = await api('GET', `${pjBase}/items/${autoItem.data?.id}`, null, tk)
  check('F43 automation set priority on state change', autoCheck.data?.priority === 'Urgent' || autoCheck.data?.priority === 'urgent',
    'priority=' + autoCheck.data?.priority)

  const autoRule2 = await api('POST', pjBase + '/automation-rules', {
    name: 'Item mới → gán nhãn', trigger: 'ItemCreated', action: 'AddLabel', actionTargetId: lbId,
  }, tk)
  check('F43 create ItemCreated rule', autoRule2.status === 201, 'status ' + autoRule2.status)
  const autoItem2 = await api('POST', pjBase + '/items', { title: 'Item auto-label', stateId: stTodo.id }, tk)
  const autoCheck2 = await api('GET', `${pjBase}/items/${autoItem2.data?.id}`, null, tk)
  const hasLabel = autoCheck2.data?.labels?.some?.(l => (l.id ?? l.labelId) === lbId) || autoCheck2.data?.labelIds?.includes?.(lbId)
  check('F43 automation adds label on create', hasLabel === true, JSON.stringify(autoCheck2.data?.labels ?? autoCheck2.data?.labelIds).slice(0, 150))
  const badRule = await api('POST', pjBase + '/automation-rules', { name: 'x', trigger: 'bogus', action: 'Archive' }, tk)
  check('F43 invalid trigger rejected', badRule.status === 400 || badRule.status === 422, 'status ' + badRule.status)
  const autoList = await api('GET', pjBase + '/automation-rules', null, tk)
  check('F43 list automation rules', autoList.status === 200 && autoList.data?.length >= 2)
  const autoRuleId = typeof autoRule2.data === 'string' ? autoRule2.data : autoRule2.data?.id
  const disRule = await api('PATCH', `${pjBase}/automation-rules/${autoRuleId}`, { enabled: false }, tk)
  check('F43 disable rule', disRule.status === 204 || disRule.status === 200, 'status ' + disRule.status)

  // ================= F44: công việc định kỳ =================
  const recTitle = 'Sinh-viện-định-kỳ-' + Date.now().toString(36)
  const rec = await api('POST', pjBase + '/recurring', {
    title: recTitle, freq: 'Daily', interval: 1,
    nextRunAt: new Date(Date.now() - 60_000).toISOString(),
    payloadJson: JSON.stringify({ priority: 'medium', dueOffsetDays: 7, labelIds: [lbId] }),
  }, tk)
  check('F44 create recurring schedule', rec.status === 201 || rec.status === 200, 'status ' + rec.status)
  const recId = typeof rec.data === 'string' ? rec.data : rec.data?.id
  const recList = await api('GET', pjBase + '/recurring', null, tk)
  check('F44 list recurring', recList.status === 200 && recList.data?.some?.(r => r.title === recTitle))
  // chờ worker (chu kỳ 1 phút) sinh item
  let spawned = null
  for (let i = 0; i < 16; i++) {
    await sleep(8000)
    const l = await api('GET', pjBase + `/items?q=${encodeURIComponent(recTitle)}&pageSize=10`, null, tk)
    spawned = l.data?.items?.find?.(x => x.title === recTitle)
    if (spawned) break
  }
  check('F44 worker spawned recurring item', !!spawned, 'item not found after ~2min')
  const recAfter = await api('GET', pjBase + '/recurring', null, tk)
  const recRow = recAfter.data?.find?.(r => r.title === recTitle)
  check('F44 next run advanced', !!recRow && new Date(recRow.nextRunAt) > new Date(), recRow?.nextRunAt)
  const delRec = await api('DELETE', `${pjBase}/recurring/${recId}`, null, tk)
  check('F44 delete recurring', delRec.status === 204, 'status ' + delRec.status)

  // ================= F45: custom fields =================
  const fNum = await api('POST', pjBase + '/custom-fields', { name: 'Trọng số', type: 'Number' }, tk)
  check('F45 create number field', fNum.status === 201, 'status ' + fNum.status)
  const fNumId = typeof fNum.data === 'string' ? fNum.data : fNum.data?.id
  const fSel = await api('POST', pjBase + '/custom-fields', { name: 'Giai đoạn', type: 'Select', optionsJson: '["Khảo sát","Thiết kế","Lập trình"]' }, tk)
  check('F45 create select field', fSel.status === 201, 'status ' + fSel.status)
  const fSelId = typeof fSel.data === 'string' ? fSel.data : fSel.data?.id
  const cfItem = await api('POST', pjBase + '/items', { title: 'Item custom field', stateId: stTodo.id }, tk)
  const cfItemId = cfItem.data?.id
  const setVals = await api('PATCH', `${pjBase}/items/${cfItemId}`, { customValues: { [fNumId]: 3.5, [fSelId]: 'Thiết kế' } }, tk)
  check('F45 set custom values via item patch', setVals.status === 200, 'status ' + setVals.status + ' ' + JSON.stringify(setVals.data).slice(0, 150))
  const getVals = await api('GET', `${pjBase}/items/${cfItemId}/custom-values`, null, tk)
  const vNum = getVals.data?.find?.(v => v.fieldId === fNumId)
  const vSel = getVals.data?.find?.(v => v.fieldId === fSelId)
  check('F45 custom values persisted', vNum?.value === 3.5 && vSel?.value === 'Thiết kế', JSON.stringify(getVals.data).slice(0, 200))
  const badVal = await api('PATCH', `${pjBase}/items/${cfItemId}`, { customValues: { [fSelId]: 'Không tồn tại' } }, tk)
  check('F45 invalid select value rejected', badVal.status === 400, 'status ' + badVal.status)
  const cfList = await api('GET', pjBase + '/custom-fields', null, tk)
  check('F45 list custom fields', cfList.status === 200 && cfList.data?.length >= 2)
  const delField = await api('DELETE', `${pjBase}/custom-fields/${fSelId}`, null, tk)
  check('F45 delete field', delField.status === 204, 'status ' + delField.status)

  // ================= F46: templates =================
  const tplItem = await api('POST', `/api/v1/workspaces/${slug}/templates`, {
    name: 'Mẫu báo lỗi', scope: 'Item', projectId: pid,
    payloadJson: JSON.stringify({ title: '[BUG] ', priority: 'high', descriptionHtml: '<p>Mô tả lỗi</p>' }),
  }, tk)
  check('F46 create item template', tplItem.status === 201, 'status ' + tplItem.status)
  const tplProj = await api('POST', `/api/v1/workspaces/${slug}/templates`, {
    name: 'Mẫu đồ án', scope: 'Project',
    payloadJson: JSON.stringify({
      states: [
        { name: 'Mới', color: '#8a8f98', group: 'Unstarted', isDefault: true },
        { name: 'Đang thực hiện', color: '#f5a524', group: 'Started' },
        { name: 'Nghiệm thu', color: '#00c292', group: 'Completed' },
      ],
      kinds: [{ name: 'Nhiệm vụ', icon: 'task', color: '#46505c', isDefault: true }],
      labels: [{ name: 'quan-trọng', color: '#ab1f24' }],
    }),
  }, tk)
  check('F46 create project template', tplProj.status === 201, 'status ' + tplProj.status)
  const tplList = await api('GET', `/api/v1/workspaces/${slug}/templates?scope=Project`, null, tk)
  check('F46 list templates filtered', tplList.status === 200 && tplList.data?.some?.(t => t.name === 'Mẫu đồ án'))
  const pjTpl = await api('POST', `/api/v1/workspaces/${slug}/projects`, { name: 'Project từ mẫu', key: 'TPL', templateId: tplProj.data?.id }, tk)
  check('F46 create project from template', pjTpl.status < 300, 'status ' + pjTpl.status)
  const tplStates = await api('GET', `/api/v1/workspaces/${slug}/projects/${pjTpl.data?.id}/states`, null, tk)
  check('F46 template applied (3 custom states)', tplStates.data?.length === 3 && tplStates.data.some(s => s.name === 'Nghiệm thu'),
    JSON.stringify(tplStates.data?.map?.(s => s.name)))
  const tplLabels = await api('GET', `/api/v1/workspaces/${slug}/projects/${pjTpl.data?.id}/labels`, null, tk)
  check('F46 template labels applied', tplLabels.status === 200 && tplLabels.data?.some?.(l => l.name === 'quan-trọng'),
    JSON.stringify(tplLabels.data).slice(0, 150))
  const pid2 = pjTpl.data?.id

  // ================= F47: worklogs =================
  const wlItem = await api('POST', pjBase + '/items', { title: 'Item ghi giờ', stateId: stTodo.id }, tk)
  const wlItemId = wlItem.data?.id
  const wl = await api('POST', `${pjBase}/items/${wlItemId}/worklogs`, { minutes: 90, note: 'Làm tài liệu', workDate: '2026-12-08' }, tk)
  check('F47 log work', wl.status === 201 && wl.data?.minutes === 90, 'status ' + wl.status)
  const wl2 = await api('POST', `${pjBase}/items/${wlItemId}/worklogs`, { minutes: 30 }, tk2)
  check('F47 second member logs work', wl2.status === 201, 'status ' + wl2.status)
  const wlList = await api('GET', `${pjBase}/items/${wlItemId}/worklogs`, null, tk)
  check('F47 list worklogs', wlList.status === 200 && wlList.data?.length === 2 && wlList.data.reduce((s, w) => s + w.minutes, 0) === 120,
    JSON.stringify(wlList.data).slice(0, 200))
  const wlDetail = await api('GET', `${pjBase}/items/${wlItemId}`, null, tk)
  check('F47 item detail exposes logged minutes', wlDetail.data?.worklogMinutes === 120 || wlDetail.data?.loggedMinutes === 120,
    JSON.stringify(wlDetail.data).slice(0, 200))
  const delWl = await api('DELETE', `${pjBase}/items/${wlItemId}/worklogs/${wl.data?.id}`, null, tk)
  check('F47 delete own worklog', delWl.status === 204, 'status ' + delWl.status)
  const delOther = await api('DELETE', `${pjBase}/items/${wlItemId}/worklogs/${wl2.data?.id}`, null, tk)
  check('F47 admin deletes other worklog', delOther.status === 204, 'status ' + delOther.status)

  // ================= F48: milestones =================
  const ms = await api('POST', pjBase + '/milestones', { name: 'Bảo vệ giữa kỳ', dueDate: '2026-12-31', description: 'Mốc báo cáo' }, tk)
  check('F48 create milestone', ms.status === 201 && ms.data?.name === 'Bảo vệ giữa kỳ', 'status ' + ms.status)
  const msId = ms.data?.id
  const asgMs = await api('PATCH', `${pjBase}/items/${cfItemId}`, { milestoneId: msId }, tk)
  check('F48 assign item to milestone', asgMs.status === 200, 'status ' + asgMs.status)
  const msList = await api('GET', pjBase + '/milestones', null, tk)
  const msRow = msList.data?.find?.(m => m.id === msId)
  check('F48 milestone progress counts', msRow?.totalItems >= 1, JSON.stringify(msRow))
  const updMs = await api('PATCH', `${pjBase}/milestones/${msId}`, { dueDate: '2027-01-15' }, tk)
  check('F48 update milestone', updMs.status === 200 && updMs.data?.dueDate === '2027-01-15', 'status ' + updMs.status)
  const delMs = await api('DELETE', `${pjBase}/milestones/${msId}`, null, tk)
  check('F48 delete milestone', delMs.status === 204, 'status ' + delMs.status)
  const cfAfter = await api('GET', `${pjBase}/items/${cfItemId}`, null, tk)
  check('F48 item milestone cleared on delete', !cfAfter.data?.milestoneId, JSON.stringify(cfAfter.data?.milestoneId))

  // ================= F49: releases =================
  const rel = await api('POST', pjBase + '/releases', { name: 'Phát hành v1', version: '1.0.0', status: 'Planned', releaseDate: '2027-01-01' }, tk)
  check('F49 create release', rel.status === 201 && rel.data?.status === 'Planned', 'status ' + rel.status)
  const relId = rel.data?.id
  await api('PATCH', `${pjBase}/items/${cfItemId}`, { releaseId: relId }, tk)
  const relList = await api('GET', pjBase + '/releases', null, tk)
  check('F49 release counts items', relList.data?.find?.(r => r.id === relId)?.totalItems >= 1, JSON.stringify(relList.data).slice(0, 200))
  const relPub = await api('PATCH', `${pjBase}/releases/${relId}`, { status: 'Released' }, tk)
  check('F49 mark released', relPub.status === 200 && relPub.data?.status === 'Released', 'status ' + relPub.status)
  const delRel = await api('DELETE', `${pjBase}/releases/${relId}`, null, tk)
  check('F49 delete release', delRel.status === 204, 'status ' + delRel.status)

  // ================= F50: initiatives =================
  const ini = await api('POST', `/api/v1/workspaces/${slug}/initiatives`, { name: 'Tăng chất lượng đồ án', status: 'Planned', targetDate: '2027-06-01' }, tk)
  check('F50 create initiative', ini.status === 201, 'status ' + ini.status + ' ' + JSON.stringify(ini.data).slice(0, 150))
  const iniId = ini.data?.id
  const link = await api('PUT', `/api/v1/workspaces/${slug}/initiatives/${iniId}/projects`, { projectIds: [pid, pid2] }, tk)
  check('F50 link projects', link.status === 204, 'status ' + link.status)
  const iniDetail = await api('GET', `/api/v1/workspaces/${slug}/initiatives/${iniId}`, null, tk)
  check('F50 initiative detail with per-project progress',
    iniDetail.status === 200 && iniDetail.data?.projects?.length === 2, JSON.stringify(iniDetail.data).slice(0, 250))
  const iniList = await api('GET', `/api/v1/workspaces/${slug}/initiatives`, null, tk)
  check('F50 initiative list totals', iniList.data?.find?.(i => i.id === iniId)?.totalItems >= 1, JSON.stringify(iniList.data).slice(0, 200))
  const delIni = await api('DELETE', `/api/v1/workspaces/${slug}/initiatives/${iniId}`, null, tk)
  check('F50 delete initiative', delIni.status === 204, 'status ' + delIni.status)

  // ================= F51: repo link + external refs =================
  const repo = await api('POST', pjBase + '/repos', { provider: 'GitHub', repoUrl: 'https://github.com/octocat/Hello-World' }, tk)
  check('F51 connect GitHub repo', repo.status === 201, 'status ' + repo.status + ' ' + JSON.stringify(repo.data).slice(0, 120))
  const repoId = typeof repo.data === 'string' ? repo.data : repo.data?.id
  const repoList = await api('GET', pjBase + '/repos', null, tk)
  check('F51 list repos', repoList.status === 200 && repoList.data?.[0]?.provider === 'GitHub')
  const badRepo = await api('POST', pjBase + '/repos', { provider: 'GitHub', repoUrl: 'https://gitlab.com/x/y' }, tk)
  check('F51 wrong provider URL rejected', badRepo.status === 400 || badRepo.status === 422, 'status ' + badRepo.status)
  const imp = await api('POST', `${pjBase}/repos/${repoId}/import`, {}, tk)
  check('F51 import handles network result gracefully', imp.status === 200 || imp.status === 400,
    'status ' + imp.status + ' ' + JSON.stringify(imp.data).slice(0, 150))
  if (imp.status === 200) check('F51 import response shape', typeof imp.data?.imported === 'number' && typeof imp.data?.skipped === 'number')
  const xref = await api('POST', `${pjBase}/items/${cfItemId}/external-refs`, {
    provider: 'github', externalKey: 'octocat/Hello-World#1347', url: 'https://github.com/octocat/Hello-World/issues/1347', title: 'Sample issue',
  }, tk)
  check('F51 manual external ref', xref.status === 201, 'status ' + xref.status)
  const xrefList = await api('GET', `${pjBase}/items/${cfItemId}/external-refs`, null, tk)
  check('F51 list external refs', xrefList.status === 200 && xrefList.data?.[0]?.externalKey === 'octocat/Hello-World#1347')
  const delRepo = await api('DELETE', `${pjBase}/repos/${repoId}`, null, tk)
  check('F51 delete repo', delRepo.status === 204, 'status ' + delRepo.status)

  // ================= F53: intake form công khai =================
  const share = await api('POST', pjBase + '/intake-share', { enabled: true, requireEmail: true, allowPriority: true }, tk)
  check('F53 enable public intake', share.status === 200 && share.data?.token, 'status ' + share.status)
  const shareToken = share.data?.token
  const form = await api('GET', `/api/public/intake/${shareToken}`)
  check('F53 public form loads anonymous', form.status === 200 && form.data?.projectName === 'Đồ án nâng cao' && form.data?.requireEmail === true,
    JSON.stringify(form.data).slice(0, 200))
  const noEmail = await api('POST', `/api/public/intake/${shareToken}`, { title: 'Yêu cầu không email' })
  check('F53 submit without required email rejected', noEmail.status === 400 || noEmail.status === 422, 'status ' + noEmail.status)
  const pub = await api('POST', `/api/public/intake/${shareToken}`, {
    title: 'Đề xuất tính năng mới', descriptionText: 'Mong muốn có dark mode', email: 'sponsor@dntu.edu.vn', priority: 'high',
  })
  check('F53 public submit works', pub.status === 200 && pub.data?.submitted === true, JSON.stringify(pub.data).slice(0, 150))
  const inbox = await api('GET', pjBase + '/intake?status=Pending', null, tk)
  check('F53 submission lands in intake inbox', inbox.status === 200 && inbox.data?.some?.(i => i.title === 'Đề xuất tính năng mới' && i.createdByEmail === 'sponsor@dntu.edu.vn'),
    JSON.stringify(inbox.data).slice(0, 250))
  const regen = await api('POST', pjBase + '/intake-share/regenerate', {}, tk)
  check('F53 regenerate token', regen.status === 200 && regen.data?.token && regen.data.token !== shareToken)
  const oldToken = await api('GET', `/api/public/intake/${shareToken}`)
  check('F53 old token dead after regenerate', oldToken.status === 404, 'status ' + oldToken.status)
  const disable = await api('POST', pjBase + '/intake-share', { enabled: false }, tk)
  const closed = await api('GET', `/api/public/intake/${regen.data.token}`)
  check('F53 disabled share closes form', disable.status === 200 && closed.status === 404, 'closed status ' + closed.status)

  // ================= F54: teamspaces =================
  const ts = await api('POST', `/api/v1/workspaces/${slug}/teamspaces`, { name: 'Khoa CNTT', projectIds: [pid, pid2], icon: 'layers' }, tk)
  check('F54 create teamspace', ts.status === 201, 'status ' + ts.status + ' ' + JSON.stringify(ts.data).slice(0, 150))
  const tsId = ts.data?.id
  const tsDetail = await api('GET', `/api/v1/workspaces/${slug}/teamspaces/${tsId}`, null, tk)
  check('F54 teamspace detail projects progress', tsDetail.status === 200 && tsDetail.data?.projects?.length === 2,
    JSON.stringify(tsDetail.data).slice(0, 250))
  const tsPatch = await api('PATCH', `/api/v1/workspaces/${slug}/teamspaces/${tsId}`, { projectIds: [pid] }, tk)
  const tsDetail2 = await api('GET', `/api/v1/workspaces/${slug}/teamspaces/${tsId}`, null, tk)
  check('F54 re-link teamspace projects', tsPatch.status === 200 && tsDetail2.data?.projects?.length === 1,
    'status ' + tsPatch.status + ' projects ' + tsDetail2.data?.projects?.length)
  const tsList = await api('GET', `/api/v1/workspaces/${slug}/teamspaces`, null, tk)
  check('F54 teamspace list', tsList.status === 200 && tsList.data?.[0]?.projectCount === 1)
  const delTs = await api('DELETE', `/api/v1/workspaces/${slug}/teamspaces/${tsId}`, null, tk)
  check('F54 delete teamspace', delTs.status === 204, 'status ' + delTs.status)

  // ================= F56: workspace items + views liên dự án =================
  // tạo item ở project thứ 2 để kiểm tra liên dự án
  const st2 = await api('GET', `/api/v1/workspaces/${slug}/projects/${pid2}/states`, null, tk)
  const it2p = await api('POST', `/api/v1/workspaces/${slug}/projects/${pid2}/items`, { title: 'Item project 2', stateId: st2.data?.[0]?.id }, tk)
  check('F56 seed item in second project', it2p.status < 300, 'status ' + it2p.status)
  const wsItems = await api('GET', `/api/v1/workspaces/${slug}/items?pageSize=100`, null, tk)
  const across = new Set(wsItems.data?.items?.map?.(i => i.projectId) ?? [])
  check('F56 workspace items spans projects', wsItems.status === 200 && across.size >= 2, 'projects ' + across.size)
  const wsQ = await api('GET', `/api/v1/workspaces/${slug}/items?q=${encodeURIComponent('ghi giờ')}`, null, tk)
  check('F56 workspace items search filter', wsQ.status === 200 && wsQ.data?.items?.some?.(i => i.title === 'Item ghi giờ'),
    JSON.stringify(wsQ.data?.items?.map?.(i => i.title)).slice(0, 200))
  const wsGroup = await api('GET', `/api/v1/workspaces/${slug}/items?stateGroup=Completed`, null, tk)
  check('F56 workspace items stateGroup filter', wsGroup.status === 200 && wsGroup.data?.items?.every?.(i => i.stateGroup === 'Completed'),
    JSON.stringify(wsGroup.data?.items?.map?.(i => i.stateGroup)).slice(0, 150))
  const wsForbidden = await api('GET', `/api/v1/workspaces/${slug}/items`, null, null)
  check('F56 anonymous rejected', wsForbidden.status === 401, 'status ' + wsForbidden.status)

  const wv = await api('POST', `/api/v1/workspaces/${slug}/views`, {
    name: 'Việc ưu tiên toàn workspace', filtersJson: '{"priority":"urgent"}', displayJson: '{"groupBy":"project"}', isShared: true,
  }, tk)
  check('F56 create shared workspace view', wv.status === 201, 'status ' + wv.status)
  const wvId = wv.data?.id
  const wvList = await api('GET', `/api/v1/workspaces/${slug}/views`, null, tk2)
  check('F56 shared view visible to member', wvList.status === 200 && wvList.data?.some?.(x => x.id === wvId))
  const wvForeign = await api('PATCH', `/api/v1/workspaces/${slug}/views/${wvId}`, { name: 'x', filtersJson: '{}', displayJson: '{}', isShared: false }, tk2)
  check('F56 non-owner cannot edit view', wvForeign.status === 403, 'status ' + wvForeign.status)
  const delWv = await api('DELETE', `/api/v1/workspaces/${slug}/views/${wvId}`, null, tk)
  check('F56 owner deletes view', delWv.status === 204, 'status ' + delWv.status)

  // ================= F57: dashboards =================
  const dash = await api('POST', `/api/v1/workspaces/${slug}/dashboards`, {
    name: 'Bảng điều khiển khoa', layoutJson: JSON.stringify([{ w: 'stat', key: 'items-total' }, { w: 'chart', key: 'by-state' }]), isShared: true,
  }, tk)
  check('F57 create dashboard', dash.status === 201, 'status ' + dash.status)
  const dashId = typeof dash.data === 'string' ? dash.data : dash.data?.id
  const dashList = await api('GET', `/api/v1/workspaces/${slug}/dashboards`, null, tk2)
  check('F57 shared dashboard visible to member', dashList.status === 200 && dashList.data?.some?.(d => d.id === dashId),
    JSON.stringify(dashList.data).slice(0, 200))
  const dashForeign = await api('PATCH', `/api/v1/workspaces/${slug}/dashboards/${dashId}`, { name: 'Hacked' }, tk2)
  check('F57 non-owner cannot edit dashboard', dashForeign.status === 403, 'status ' + dashForeign.status)
  const dashPatch = await api('PATCH', `/api/v1/workspaces/${slug}/dashboards/${dashId}`, { layoutJson: '[]' }, tk)
  check('F57 owner edits dashboard', dashPatch.status === 204, 'status ' + dashPatch.status)
  const badDash = await api('POST', `/api/v1/workspaces/${slug}/dashboards`, { name: 'x', layoutJson: 'not json' }, tk)
  check('F57 invalid layout rejected', badDash.status === 400 || badDash.status === 422, 'status ' + badDash.status)
  const delDash = await api('DELETE', `/api/v1/workspaces/${slug}/dashboards/${dashId}`, null, tk)
  check('F57 delete dashboard', delDash.status === 204, 'status ' + delDash.status)

  // ================= F59: export theo bộ lọc =================
  const expJson = await api('GET', `/api/v1/workspaces/${slug}/items/export?format=json`, null, tk, true)
  const expJsonBody = await expJson.json()
  check('F59 export JSON', expJson.status === 200 && Array.isArray(expJsonBody) && expJsonBody.length >= 1,
    'items ' + (Array.isArray(expJsonBody) ? expJsonBody.length : 'n/a'))
  const expXlsx = await api('GET', `/api/v1/workspaces/${slug}/items/export?format=xlsx`, null, tk, true)
  const buf = Buffer.from(await expXlsx.arrayBuffer())
  check('F59 export XLSX', expXlsx.status === 200 && buf.length > 200 && buf[0] === 0x50 && buf[1] === 0x4b,
    'status ' + expXlsx.status + ' bytes ' + buf.length)
  const expFiltered = await api('GET', `/api/v1/workspaces/${slug}/items/export?format=json&stateGroup=Completed`, null, tk, true)
  const filteredBody = await expFiltered.json()
  check('F59 export respects stateGroup filter', Array.isArray(filteredBody) && filteredBody.every(i => i.stateGroup === 'Completed'),
    'rows ' + (Array.isArray(filteredBody) ? filteredBody.length : 'n/a'))
  const expProj = await api('GET', `/api/v1/workspaces/${slug}/items/export?format=json&projectId=${pid2}`, null, tk, true)
  const projBody = await expProj.json()
  check('F59 export respects project filter', Array.isArray(projBody) && projBody.every(i => i.projectId === pid2),
    'rows ' + (Array.isArray(projBody) ? projBody.length : 'n/a'))

  console.log(`\n===== ${pass} PASS / ${fail} FAIL =====`)
  if (fails.length) { console.log('FAILED:', fails.join(' | ')); process.exit(1) }
}

main().catch(e => { console.error('FATAL', e); process.exit(1) })
