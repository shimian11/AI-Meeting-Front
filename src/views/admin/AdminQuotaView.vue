<script setup lang="ts">
/**
 * 控制台 · 用电与配额页（/admin/quota）
 *
 * ⚠️ C0 界面先行：样例数据；真实数据源 = 6F token 计数器 + GET /admin/quota/today（C2 接入）。
 * 仅 OWNER 可见；非 OWNER 显示「无权限」页（不是 404）。
 */
import { computed } from 'vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { adminCan, adminRole, sampleQuota } from './adminSample'

const isOwner = computed(() => adminCan.owner(adminRole.value))

/* ---------- 近 7 日 token 用量折线（手绘 SVG，C2 换 ECharts 按需引入） ---------- */

const CHART_W = 600
const CHART_H = 190
const PAD = { left: 46, right: 14, top: 14, bottom: 26 }

const lineChart = computed(() => {
	const data = sampleQuota.tokensK
	const quota = sampleQuota.quotaK
	const max = Math.max(...data, quota) * 1.08 || 1
	const plotW = CHART_W - PAD.left - PAD.right
	const plotH = CHART_H - PAD.top - PAD.bottom
	const x = (i: number) => PAD.left + (data.length <= 1 ? plotW / 2 : (plotW * i) / (data.length - 1))
	const y = (v: number) => PAD.top + plotH * (1 - v / max)

	const points = data.map((v, i) => ({
		x: x(i),
		y: y(v),
		value: v,
		label: sampleQuota.days[i] ?? `D${i}`,
	}))
	const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
	const bottom = (PAD.top + plotH).toFixed(1)
	const areaPath = `M ${x(0).toFixed(1)} ${bottom} L ${points
		.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
		.join(' L ')} L ${x(data.length - 1).toFixed(1)} ${bottom} Z`
	const grid = [0, 0.25, 0.5, 0.75, 1].map((r) => ({
		y: PAD.top + plotH * (1 - r),
		value: Math.round(max * r),
	}))
	return { points, polyline, areaPath, quotaY: y(quota), grid, bottomY: PAD.top + plotH }
})

/* ---------- 按环节分布：环形（conic-gradient）+ 图例 ---------- */

const DONUT_COLORS = ['var(--color-accent)', 'var(--color-success)', 'var(--color-danger)', 'var(--color-muted)']

function stageColor(i: number) {
	return DONUT_COLORS[i % DONUT_COLORS.length] ?? 'var(--color-accent)'
}

const stageTotal = computed(() => sampleQuota.stages.reduce((a, s) => a + s.valueK, 0) || 1)

const donutStyle = computed(() => {
	let acc = 0
	const stops: string[] = []
	sampleQuota.stages.forEach((s, i) => {
		const start = (acc / stageTotal.value) * 360
		acc += s.valueK
		const end = (acc / stageTotal.value) * 360
		stops.push(`${stageColor(i)} ${start.toFixed(2)}deg ${end.toFixed(2)}deg`)
	})
	return { background: `conic-gradient(${stops.join(', ')})` }
})

/* ---------- 按模型分布：横向条形 ---------- */

const modelMax = computed(() => Math.max(...sampleQuota.models.map((m) => m.valueK), 1))

function modelWidth(valueK: number) {
	return `${Math.max(2, (valueK / modelMax.value) * 100)}%`
}
</script>

<template>
	<div>
		<PageHeader
			kicker="ADMIN / 配额"
			title="用量与配额"
			desc="数据源 = 6F 的 token 计数器（前置缺口 K10：需补 micrometer 暴露）。"
		>
			<template v-if="isOwner" #actions>
				<span class="rounded-[2px] bg-surface-2 px-2 py-1 font-mono text-[11px] text-ink-2">
					今日 {{ sampleQuota.dailyQuotaPercent }}%
				</span>
			</template>
		</PageHeader>

		<EmptyState
			v-if="!isOwner"
			title="无权限"
			desc="配额页仅 OWNER 可见；前端只做体验拦截，真正的边界在后端角色注解（403）。可在顶栏把样例角色切到 OWNER 查看。"
		/>

		<template v-else>
			<!-- 四个指标卡 -->
			<div class="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<div class="panel px-5 py-4">
					<div class="mono-label">今日 TOKEN</div>
					<div class="mt-2 font-display text-[24px] leading-none text-ink">{{ sampleQuota.todayTokens }}</div>
					<div class="mt-2 font-mono text-[11px] text-muted">日配额 {{ sampleQuota.dailyQuota }}</div>
				</div>
				<div class="panel px-5 py-4">
					<div class="mono-label">面试场次</div>
					<div class="mt-2 font-display text-[24px] leading-none text-ink">{{ sampleQuota.sessions }}</div>
					<div class="mt-2 font-mono text-[11px] text-muted">按题计费 {{ sampleQuota.questions }} 题</div>
				</div>
				<div class="panel px-5 py-4">
					<div class="mono-label">单场均值</div>
					<div class="mt-2 font-display text-[24px] leading-none text-ink">{{ sampleQuota.avgPerSession }}</div>
					<div class="mt-2 font-mono text-[11px] text-muted">{{ sampleQuota.avgDelta }}</div>
				</div>
				<div class="panel px-5 py-4">
					<div class="mono-label">失败重试</div>
					<div class="mt-2 font-display text-[24px] leading-none text-ink">{{ sampleQuota.retries }}</div>
					<div class="mt-2 font-mono text-[11px] text-muted">{{ sampleQuota.retryWaste }}</div>
				</div>
			</div>

			<!-- 折线 + 环形 -->
			<div class="mb-4 grid gap-4 lg:grid-cols-2">
				<section class="panel px-6 py-5">
					<div class="font-display text-[15px] text-ink">近 7 日 token 用量（千）</div>
					<div class="mt-4 overflow-x-auto">
						<svg
							:viewBox="`0 0 ${CHART_W} ${CHART_H}`"
							class="h-[190px] w-full min-w-[420px]"
							role="img"
							aria-label="近七日 token 用量折线图"
						>
							<!-- 网格与纵轴刻度 -->
							<g v-for="g in lineChart.grid" :key="g.y">
								<line
									:x1="PAD.left"
									:x2="CHART_W - PAD.right"
									:y1="g.y"
									:y2="g.y"
									stroke="var(--color-rule)"
									stroke-width="1"
								/>
								<text
									:x="PAD.left - 8"
									:y="g.y + 4"
									text-anchor="end"
									font-size="10"
									fill="var(--color-muted)"
									font-family="var(--font-mono)"
								>
									{{ g.value }}
								</text>
							</g>
							<!-- 面积与折线 -->
							<path :d="lineChart.areaPath" fill="var(--color-accent-soft)" />
							<polyline
								:points="lineChart.polyline"
								fill="none"
								stroke="var(--color-accent)"
								stroke-width="1.8"
								stroke-linejoin="round"
							/>
							<!-- 日配额虚线 -->
							<line
								:x1="PAD.left"
								:x2="CHART_W - PAD.right"
								:y1="lineChart.quotaY"
								:y2="lineChart.quotaY"
								stroke="var(--color-danger)"
								stroke-width="1"
								stroke-dasharray="4 4"
							/>
							<text
								:x="CHART_W - PAD.right"
								:y="lineChart.quotaY - 5"
								text-anchor="end"
								font-size="10"
								fill="var(--color-danger)"
								font-family="var(--font-mono)"
							>
								日配额 {{ sampleQuota.quotaK }}
							</text>
							<!-- 数据点与横轴标签 -->
							<g v-for="p in lineChart.points" :key="p.label">
								<circle :cx="p.x" :cy="p.y" r="3.2" fill="var(--color-accent)" stroke="#fdfaf7" stroke-width="1.5">
									<title>{{ p.label }} · {{ p.value }}K</title>
								</circle>
								<text
									:x="p.x"
									:y="lineChart.bottomY + 18"
									text-anchor="middle"
									font-size="10"
									fill="var(--color-muted)"
									font-family="var(--font-mono)"
								>
									{{ p.label }}
								</text>
							</g>
						</svg>
					</div>
					<p class="mt-2 font-mono text-[11px] text-muted">
						虚线 = 日配额 {{ sampleQuota.quotaK }}K；今日 {{ sampleQuota.tokensK[sampleQuota.tokensK.length - 1] ?? 0 }}K，已用
						{{ sampleQuota.dailyQuotaPercent }}%。
					</p>
				</section>

				<section class="panel px-6 py-5">
					<div class="font-display text-[15px] text-ink">按环节分布</div>
					<div class="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-center">
						<div
							class="relative h-[150px] w-[150px] shrink-0 rounded-full"
							:style="donutStyle"
							role="img"
							aria-label="按环节 token 分布环形图"
						>
							<div
								class="absolute inset-[24%] flex flex-col items-center justify-center rounded-full bg-paper-hi"
							>
								<span class="font-display text-[18px] leading-none text-ink">{{ sampleQuota.todayTokens }}</span>
								<span class="mt-1 font-mono text-[10px] text-muted">今日合计</span>
							</div>
						</div>
						<ul class="m-0 w-full list-none space-y-2 p-0">
							<li
								v-for="(s, i) in sampleQuota.stages"
								:key="s.label"
								class="flex items-center gap-2 text-[13px] text-ink-2"
							>
								<i class="inline-block h-2.5 w-2.5 rounded-[1px]" :style="{ background: stageColor(i) }" />
								<span class="min-w-0 flex-1">{{ s.label }}</span>
								<span class="font-mono text-[12px]">{{ s.valueK }}K</span>
								<span class="w-[42px] text-right font-mono text-[11px] text-muted">
									{{ ((s.valueK / stageTotal) * 100).toFixed(0) }}%
								</span>
							</li>
						</ul>
					</div>
				</section>
			</div>

			<!-- 横向条形 + 配额余量 + 告警 -->
			<div class="grid gap-4 lg:grid-cols-2">
				<section class="panel px-6 py-5">
					<div class="font-display text-[15px] text-ink">按模型分布</div>
					<div class="mt-5 space-y-4">
						<div v-for="m in sampleQuota.models" :key="m.label">
							<div class="flex items-center justify-between text-[13px] text-ink-2">
								<span class="font-mono text-[12px]">{{ m.label }}</span>
								<span class="font-mono text-[12px]">{{ m.valueK }}K</span>
							</div>
							<div class="mt-1.5 h-3.5 w-full overflow-hidden rounded-[1px] bg-paper">
								<div class="h-full rounded-[1px] bg-accent" :style="{ width: modelWidth(m.valueK) }" />
							</div>
						</div>
					</div>
					<p class="mt-4 font-mono text-[11px] text-muted">
						embedding 只在入库与检索时计费，占比小但省不掉。
					</p>
				</section>

				<div>
					<section class="panel mb-4 px-6 py-5">
						<div class="font-display text-[15px] text-ink">双配额余量</div>
						<div class="mt-4">
							<div class="flex items-center justify-between text-[13px] text-ink-2">
								<span>日配额</span>
								<span class="font-mono text-[12px]">{{ sampleQuota.todayTokens }} / {{ sampleQuota.dailyQuota }}</span>
							</div>
							<div class="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-2">
								<div
									class="h-full rounded-full"
									:class="sampleQuota.dailyQuotaPercent > 80 ? 'bg-danger' : 'bg-ink'"
									:style="{ width: `${sampleQuota.dailyQuotaPercent}%` }"
								/>
							</div>
						</div>
						<div class="mt-4">
							<div class="flex items-center justify-between text-[13px] text-ink-2">
								<span>单用户日配额</span>
								<span class="font-mono text-[12px]">{{ sampleQuota.userDailyText }}</span>
							</div>
							<div class="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-2">
								<div
									class="h-full rounded-full"
									:class="sampleQuota.userDailyPercent > 80 ? 'bg-danger' : 'bg-ink'"
									:style="{ width: `${sampleQuota.userDailyPercent}%` }"
								/>
							</div>
						</div>
						<p class="mt-3 font-mono text-[11px] text-muted">超限后：滑块锁定 + 提示明日再来（6F / E1）</p>
					</section>

					<section class="panel px-6 py-5">
						<div class="font-display text-[15px] text-ink">告警</div>
						<dl class="m-0 mt-3 space-y-2 text-[13px]">
							<div class="flex justify-between gap-3">
								<dt class="text-muted">80% 告警</dt>
								<dd class="m-0 text-ink-2">{{ sampleQuota.alert.threshold }}</dd>
							</div>
							<div class="flex justify-between gap-3">
								<dt class="text-muted">渠道</dt>
								<dd class="m-0 text-ink-2">{{ sampleQuota.alert.channel }}</dd>
							</div>
							<div class="flex justify-between gap-3">
								<dt class="text-muted">最近告警</dt>
								<dd class="m-0 font-mono text-[12px] text-ink-2">{{ sampleQuota.alert.lastAt }}</dd>
							</div>
						</dl>
					</section>
				</div>
			</div>
		</template>
	</div>
</template>
