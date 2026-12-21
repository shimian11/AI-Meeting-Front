<script setup lang="ts">
/**
 * 控制台 · Trace 页（/admin/traces）
 *
 * ⚠️ C0 界面先行：样例数据，C1/C2 接入 GET /admin/traces 后替换。
 * 数据源 = Python span JSONL（ADR-010）；只出 prompt_hash，不返回 prompt 全文。
 */
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import PageHeader from '@/components/ui/PageHeader.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import AdminStatusPill from './AdminStatusPill.vue'
import { adminCan, adminRole, sampleSpans, sampleTraces, STATUS_META } from './adminSample'

const route = useRoute()

/** 列表筛选：状态 / trace_id 关键字 */
const statusFilter = ref('全部')
const keyword = ref(String(route.query.id ?? ''))

/** 展开中的 trace（一次只展开一条） */
const expandedId = ref<string | null>(
	route.query.id && sampleSpans[String(route.query.id)] ? String(route.query.id) : null,
)

const canExport = computed(() => adminCan.owner(adminRole.value))

const traces = sampleTraces

/** 状态筛选项（与 STATUS_META 的中文标签一致） */
const STATUS_FILTERS = ['全部', '正常', '警告', '错误'] as const

const filteredTraces = computed(() => {
	const kw = keyword.value.trim().toLowerCase()
	return traces.filter((t) => {
		if (statusFilter.value !== '全部' && STATUS_META[t.status]?.label !== statusFilter.value) return false
		if (kw && !t.id.toLowerCase().includes(kw)) return false
		return true
	})
})

function toggle(id: string) {
	expandedId.value = expandedId.value === id ? null : id
}

/** 当前展开 trace 的 span 明细（未保留明细的返回 undefined） */
const detail = computed(() => (expandedId.value ? sampleSpans[expandedId.value] : undefined))

/** span 在时间线上的位置（百分比，按总耗时等比） */
function leftPct(startMs: number, totalMs: number) {
	return `${((startMs / (totalMs || 1)) * 100).toFixed(2)}%`
}

function widthPct(durationMs: number, totalMs: number) {
	return `${Math.max(0.6, (durationMs / (totalMs || 1)) * 100).toFixed(2)}%`
}

/** 展开详情摘要：最慢 span / 模型 / prompt_hash / 失败 span 数 */
const detailSummary = computed(() => {
	const d = detail.value
	if (!d) return null
	const sorted = [...d.spans].sort((a, b) => b.durationMs - a.durationMs)
	const llmSpan = d.spans.find((s) => s.name === 'llm.generate')
	const hashMatch = llmSpan?.meta.match(/hash\s+(\w+)/)
	return {
		slowest: sorted[0]?.name ?? '—',
		model: llmSpan?.meta.split(' · ')[0] ?? '—',
		promptHash: hashMatch?.[1] ?? '—',
		failedCount: d.spans.filter((s) => s.status === 'ERR').length,
	}
})

function onExport() {
	ElMessage.info('导出接口将在 C2 接入（当前为样例数据）')
}
</script>

<template>
	<div>
		<PageHeader
			kicker="ADMIN / TRACE"
			title="Trace"
			desc="数据源 = Python span JSONL（ADR-010）；只出 prompt_hash，不返回 prompt 全文。"
		>
			<template #actions>
				<button v-if="canExport" class="btn-ghost text-[13px]" @click="onExport">导出</button>
			</template>
		</PageHeader>

		<!-- 筛选条：状态 / trace_id 搜索 -->
		<div class="mb-4 flex flex-wrap items-center gap-3">
			<select
				v-model="statusFilter"
				class="rounded-[2px] border border-rule-strong bg-paper-hi px-2.5 py-1.5 text-[13px] text-ink"
				aria-label="按状态筛选"
			>
				<option v-for="s in STATUS_FILTERS" :key="s" :value="s">{{ s === '全部' ? '全部状态' : s }}</option>
			</select>
			<input
				v-model="keyword"
				type="search"
				placeholder="按 trace_id 搜索"
				class="w-[240px] rounded-[2px] border border-rule-strong bg-paper-hi px-3 py-1.5 text-[13px] text-ink placeholder:text-muted"
			/>
			<span class="ml-auto font-mono text-[11px] text-muted">
				共 {{ traces.length }} 条 · 当前 {{ filteredTraces.length }} 条
			</span>
		</div>

		<EmptyState
			v-if="filteredTraces.length === 0"
			title="没有符合条件的 trace"
			desc="换个状态或清空搜索关键词。"
		/>

		<div v-else class="panel overflow-x-auto">
			<table class="w-full border-collapse text-left text-[14px]">
				<thead>
					<tr class="border-b border-rule">
						<th class="px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">trace_id</th>
						<th class="px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">时间</th>
						<th class="px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">入口</th>
						<th class="px-4 py-3 text-right font-mono text-[11px] font-normal tracking-[0.06em] text-muted">总耗时</th>
						<th class="px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">状态</th>
						<th class="px-4 py-3 text-right font-mono text-[11px] font-normal tracking-[0.06em] text-muted">tokens</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-rule">
					<template v-for="t in filteredTraces" :key="t.id">
						<tr class="cursor-pointer align-middle hover:bg-accent-soft" @click="toggle(t.id)">
							<td class="px-4 py-3 font-mono text-[12px] text-ink-2">
								<span class="mr-1 text-muted">{{ expandedId === t.id ? '▾' : '▸' }}</span>{{ t.id }}
							</td>
							<td class="px-4 py-3 font-mono text-[12px] text-muted">{{ t.time }}</td>
							<td class="px-4 py-3 text-ink-2">{{ t.entry }}</td>
							<td class="px-4 py-3 text-right font-mono text-[13px] text-ink-2">{{ t.durationMs }} ms</td>
							<td class="px-4 py-3"><AdminStatusPill :status="t.status" /></td>
							<td class="px-4 py-3 text-right font-mono text-[13px] text-muted">{{ t.tokens || '—' }}</td>
						</tr>

						<!-- 展开：span 时间线 + 摘要 -->
						<tr v-if="expandedId === t.id">
							<td colspan="6" class="bg-paper px-6 py-5">
								<EmptyState
									v-if="!detail"
									title="该 trace 只保留了汇总"
									desc="span 明细已过期（保留 14 天，ADR-010）。"
								/>
								<div v-else class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
									<div class="min-w-0">
										<div class="mb-3 font-display text-[14px] text-ink">span 时间线</div>
										<div class="space-y-3">
											<div v-for="s in detail.spans" :key="s.name">
												<div class="grid grid-cols-[160px_70px_minmax(0,1fr)_70px] items-center gap-3">
													<span class="truncate font-mono text-[12px] text-ink-2" :title="s.name">{{ s.name }}</span>
													<AdminStatusPill :status="s.status" />
													<div class="relative h-3 rounded-[1px] bg-surface-2">
														<div
															class="absolute top-0 h-full rounded-[1px]"
															:class="s.kind === 'bad' ? 'bg-danger' : s.kind === 'sub' ? 'bg-success' : 'bg-ink'"
															:style="{
																left: leftPct(s.startMs, detail.totalMs),
																width: widthPct(s.durationMs, detail.totalMs),
															}"
														/>
													</div>
													<span class="text-right font-mono text-[12px] text-muted">{{ s.durationMs }} ms</span>
												</div>
												<div class="mt-1 pl-[172px] font-mono text-[11px] text-muted">{{ s.meta }}</div>
											</div>
										</div>
										<p class="mt-3 font-mono text-[11px] text-muted">
											横轴按总耗时等比展开；绿色为检索类 span，红色为失败 span。
										</p>
									</div>

									<div v-if="detailSummary" class="border-l border-rule pl-6">
										<div class="mb-3 font-display text-[14px] text-ink">摘要</div>
										<dl class="m-0 space-y-2 text-[13px]">
											<div class="flex justify-between gap-3">
												<dt class="text-muted">慢 span</dt>
												<dd class="m-0 font-mono text-ink-2">{{ detailSummary.slowest }}</dd>
											</div>
											<div class="flex justify-between gap-3">
												<dt class="text-muted">模型</dt>
												<dd class="m-0 font-mono text-ink-2">{{ detailSummary.model }}</dd>
											</div>
											<div class="flex justify-between gap-3">
												<dt class="text-muted">prompt_hash</dt>
												<dd class="m-0 font-mono text-ink-2">{{ detailSummary.promptHash }}</dd>
											</div>
											<div class="flex justify-between gap-3">
												<dt class="text-muted">失败 span</dt>
												<dd class="m-0 font-mono text-ink-2">{{ detailSummary.failedCount }}</dd>
											</div>
										</dl>
										<p class="mt-4 font-mono text-[11px] leading-[1.7] text-muted">
											正文不外泄：只存 hash，需要复现时用同一输入重跑。
										</p>
									</div>
								</div>
							</td>
						</tr>
					</template>
				</tbody>
			</table>
		</div>
	</div>
</template>
