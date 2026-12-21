<script setup lang="ts">
/**
 * 控制台 · 系统页（/admin/system）
 *
 * ⚠️ C0 界面先行：样例数据；真实数据源 = GET /admin/system/health + 审计表（C2 接入）。
 * 三方探活 + collection 信息 + 危险区（危险操作全部写审计）；仅 OWNER 可见。
 */
import { computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import PageHeader from '@/components/ui/PageHeader.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { adminCan, adminRole, sampleSystem } from './adminSample'

const isOwner = computed(() => adminCan.owner(adminRole.value))

/** 危险区：全量重建（二次确认 + 手输 collection 名） */
async function onRebuild() {
	try {
		await ElMessageBox.prompt(
			'将新建 collection 并重灌全部文档，完成后切换 alias；失败时自动回滚到旧 collection。请输入 collection 名 banma_kb 以确认。',
			'全量重建题库？',
			{
				confirmButtonText: '确认重建',
				cancelButtonText: '取消',
				inputPlaceholder: 'banma_kb',
				inputValidator: (v: string) => v === 'banma_kb' || '需输入 banma_kb 以确认',
				type: 'warning',
			},
		)
	} catch {
		return
	}
	ElMessage.success('已提交重建（样例）；C1 接入 POST /admin/kb/rebuild')
}

/** 探活值配色：ok 绿 / warn 砖红 / bad 红 */
function probeClass(tone: string) {
	if (tone === 'ok') return 'text-success'
	if (tone === 'warn') return 'text-ink-2'
	return 'text-danger'
}
</script>

<template>
	<div>
		<PageHeader
			kicker="ADMIN / 系统"
			title="系统"
			desc="三方探活 + collection 信息 + 危险区；危险操作全部写审计。"
		/>

		<EmptyState
			v-if="!isOwner"
			title="无权限"
			desc="系统页仅 OWNER 可见；前端只做体验拦截，真正的边界在后端角色注解（403）。可在顶栏把样例角色切到 OWNER 查看。"
		/>

		<div v-else class="grid gap-4 lg:grid-cols-2">
			<!-- 左：探活 / collection / 危险区 -->
			<div class="space-y-4">
				<section class="panel px-6 py-5">
					<div class="font-display text-[15px] text-ink">服务探活</div>
					<dl class="m-0 mt-3 space-y-2 text-[13px]">
						<div v-for="p in sampleSystem.probes" :key="p.name" class="flex justify-between gap-3">
							<dt class="text-muted">{{ p.name }}</dt>
							<dd class="m-0 font-mono text-[12px]" :class="probeClass(p.tone)">{{ p.value }}</dd>
						</div>
					</dl>
				</section>

				<section class="panel px-6 py-5">
					<div class="font-display text-[15px] text-ink">collection</div>
					<dl class="m-0 mt-3 space-y-2 text-[13px]">
						<div v-for="c in sampleSystem.collection" :key="c.name" class="flex justify-between gap-3">
							<dt class="text-muted">{{ c.name }}</dt>
							<dd class="m-0 font-mono text-[12px] text-ink-2">{{ c.value }}</dd>
						</div>
					</dl>
				</section>

				<section class="rounded-[3px] border border-danger/60 bg-paper-hi px-6 py-5">
					<div class="font-display text-[15px] text-danger">危险区</div>
					<p class="mt-2 text-[13px] leading-[1.8] text-ink-2">
						全量重建会新建 collection 并重灌全部文档，完成后切换 alias；失败时自动回滚到旧 collection。
					</p>
					<button class="mt-4 cursor-pointer rounded-[2px] border border-danger bg-transparent px-4 py-1.5 text-[13px] text-danger hover:bg-danger/10" @click="onRebuild">
						全量重建
					</button>
				</section>
			</div>

			<!-- 右：开关 / 审计 -->
			<div class="space-y-4">
				<section class="panel px-6 py-5">
					<div class="font-display text-[15px] text-ink">开关</div>
					<dl class="m-0 mt-3 space-y-2 text-[13px]">
						<div v-for="s in sampleSystem.switches" :key="s.name" class="flex justify-between gap-3">
							<dt class="font-mono text-[12px] text-muted">{{ s.name }}</dt>
							<dd class="m-0 font-mono text-[12px] text-ink-2">{{ s.value }}</dd>
						</div>
					</dl>
					<p class="mt-3 font-mono text-[11px] leading-[1.7] text-muted">
						开关走配置与重启，不在此页热改——避免误触把线上 provider 切走。
					</p>
				</section>

				<section class="panel px-6 py-5">
					<div class="font-display text-[15px] text-ink">审计</div>
					<dl class="m-0 mt-3 space-y-2 text-[13px]">
						<div v-for="a in sampleSystem.audits" :key="a.action" class="flex justify-between gap-3">
							<dt class="font-mono text-[12px] text-muted">{{ a.action }}</dt>
							<dd class="m-0 font-mono text-[12px] text-ink-2">{{ a.actor }}</dd>
						</div>
					</dl>
				</section>
			</div>
		</div>
	</div>
</template>
