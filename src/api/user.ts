/**
 * 用户档案接口：对齐 Java UserProfileController（/api/banma/v1/users/*）
 */
import { api } from './client'

/** 档案响应（对齐 UserProfileRespDTO） */
export interface UserProfile {
	/** 面试方向：四方向之一；未设置为 null */
	direction: string | null
}

/** 查询档案 */
export function getProfile() {
	return api.get<UserProfile>('/users/profile')
}

/** 更新面试方向 */
export function updateDirection(direction: string) {
	return api.put<void>('/users/profile/direction', { direction })
}
