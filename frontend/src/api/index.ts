// Điểm vào duy nhất của API layer. `tw` là generated client từ OpenAPI (Orval),
// facade domain (authApi, ...) bọc tên thân thiện phía trên.
import { getTeamWorkspaceApiV1 } from './generated'

export const tw = getTeamWorkspaceApiV1()
export { authApi } from './auth'
export { ApiError } from '../lib/api'
