<script setup lang="ts">
/**
 * 控制台 · 入库任务页（/admin/jobs）
 *
 * ⚠️ C0 界面先行：样例数据，C1 接入 GET /admin/kb/jobs 后替换。
 * 状态只认五态：QUEUED / RUNNING / SUCCEEDED / FAILED / INTERRUPTED（不展示内部步骤以外的状态）。
 */
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import PageHeader from '@/components/ui/PageHeader.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import AdminStatusPill from './AdminStatusPill.vue'
import { adminCan, adminRole, sampleJobStats, sampleJobs, type AdminJob } from './adminSample'

const router = useRouter()

/** 任务列表（样例数据） */
const jobs = ref<AdminJob[]>(sampleJobs.map((j) => ({ ...j })))

const canRetry = computed(() => adminCan.retry(adminRole.value))

/** 堆叠柱状图：近 7 日入库成功 / 失败（纯 CSS 柱，C2 换 ECharts） */
const CHART_HEIGHT = 120
const chartDays = computed(() => {
	const max = Math.max(
		...sampleJobStats.days.map((_, i) => (sampleJobStats.success[i] ?? 0) + (sampleJobStats.failed[i] ?? 0)),
		1,
	)
	return sampleJobStats.days.map((day, i) => {
		const success = sampleJobStats.success[i] ?? 0
		const failed = sampleJobStats.failed[i] ?? 0
		return {
			day,
			success,
			failed,
			successPx: Math.round((success / max) * CHART_HEIGHT),
			failedPx: Math.round((failed / max) * CHART_HEIGHT),
		}
	})
})

/** 7 日汇总：供图例与摘要文案使用 */
const chartSummary = computed(() => {
	const success = sampleJobStats.success.reduce((a, b) => a + b, 0)
	const failed = sampleJobStats.failed.reduce((a, b) => a + b, 0)
	return { success, failed, total: success + failed }
})

function onRefresh() {
	ElMessage.success('已刷新（样例数据）；C1 接入 GET /admin/kb/jobs')
}

/** 跳到 Trace 页并按 traceId 预筛（Trace 页读取 query.id） */
function openTrace(traceId: string | null) {
	if (!traceId || traceId === '—') return
	void router.push({ path: '/admin/traces', query: { id: traceId } })
}

/** 重试失败任务：仅 FAILED 且 EDITOR+ 可见（C1 接入 POST /admin/kb/jobs/{jobId}/retry） */
function onRetry(job: AdminJob) {
	if (job.status !== 'FAILED') return
	ElMessage.info(`重试接口将在 C1 接入；当前任务 ${job.id} 为样例数据`)
}
</script>

<template>
	<div>
		<PageHeader
			kicker="ADMIN / 任务"
			title="入库任务"
			desc="异步 job 在 Java 侧；终态停止轮询（前端约 1.5s 一次）。失败必须给可操作原因。"
		>
			<template #actions>
				<button class="btn-ghost text-[13px]" @click="onRefresh">刷新</button>
			</template>
		</PageHeader>

		<!-- 近 7 日入库：堆叠柱状（成功 / 失败） -->
		<section class="panel mb-5 px-6 py-5">
			<div class="font-display text-[15px] text-ink">近 7 日入库任务</div>
			<div class="mt-5 flex h-[132px] items-end gap-4">
				<div
					v-for="d in chartDays"
					:key="d.day"
					class="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
				>
					<div class="flex w-full flex-col items-center justify-end gap-0.5">
						<div
							class="w-5 rounded-t-[1px] bg-success/70"
							:style="{ height: `${d.successPx}px` }"
							:title="`${d.day} 成功 ${d.success}`"
						/>
						<div
							class="w-5 bg-danger/70"
							:style="{ height: `${d.failedPx}px` }"
							:title="`${d.day} 失败 ${d.failed}`"
						/>
					</div>
					<span class="font-mono text-[11px] text-muted">{{ d.day }}</span>
				</div>
			</div>
			<div class="mt-4 flex flex-wrap items-center gap-4 text-[12px] text-ink-2">
				<span class="inline-flex items-center gap-1.5">
					<i class="inline-block h-2.5 w-2.5 rounded-[1px] bg-success/70" />
					成功 <b class="font-mono">{{ chartSummary.success }}</b>
				</span>
				<span class="inline-flex items-center gap-1.5">
					<i class="inline-block h-2.5 w-2.5 rounded-[1px] bg-danger/70" />
					失败 <b class="font-mono">{{ chartSummary.failed }}</b>
				</span>
				<span class="font-mono text-[11px] text-muted">
					7 天共 {{ chartSummary.total }} 次入库，失败 {{ chartSummary.failed }} 次；失败集中在扫描件 PDF（无文本层）。
				</span>
			</div>
		</section>

		<EmptyState v-if="jobs.length === 0" title="还没有任务" desc="上传文档后自动生成入库任务。" />

		<div v-else class="panel overflow-x-auto">
			<table class="w-full border-collapse text-left text-[14px]">
				<thead>
					<tr class="border-b border-rule">
						<th class="px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">任务号</th>
						<th class="px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">文档</th>
						<th class="px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">状态</th>
						<th class="w-[240px] px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">进度</th>
						<th class="px-4 py-3 text-right font-mono text-[11px] font-normal tracking-[0.06em] text-muted">耗时</th>
						<th class="px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">失败码</th>
						<th class="px-4 py-3 text-right font-mono text-[11px] font-normal tracking-[0.06em] text-muted">操作</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-rule">
					<tr v-for="j in jobs" :key="j.id" class="align-middle hover:bg-accent-soft">
						<td class="px-4 py-3 font-mono text-[12px] text-ink-2">{{ j.id }}</td>
						<td class="max-w-[220px] truncate px-4 py-3 text-ink" :title="j.docName">{{ j.docName }}</td>
						<td class="px-4 py-3"><AdminStatusPill :status="j.status" /></td>
						<td class="px-4 py-3">
							<div class="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
								<div
									class="h-full rounded-full"
									:class="j.status === 'FAILED' ? 'bg-danger' : j.status === 'SUCCEEDED' ? 'bg-success' : 'bg-ink'"
									:style="{ width: `${j.progress}%` }"
								/>
							</div>
							<div class="mt-1 truncate font-mono text-[11px] text-muted" :title="j.step">{{ j.step }}</div>
						</td>
						<td class="px-4 py-3 text-right font-mono text-[12px] text-muted">{{ j.elapsed }}</td>
						<td class="px-4 py-3 font-mono text-[12px] text-muted">{{ j.errorCode ?? '—' }}</td>
						<td class="px-4 py-3 text-right text-[13px] whitespace-nowrap">
							<button
								v-if="j.traceId"
								class="cursor-pointer bg-transparent p-0 text-ink hover:underline"
								@click="openTrace(j.traceId)"
							>
								trace
							</button>
							<button
								v-if="j.status === 'FAILED' && canRetry"
								class="ml-3 cursor-pointer bg-transparent p-0 text-ink hover:underline"
								@click="onRetry(j)"
							>
								重试
							</button>
						</td>
					</tr>
				</tbody>
			</table>
		</div>
	</div>
</template>
