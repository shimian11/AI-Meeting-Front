/**
 * 面试相关接口：会话创建 / 简历上传
 * 对齐 Java：
 *   InterviewSessionController（/api/banma/v1/interview/*）
 *   AgentFileController（/api/banma/v1/agents/files/*）
 */

import { api, apiLong } from './client'
import type { AnswerReq, AnswerResp, CurrentQuestionResp, ReportDetail, ReportItem } from './types'

/** 创建会话的响应（对齐 InterviewSessionCreateRespDTO） */
export interface SessionCreated {
	sessionId: string
	status: string
}

/** 上传响应（对齐 AgentFileUploadRespDTO） */
export interface FileUploaded {
	/** 后端序列化为字符串（19 位自增主键，JS number 会丢精度） */
	id: string
	bizType: string | null
	fileName: string
	fileSize: number
	fileUrl: string
	createTime: string
}

/**
 * 创建面试会话
 * 后端按当前登录用户新建一条会话记录，返回 sessionId 供后续上传/出题使用
 */
export function createSession() {
	return api.post<SessionCreated>('/interview/sessions')
}

/**
 * 上传简历文件
 *
 * 步骤：
 *   1. 构造 FormData，键名 file 必须对齐后端 @RequestPart("file")
 *   2. bizType 标记业务用途（后端存库时区分简历/题库/音频）
 *   3. 不手动设置 Content-Type —— 浏览器会带上 multipart 边界，
 *      手动设成 'multipart/form-data' 反而会丢失 boundary 导致后端解析失败
 */
export function uploadResume(file: File) {
	const fd = new FormData()
	fd.append('file', file)
	fd.append('bizType', 'resume')
	return api.post<FileUploaded>('/agents/files/upload', fd)
}

/** 档案页简历项（对齐后端 ResumeListRespDTO） */
export interface ResumeItem {
	/** 后端序列化为字符串（19 位大整数，JS number 会丢精度） */
	id: string
	fileName: string
	fileSize: number
	/** 后端 Date 序列化为毫秒时间戳 */
	updateTime: number
	/** 0 否 1 是 */
	isDefault: number
	/** 预签名地址，7 天有效；每次拉列表都是新的，不要缓存 */
	previewUrl: string
}

/** 简历列表（每次调用后端都会重新签发 previewUrl） */
export function getResumes() {
	return api.get<ResumeItem[]>('/users/resumes')
}

/** 设为默认简历 */
export function setDefaultResume(id: string) {
	return api.put<void>(`/users/resumes/${id}/default`)
}

/** 删除简历（物理删除；删默认时后端会自动顺延一份） */
export function deleteResume(id: string) {
	return api.delete<void>(`/users/resumes/${id}`)
}

/* ══════════════════════════════════════════════════════════
 * 答题与报告（2026-11-15 代写，R16 例外）
 * 说明：为让页面能立刻对着真接口跑，这 4 个封装由 Agent 代写。
 *      它们只是「路径 + 类型」的机械映射，无业务判断；你可以随时改写。
 *      真正留给你的是：会话状态机、提交流程、SSE 消费。
 * ══════════════════════════════════════════════════════════ */


/** 当前题：进入面试间或点「下一题」 */
export function getCurrentQuestion(sessionId: string) {
	return api.get<CurrentQuestionResp>(`/interview/sessions/${sessionId}/current-question`)
}

/** 提交本题答案：AI 评分 3~8 秒，必须用 60s 实例 */
export function submitAnswer(sessionId: string, req: AnswerReq) {
	return apiLong.post<AnswerResp>(`/interview/sessions/${sessionId}/interview/answer-json`, req)
}

/** 报告列表（分页） */
export function listReports(pageNum = 1, pageSize = 20) {
	return api.get<{ records: ReportItem[]; total: number }>('/interview/interview/records', {
		params: { pageNum, pageSize },
	})
}

/**
 * 保存面试记录：把 Redis 里的运行时快照落成 interview_record。
 *
 * <p>不调这个接口，报告列表永远为空——记录是手动触发的，不是自动生成的。</p>
 */
export function saveInterviewRecord(sessionId: string) {
	return api.post<void>(`/interview/interview/record/save-from-redis/${sessionId}`)
}

/** 报告详情：总分 + 雷达 + 逐题复盘 */
export function getReportDetail(sessionId: string) {
	return api.get<ReportDetail>(`/interview/interview/record/${sessionId}`)
}

/** 推进到下一题：返回结构与当前题一致 */
export function advanceQuestion(sessionId: string) {
	return api.get<CurrentQuestionResp>(`/interview/sessions/${sessionId}/next-question`)
}

/** 会话恢复快照（对齐 InterviewSessionRestoreRespDTO） */
export interface InterviewSessionRestore {
	sessionId: string
	/** INIT / READY / IN_PROGRESS / COMPLETED 等 */
	status: string
	/** 是否还能接着答：false 表示已结束，或还没出过题 */
	canResume: boolean | null
	/** 简历访问地址（后端已现签，非库里的 minio:// 对象键） */
	resumeFileUrl: string | null
	resumeScore: number | null
	interviewType: string | null
	/** 简历改进建议（序号 → 建议） */
	suggestions: Record<string, string> | null
}

/**
 * 断线恢复：返回会话快照，用于「接着上次继续」。
 *
 * 会话不存在/无权访问时后端抛错，调用方按「无快照」处理即可。
 */
export function restoreSession(sessionId: string) {
	return api.get<InterviewSessionRestore>(`/interview/sessions/${sessionId}/restore`)
}

/** 会话题库（题号 → 题干）；Redis 为空时后端从库里回补 */
export function getSessionQuestions(sessionId: string) {
	return api.get<Record<string, string>>(`/interview/sessions/${sessionId}/interview/questions`)
}

/** 结束面试：后端落记录并补齐结束态，已答部分也会计入报告 */
export function finishSession(sessionId: string) {
	return api.put<void>(`/interview/sessions/${sessionId}/finish`)
}
