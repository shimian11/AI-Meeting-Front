<script setup lang="ts">
/**
 * 面试间
 * 页面职责：
 *   1. 进页面先问后端「这场还能不能继续」（`restore.canResume`）
 *   2. 能继续 → 直接恢复现场（当前题 + 题库 + 简历评分），**不重新出题**（K32）
 *   3. 不能继续 → 调用出题官生成题目
 *   4. 顶栏提供「暂停并离开」「结束面试」（K33）
 *
 * 状态机：loading → ready / error
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { runQuestionOfficer, type OfficerResponse } from '@/api/agent'
import { getProfile } from '@/api/user'
import {
	finishSession,
	getCurrentQuestion,
	getSessionQuestions,
	restoreSession,
	saveInterviewRecord,
	submitAnswer,
	type InterviewSessionRestore,
} from '@/api/interview'
import type { AnswerResp, CurrentQuestionResp } from '@/api/types'
import PageHeader from '@/components/ui/PageHeader.vue'
import ScoreBadge from '@/components/ui/ScoreBadge.vue'


const route = useRoute()
const router = useRouter()

/* ---------- 路由参数 ---------- */
const sessionId = String(route.params.sessionId ?? '')
const resumeUrl = (route.query.resumeUrl as string | undefined) ?? null
/** 简历资产 id（优选）：后端据此反查对象键，避免依赖预签名 URL 的形态 */
const resumeAssetId = (route.query.resumeAssetId as string | undefined) ?? null

/** 最近一次会话：入口页据此展示「继续上次面试」（K33） */
const LAST_SESSION_KEY = 'banma:lastInterviewSessionId'

/* ---------- 状态 ---------- */
const phase = ref<'loading'| 'ready' | 'error'>('loading')
const result = ref<OfficerResponse | null>(null)
/** 恢复快照：非空表示本页是「接着上次」打开的，没有重新出题 */
const snapshot = ref<InterviewSessionRestore | null>(null)
/** 会话题库（题号 → 题干）：恢复路径下作为当前题的兜底 */
const questionMap = ref<Record<string, string> | null>(null)
const errorMsg = ref('')
/** 出题等待进度（0~100）：按等待时长渐进到 90%，成功后置 100% */
const progress = ref(0)
/** 进度条定时器 */
let progressTimer: ReturnType<typeof setInterval> | null = null
/** 当前出题阶段（1=解析简历并检索题库，2=生成面试题），用于步骤高亮 */
const loadingStep = computed(() => (progress.value >= 55 ? 2 : 1))

/** 启动渐进进度：出题耗时不可知，逼近 90% 即可，避免提前到 100% 造成「假完成」 */
function startProgress() {
	stopProgress()
	progress.value = 0
	progressTimer = setInterval(() => {
		progress.value = Math.min(90, progress.value + (90 - progress.value) * 0.08)
	}, 250)
}

/** 停止渐进进度 */
function stopProgress() {
	if (progressTimer) {
		clearInterval(progressTimer)
		progressTimer = null
	}
}

/* ---------- 展示用派生值：出题与恢复两条路径共用同一套模板 ---------- */
const resumeScore = computed(() => snapshot.value?.resumeScore ?? result.value?.resume_score ?? null)

const resumeSuggest = computed<string[]>(() => {
	if (result.value?.resume_suggest?.length) return result.value.resume_suggest
	const map = snapshot.value?.suggestions
	return map ? Object.values(map) : []
})

const resumeType = computed(() => result.value?.resume_type ?? snapshot.value?.interviewType ?? null)

/** 来源说明：恢复路径明确告知「没有重新出题」，避免用户以为题目被换过 */
const sourceText = computed(() => {
	if (snapshot.value) return '已从上次进度恢复 · 未重新出题'
	return result.value ? sourceLabel(result.value.questions_source) : ''
})

/* ---------- 方法 ---------- */

/**
 * 拉取出题结果
 *
 * 步骤：
 *   1. 生成 trace_id（后端要求必填，用于全链路追踪）
 *   2. 调出题官接口：user_input 先固定为出题意图，Java 接线后由真实话术替换
 *   3. 成功置 ready 并保存结果；失败置 error 并保留错误信息供重试
 */
async function loadQuestions() {
	phase.value = 'loading'
	errorMsg.value = ''
	startProgress()
	try {
		// 档案里的面试方向作为默认方向；取不到就传 null，交回 Python 四级归一，不阻塞出题
		const profile = await getProfile().catch(() => null)
		const res = await runQuestionOfficer({
			// Java 日志 → Python 日志 → steps_trace，前端伪造的 uuid 无法对账
			session_id: sessionId || crypto.randomUUID(),
			user_input: '根据我的简历帮我出几道面试题',
			resume_url: resumeUrl,
			resume_asset_id: resumeAssetId,
			direction_default: profile?.direction ?? null,
			history_digest: [],
		})
		result.value = res
		progress.value = 100
		stopProgress()
		phase.value = 'ready'
		void loadCurrent()
	} catch (e) {
		stopProgress()
		// axios 拦截器已弹过网络错误提示，这里只负责页面态与重试入口
		errorMsg.value = e instanceof Error ? e.message : '出题失败'
		phase.value = 'error'
	}
}

/** 重试：清空结果重新拉取 */
function onRetry() {
	void loadQuestions()
}

/** 返回介绍页，重新上传简历 */
function onBack() {
  void router.push('/interview')
}

/** 来源标签文案：把后端的三个枚举值翻成人话 */
function sourceLabel(src: OfficerResponse['questions_source']) {
	return { 'kb+resume': '题库 + 简历定制', resume_only: '仅简历定制', none: '通用题库为空，由模型生成' }[src]
}

const activeIndex = ref(0)
const current = ref<CurrentQuestionResp | null>(null)
const answer = ref('')
const scored = ref<AnswerResp | null>(null)
const submitting = ref(false)
const isFollowUp = ref(false)

/** 拉当前题：接口没返回值时退回出题官给的题目列表，避免白屏 */
async function loadCurrent() {
	try {
		current.value = await getCurrentQuestion(sessionId)
	} catch {
		current.value = null
	}
	answer.value = ''
	scored.value = null
}

/** 当前展示的题干：优先后端当前题，其次出题结果，最后恢复出来的题库 */
const activeQuestion = computed(() => {
	if (current.value?.questionContent) return current.value.questionContent
	const fromOfficer = result.value?.questions?.[activeIndex.value]
	if (fromOfficer) return fromOfficer
	const key = current.value?.questionNumber ?? ''
	return key ? questionMap.value?.[key] ?? '' : ''
})

/** 当前题号：优先后端游标（可能是 "3-1" 这种追编号），其次本地下标 +1 */
const activeQuestionNumber = computed(() =>
  String(current.value?.questionNumber ?? activeIndex.value + 1)
)

/**
 * 当前进度：取题号的主号（追问编号 "3-1" 仍算第 3 题）
 *
 * 不用 activeIndex：正常答题靠 current 推进，activeIndex 只在恢复快照时才赋值
 */
const currentProgress = computed(() => {
  const main = Number(String(current.value?.questionNumber ?? activeIndex.value + 1).split('-')[0])
  return Number.isFinite(main) && main > 0 ? main : 1
})

async function onSubmit() {
	if (!answer.value.trim() || submitting.value) return
	submitting.value = true
	try {
    // 必须赋值：下面要读 finished / nextQuestion，丢了返回值会直接崩
    scored.value = await submitAnswer(sessionId, {
      questionNumber: activeQuestionNumber.value,
      answerContent: answer.value,
    })

    // 已到最后一题：先落报告记录再跳转（不调此接口，报告列表永远为空），失败不阻断
    if (scored.value.finished) {
      try {
        await saveInterviewRecord(sessionId)
      } catch {
        /* 拦截器已提示，继续跳转 */
      }
      void router.push(`/interview/report/${sessionId}`)
      return
    }

    // 用响应里的下一题直接推进，省一次 next-question 请求
    if (scored.value.nextQuestionNumber && scored.value.nextQuestion) {
      current.value = {
        questionNumber: scored.value.nextQuestionNumber,
        questionContent: scored.value.nextQuestion,
        isSuccess: true,
      }
      isFollowUp.value = Boolean(scored.value.isFollowUp)
      answer.value = ''
    }
	} finally {
		submitting.value = false
	}
}


/**
 * 进页面主流程：先尝试恢复，恢复不了才出题。
 *
 * <p>顺序不能反：过去是无条件先出题（6~9 秒、还可能换题），
 * 刷新一次就等于重开一场，A6 回归也做不到「中断再续」（K32）。</p>
 */
onMounted(async () => {
	if (sessionId) localStorage.setItem(LAST_SESSION_KEY, sessionId)
	const snap = await restoreSession(sessionId).catch(() => null)
	if (snap?.canResume) {
		snapshot.value = snap
		await loadRestoredScene()
		phase.value = 'ready'
		return
	}
	await loadQuestions()
})

onUnmounted(stopProgress)

/** 恢复现场：题库与当前题并行取，任一失败都不阻断另一项 */
async function loadRestoredScene() {
	const [questions] = await Promise.all([
		getSessionQuestions(sessionId).catch(() => null),
		loadCurrent(),
	])
	questionMap.value = questions
	// 当前题接口偶发返回空时，用题库里的第一题兜底，避免恢复后白屏
	if (!current.value?.questionContent && questions) {
		const first = Object.entries(questions).sort((a, b) => Number(a[0]) - Number(b[0]))[0]
		if (first) {
			current.value = { questionNumber: first[0], questionContent: first[1], isSuccess: true }
		}
	}
}

/** 暂停并离开：不动会话，下次进来自动接上进度 */
function onPause() {
	ElMessage.success('已暂停，下次进入会自动接上进度')
	void router.push('/profile')
}

/** 结束本次面试：后端落记录 + 补结束态（已答部分也计入），随后打开报告 */
async function onFinish() {
	try {
		await ElMessageBox.confirm(
			'结束后会生成本次面试报告，已答部分都会计入，且不能再继续作答。',
			'结束本次面试',
			{ confirmButtonText: '结束并看报告', cancelButtonText: '继续作答', type: 'warning' },
		)
	} catch {
		return // 用户点取消
	}
	try {
		await finishSession(sessionId)
		ElMessage.success('已结束，正在打开报告')
		void router.push(`/interview/report/${sessionId}`)
	} catch {
		/* 拦截器已提示；停在当前页，可重试或继续作答 */
	}
}
</script>

<template>
	<div>
		<PageHeader kicker="INTERVIEW / 面试间" title="模拟面试" :desc="`会话 ${sessionId || '（本地调试）'}`">
			<template #actions>
				<div class="flex items-center gap-2">
					<button class="btn-ghost text-[13px]" @click="onPause">暂停并离开</button>
					<button class="btn-ghost text-[13px] text-danger" @click="onFinish">结束面试</button>
				</div>
			</template>
		</PageHeader>

		<!-- 加载态：三段式进度 + 进度条 + 骨架 -->
		<section v-if="phase === 'loading'" class="panel px-8 py-10">
			<h2 class="text-[17px]">AI 正在为你准备面试</h2>
			<ol class="mt-6 list-none space-y-4 p-0">
				<li v-for="(step, i) in ['简历已上传', '解析简历并检索题库', '生成面试题']" :key="step" class="flex items-center gap-3">
					<span class="font-mono text-[11px]" :class="i < loadingStep ? 'text-success' : i === loadingStep ? 'text-ink' : 'text-muted'">
						{{ i < loadingStep ? '✓' : String(i + 1).padStart(2, '0') }}
					</span>
					<span class="text-[14px]" :class="i > loadingStep ? 'text-muted' : 'text-ink-2'">{{ step }}</span>
				</li>
			</ol>
			<div class="rule my-6" />
			<div class="flex items-center justify-between">
				<span class="mono-label">全链路约 6~9 秒 · 意图 → 简历解析 → 题库检索 → 合成</span>
				<span class="font-mono text-[11px] text-ink-2">{{ Math.round(progress) }}%</span>
			</div>
			<div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
				<div
					class="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
					:style="{ width: `${progress}%` }"
				/>
			</div>
			<div class="mt-6 space-y-3">
				<div v-for="n in 4" :key="n" class="h-3 animate-pulse rounded-[2px] bg-surface-2" :style="{ width: `${92 - n * 12}%` }" />
			</div>
		</section>

		<!-- 错误态 -->
		<section v-else-if="phase === 'error'" class="panel border-danger px-8 py-10">
			<h2 class="text-[17px] text-danger">出题失败</h2>
			<p class="mt-2 text-[13px] leading-[1.8] text-ink-2">{{ errorMsg }}</p>
			<div class="mt-6 flex gap-3">
				<button class="btn-primary text-[14px]" @click="onRetry">重试</button>
				<button class="btn-ghost text-[14px]" @click="onBack">返回上传页</button>
			</div>
			<div class="rule my-6" />
			<p class="mono-label">常见原因 · Python 未启动(8100) · 内部令牌不匹配 · 简历 URL 过期</p>
		</section>

		<!-- 就绪态：出题与恢复两条路径共用 -->
		<template v-else-if="phase === 'ready'">
			<!-- 闲聊分支（只有出题路径会出现） -->
			<section v-if="result?.intent === 'SMALL_TALK'" class="panel px-8 py-10">
				<p class="text-[15px] leading-[1.9] text-ink-2">{{ result.small_talk || '（闲聊回复）' }}</p>
			</section>

			<template v-else>
				<!-- 简历评估条 -->
				<section v-if="resumeScore !== null" class="panel mb-8 flex items-center gap-6 px-6 py-5">
					<div>
						<div class="mono-label">简历评分</div>
						<div class="mt-1 flex items-end gap-2">
							<span class="font-mono text-[32px] leading-none tabular-nums">{{ resumeScore }}</span>
							<span class="mb-1 text-[11px] text-muted">/ 100</span>
						</div>
					</div>
					<div class="rule h-12 w-px shrink-0 self-center" style="width: 1px" />
					<ul class="m-0 min-w-0 flex-1 list-none space-y-1 p-0">
						<li v-for="(s, i) in resumeSuggest" :key="i" class="text-[12px] leading-[1.7] text-muted">· {{ s }}</li>
					</ul>
					<span v-if="resumeType" class="mono-label shrink-0">{{ resumeType }}</span>
				</section>

				<div class="grid gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
					<!--
						左：只显示"当前第几题"，不显示总题数、不暴露题干（K34 小改）
						原因：① 一次列出全部题干等于"开考先发考卷"，用户会照题准备；
						     ② 出题数量不固定、还可能是追问，任何"共 N 题"都会与实际不符。
					-->
					<aside>
						<div class="mono-label mb-3">当前进度</div>
						<div class="flex items-baseline gap-2">
							<span class="font-mono text-[30px] leading-none tabular-nums text-ink">{{ currentProgress }}</span>
							<span class="text-[13px] text-muted">题</span>
						</div>
						<p class="mono-label mt-3 text-muted">按顺序作答 · 提交后才看得到下一题</p>

						<div class="rule my-5" />
						<div class="mono-label">来源</div>
						<div class="mt-1 text-[12px] leading-[1.7] text-muted">{{ sourceText }}</div>
					</aside>

					<!-- 右：当前题 + 作答 + 评分 -->
					<section>
						<article class="panel px-7 py-6">
							<div class="flex items-center gap-2">
								<span class="mono-label">第 {{ activeQuestionNumber }} 题</span>
								<!-- 追问标记：后端 isFollowUp=true 时显示，追问也是一道独立题 -->
								<span v-if="isFollowUp" class="rounded-[2px] border border-rule-strong px-1.5 py-0.5 font-mono text-[10px] text-muted">追问</span>
							</div>
							<h2 class="mt-2 text-[19px] leading-[1.7]">{{ activeQuestion }}</h2>
						</article>

						<div class="mt-6">
							<label class="mono-label" for="answer">你的回答</label>
							<textarea
								id="answer"
								v-model="answer"
								rows="7"
								placeholder="先说结论，再说依据，最后补边界与例子。"
								class="mt-2 w-full resize-y rounded-[3px] border border-rule bg-paper-hi px-4 py-3 text-[15px] leading-[1.9] text-ink outline-none focus:border-rule-strong"
							/>
							<div class="mt-3 flex items-center gap-4">
								<button class="btn-primary text-[14px]" :disabled="!answer.trim() || submitting" @click="onSubmit">{{ submitting ? '评分中…' : '提交本题' }}</button>
								<span class="mono-label">{{ answer.length }} 字</span>
							</div>
						</div>

						<!-- 评分回显卡：数据来自 POST .../interview/answer-json -->
						<article v-if="scored" class="panel mt-6 px-7 py-6">
							<div class="flex items-center gap-4">
								<ScoreBadge :score="scored.score ?? 0" size="lg" />
								<div>
									<div class="mono-label">本题得分</div>
									<div class="text-[13px] text-muted">满分 100 · 累计 {{ scored.totalScore ?? 0 }}</div>
								</div>
							</div>
							<div class="rule my-5" />
							<p class="text-[14px] leading-[1.9] text-ink-2">{{ scored.feedback ?? '（无点评）' }}</p>
							<ul v-if="scored.missingPoints?.length" class="m-0 mt-3 list-none space-y-1 p-0">
								<li v-for="m in scored.missingPoints" :key="m" class="text-[12px] leading-[1.7] text-danger">· {{ m }}</li>
							</ul>
							<div class="rule my-5" />
							<p class="mono-label">评分结果来自 POST .../interview/answer-json</p>
						</article>

						<footer v-if="result?.steps_trace" class="mt-8">
							<div class="mono-label">耗时</div>
							<div class="mt-1 flex flex-wrap gap-x-4 gap-y-1">
								<span v-for="(ms, k) in result.steps_trace" :key="k" class="font-mono text-[11px] text-muted">{{ k }} {{ ms }}ms</span>
							</div>
						</footer>
					</section>
				</div>
			</template>
		</template>
	</div>
</template>
