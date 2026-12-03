/**
 * 用户档案接口：对齐 Java UserProfileController（/api/banma/v1/users/profile/*）
 */
import { api } from './client'

/** 目标岗位（对齐 JobTargetRespDTO） */
export interface JobItem {
	/** 后端序列化为字符串（19 位大整数，JS number 会丢精度） */
	id: string
	company: string
	role: string
	city: string | null
	/** 进度五态：意向 / 已投递 / 面试中 / 已拿offer / 已挂 */
	status: string
	/** 毫秒时间戳 */
	createTime: number
}

/** 档案响应（对齐 UserProfileRespDTO） */
export interface UserProfile {
	/** 面试方向：四方向之一；未设置为 null */
	direction: string | null
	/** 目标岗位（创建时间倒序） */
	jobs: JobItem[]
}

/** 新增岗位参数 */
export interface JobCreateReq {
	company: string
	role: string
	city?: string
	status?: string
}

/** 查询档案（方向 + 岗位） */
export function getProfile() {
	return api.get<UserProfile>('/users/profile')
}

/** 更新面试方向 */
export function updateDirection(direction: string) {
	return api.put<void>('/users/profile/direction', { direction })
}

/** 新增目标岗位（返回完整对象，前端直接插入列表） */
export function createJob(req: JobCreateReq) {
	return api.post<JobItem>('/users/profile/jobs', req)
}

/** 删除目标岗位（物理删） */
export function deleteJob(id: string) {
	return api.delete<void>(`/users/profile/jobs/${id}`)
}

/** 更新岗位进度（五态白名单，后端按 id + 当前用户校验归属） */
export function updateJobStatus(id: string, status: string) {
	return api.put<void>(`/users/profile/jobs/${id}/status`, { status })
}
