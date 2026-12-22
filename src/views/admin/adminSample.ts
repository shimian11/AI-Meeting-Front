/**
 * 运营控制台 · 样例数据与能力矩阵（C0 界面先行，ADR-015 / front/02 §4.5）
 *
 * ⚠️ 数据来源待接后端：本文件全部为样例数据，C1 / C2 接入真实接口后删除。
 * 角色（VIEWER / EDITOR / OWNER）在 C2 由后端 admin_permission.role 提供，
 * 前端只做体验层显隐，真正的边界在后端角色注解（403）。
 */
import { ref } from 'vue'

/** 控制台三值角色（ADR-015） */
export type AdminRole = 'VIEWER' | 'EDITOR' | 'OWNER'

/** 样例角色持久化 key：C0 用本地选择预览三值差异，C2 改为后端只读 */
const ROLE_KEY = 'banma:admin-role'

/** 当前样例角色（默认 OWNER，方便首次打开能看到全部界面） */
export const adminRole = ref<AdminRole>((localStorage.getItem(ROLE_KEY) as AdminRole) || 'OWNER')

/** 切换样例角色（仅 C0 阶段使用） */
export function setAdminRole(role: AdminRole) {
	adminRole.value = role
	localStorage.setItem(ROLE_KEY, role)
}

/** 能力矩阵：与 front/02 §4.5 / 原型 admin.html v0.2 一致 */
export const adminCan = {
	/** 上传文档：EDITOR / OWNER */
	upload: (role: AdminRole) => role === 'EDITOR' || role === 'OWNER',
	/** 删除文档：仅 OWNER */
	deleteDoc: (role: AdminRole) => role === 'OWNER',
	/** 重试任务：EDITOR / OWNER */
	retry: (role: AdminRole) => role === 'EDITOR' || role === 'OWNER',
	/** 导出 / 配额页 / 系统页：仅 OWNER */
	owner: (role: AdminRole) => role === 'OWNER',
}

/** 状态语义（状态语义色是控制台唯一的撞色例外） */
export interface StatusMeta {
	label: string
	tone: 'ok' | 'run' | 'bad' | 'warn' | 'muted'
}

/** 状态 → 中文标签与语义色：覆盖文档、任务、Trace 三处状态枚举 */
export const STATUS_META: Record<string, StatusMeta> = {
	READY: { label: '已发布', tone: 'ok' },
	PROCESSING: { label: '处理中', tone: 'run' },
	QUEUED: { label: '排队', tone: 'muted' },
	FAILED: { label: '失败', tone: 'bad' },
	RUNNING: { label: '运行中', tone: 'run' },
	SUCCEEDED: { label: '成功', tone: 'ok' },
	INTERRUPTED: { label: '中断', tone: 'warn' },
	OK: { label: '正常', tone: 'ok' },
	WARN: { label: '警告', tone: 'warn' },
	ERR: { label: '错误', tone: 'bad' },
}

/** 题库四方向：与用户档案的方向枚举一致 */
export const DIRECTIONS = ['后端开发', '前端开发', 'Agent应用开发', 'AI全栈开发'] as const

/** 题库文档（样例） */
export interface AdminDoc {
	id: string
	name: string
	direction: string
	chunks: number
	status: string
	size: string
	updatedAt: string
}

export const sampleDocs: AdminDoc[] = [
	{ id: 'doc_101', name: 'Java 八股_2024.pdf', direction: '后端开发', chunks: 486, status: 'READY', size: '3.8 MB', updatedAt: '12-19 14:22' },
	{ id: 'doc_102', name: 'Redis 面经合集.pdf', direction: '后端开发', chunks: 312, status: 'READY', size: '2.1 MB', updatedAt: '12-19 11:06' },
	{ id: 'doc_103', name: '系统设计_交易履约.pdf', direction: '后端开发', chunks: 274, status: 'READY', size: '1.7 MB', updatedAt: '12-18 20:41' },
	{ id: 'doc_104', name: 'MQ 与幂等面试题.pdf', direction: '后端开发', chunks: 0, status: 'PROCESSING', size: '4.6 MB', updatedAt: '12-20 09:34' },
	{ id: 'doc_105', name: '前端八股_v2.pdf', direction: '前端开发', chunks: 0, status: 'FAILED', size: '5.2 MB', updatedAt: '12-20 10:18' },
	{ id: 'doc_106', name: '算法题_手写模板.pdf', direction: 'AI全栈开发', chunks: 198, status: 'READY', size: '1.1 MB', updatedAt: '12-17 09:30' },
]

/** 入库任务（样例） */
export interface AdminJob {
	id: string
	docName: string
	status: string
	/** 进度百分比 0~100 */
	progress: number
	/** 当前步骤说明 */
	step: string
	elapsed: string
	errorCode: string | null
	traceId: string | null
}

export const sampleJobs: AdminJob[] = [
	{ id: 'job_8f2a41', docName: 'MQ 与幂等面试题.pdf', status: 'RUNNING', progress: 66, step: '正在向量化 320/486 块', elapsed: '48s', errorCode: null, traceId: 'tr_8f2a41c9' },
	{ id: 'job_5c19be', docName: '前端八股_v2.pdf', status: 'FAILED', progress: 0, step: '—', elapsed: '12s', errorCode: 'PDF_NO_TEXT', traceId: 'tr_77c1b0de' },
	{ id: 'job_3d7e02', docName: 'Java 八股_2024.pdf', status: 'SUCCEEDED', progress: 100, step: '已发布', elapsed: '2m14s', errorCode: null, traceId: 'tr_2a94d17f' },
	{ id: 'job_c40a55', docName: 'Redis 面经合集.pdf', status: 'SUCCEEDED', progress: 100, step: '已发布', elapsed: '1m38s', errorCode: null, traceId: 'tr_6b03e8a2' },
	{ id: 'job_91fa3c', docName: '系统设计_交易履约.pdf', status: 'INTERRUPTED', progress: 41, step: '服务重启中断', elapsed: '—', errorCode: 'INTERRUPTED', traceId: 'tr_5e77c104' },
]

/** 入库任务近 7 日成败（样例，任务页堆叠柱状图用） */
export const sampleJobStats = {
	days: ['12-14', '12-15', '12-16', '12-17', '12-18', '12-19', '12-20'],
	success: [3, 5, 2, 6, 4, 7, 5],
	failed: [1, 0, 1, 0, 1, 0, 1],
}

/** Trace 列表（样例） */
export interface AdminTrace {
	id: string
	time: string
	entry: string
	durationMs: number
	status: string
	tokens: number
}

export const sampleTraces: AdminTrace[] = [
	{ id: 'tr_8f2a41c9', time: '12-20 09:34:02', entry: '出题', durationMs: 2140, status: 'OK', tokens: 842 },
	{ id: 'tr_77c1b0de', time: '12-20 10:12:47', entry: '入库', durationMs: 12040, status: 'ERR', tokens: 0 },
	{ id: 'tr_6b03e8a2', time: '12-19 11:06:19', entry: '评分', durationMs: 1180, status: 'OK', tokens: 512 },
	{ id: 'tr_2a94d17f', time: '12-19 14:22:35', entry: '出题', durationMs: 1620, status: 'OK', tokens: 764 },
	{ id: 'tr_5e77c104', time: '12-19 09:58:03', entry: '追问裁决', durationMs: 830, status: 'WARN', tokens: 288 },
	{ id: 'tr_0d21aa73', time: '12-18 20:41:12', entry: '出题', durationMs: 1960, status: 'OK', tokens: 801 },
]

/** Trace 的 span 时间线（样例，仅部分 trace 保留明细） */
export interface AdminSpan {
	name: string
	startMs: number
	durationMs: number
	status: string
	meta: string
	/** 检索类 span（绿）/ 失败 span（红） */
	kind?: 'sub' | 'bad'
}

export const sampleSpans: Record<string, { totalMs: number; spans: AdminSpan[] }> = {
	tr_8f2a41c9: {
		totalMs: 2140,
		spans: [
			{ name: 'guard.precheck', startMs: 0, durationMs: 46, status: 'OK', meta: '命中 0 条规则' },
			{ name: 'qdrant.search', startMs: 46, durationMs: 120, status: 'OK', meta: 'top_k=6 · 命中 6 · 最高 0.83', kind: 'sub' },
			{ name: 'prompt.build', startMs: 166, durationMs: 90, status: 'OK', meta: '模板 interview.question.v3' },
			{ name: 'llm.generate', startMs: 256, durationMs: 1620, status: 'OK', meta: 'deepseek-flash · 842 tok · hash a91c3e' },
			{ name: 'schema.parse', startMs: 1876, durationMs: 210, status: 'OK', meta: 'Pydantic 一次通过' },
			{ name: 'persist.write', startMs: 2086, durationMs: 54, status: 'OK', meta: '写入 Mongo 1 条' },
		],
	},
	tr_77c1b0de: {
		totalMs: 12040,
		spans: [
			{ name: 'kb.parse', startMs: 0, durationMs: 820, status: 'OK', meta: 'PDF 24 页' },
			{ name: 'kb.split', startMs: 820, durationMs: 210, status: 'OK', meta: '按标题切分 · 0 块' },
			{ name: 'kb.extract_text', startMs: 1030, durationMs: 11010, status: 'ERR', meta: 'PDF_NO_TEXT · 扫描件无文本层', kind: 'bad' },
		],
	},
	tr_6b03e8a2: {
		totalMs: 1180,
		spans: [
			{ name: 'guard.precheck', startMs: 0, durationMs: 38, status: 'OK', meta: '1 条命中' },
			{ name: 'qdrant.search', startMs: 38, durationMs: 96, status: 'OK', meta: 'top_k=6 · 命中 5', kind: 'sub' },
			{ name: 'llm.generate', startMs: 134, durationMs: 940, status: 'OK', meta: 'deepseek-flash · 512 tok · hash 4f8b21' },
			{ name: 'persist.write', startMs: 1074, durationMs: 106, status: 'OK', meta: '写评分 1 条' },
		],
	},
}

/** 配额页样例（真实数据源 = 6F token 计数器 + GET /admin/quota/today） */
export const sampleQuota = {
	todayTokens: '1.42M',
	dailyQuota: '2.1M',
	dailyQuotaPercent: 68,
	sessions: 18,
	questions: 214,
	avgPerSession: '79K',
	avgDelta: '较昨日 +6%',
	retries: 3,
	retryWaste: '浪费约 12K token',
	days: ['12-14', '12-15', '12-16', '12-17', '12-18', '12-19', '12-20'],
	/** 近 7 日 token 用量（千） */
	tokensK: [880, 1020, 760, 1180, 1340, 1210, 1420],
	/** 日配额（千） */
	quotaK: 2100,
	stages: [
		{ label: '出题', valueK: 620 },
		{ label: '评分', valueK: 470 },
		{ label: '追问裁决', valueK: 210 },
		{ label: '简历解析', valueK: 120 },
	],
	models: [
		{ label: 'deepseek-flash', valueK: 1180 },
		{ label: 'bge-m3（embed）', valueK: 180 },
		{ label: 'qwen-fast', valueK: 60 },
	],
	userDailyPercent: 42,
	userDailyText: '126K / 300K',
	alert: { threshold: '未触发', channel: '待定', lastAt: '12-19 21:04' },
}

/** 系统页样例（真实数据源 = GET /admin/system/health + 审计表） */
export const sampleSystem = {
	probes: [
		{ name: 'Qdrant · 127.0.0.1:6333', value: '正常 12 ms', tone: 'ok' },
		{ name: 'Embedding · bge-m3', value: '正常 1.1 s', tone: 'ok' },
		{ name: 'LLM · deepseek-flash', value: '偏慢 3.4 s', tone: 'warn' },
		{ name: 'Python Agent · :8100', value: '正常', tone: 'ok' },
	],
	collection: [
		{ name: '当前 collection', value: 'banma_kb' },
		{ name: 'alias', value: 'banma_kb_current' },
		{ name: 'points', value: '4,286' },
		{ name: '维度 / 距离', value: '1024 · cosine' },
		{ name: '分片 / 副本', value: '1 / 1' },
	],
	switches: [
		{ name: 'banma.admin.enabled', value: 'true' },
		{ name: 'fast 档（硅基）', value: 'false' },
		{ name: '图谱 / 重排', value: '未启用' },
	],
	audits: [
		{ action: '12-19 21:12 删除文档', actor: 'banma_admin' },
		{ action: '12-18 20:44 全量重建', actor: 'banma_admin' },
		{ action: '12-17 09:20 提权 EDITOR', actor: 'banma_admin' },
	],
}
