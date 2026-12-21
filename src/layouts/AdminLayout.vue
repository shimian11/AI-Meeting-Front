<script setup lang="ts">
/**
 * 运营控制台骨架（ADR-015）：左侧 200px 导航 + 顶部状态条 + 主区内容。
 *
 * 三条约束：
 *   1. 独立壳，不进产品侧栏导航（直链 /admin 进入）；生产由 banma.admin.enabled=false 整棵 404
 *   2. 顶部状态条常驻三件：环境徽标、collection + 点数、三方探活灯
 *   3. 样例角色可在顶栏切换（C0 预览三值差异用，C2 接 admin_permission.role 后改为只读）
 */
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { tokenStore } from '@/api/client'
import {
	adminCan,
	adminRole,
	sampleDocs,
	sampleSystem,
	setAdminRole,
	type AdminRole,
} from '@/views/admin/adminSample'

const route = useRoute()
const router = useRouter()

/** 顶部状态条：从样例数据取 collection / 点数 / 文档数（C2 换真实接口） */
const overview = computed(() => {
	const get = (name: string) => sampleSystem.collection.find((c) => c.name === name)?.value ?? '—'
	return {
		collection: get('当前 collection'),
		points: get('points'),
		docs: sampleDocs.length,
	}
})

/** 探活灯：Qdrant / Embedding / LLM（取前三条样例） */
const lights = sampleSystem.probes.slice(0, 3)

/** 导航项：配额与系统页仅 OWNER 可见（页内再做无权限拦截） */
const navItems = [
	{ to: '/admin/knowledge', label: '题库', hint: '文档 / 上传' },
	{ to: '/admin/jobs', label: '任务', hint: '入库 job' },
	{ to: '/admin/traces', label: 'Trace', hint: '链路' },
	{ to: '/admin/quota', label: '配额', hint: '用量', ownerOnly: true },
	{ to: '/admin/system', label: '系统', hint: '健康 / 危险区', ownerOnly: true },
]

/** 当前激活项：取「最长前缀匹配」，避免 /admin 下多个菜单一起高亮 */
const activePath = computed(() => {
	const hit = navItems
		.filter((i) => route.path === i.to || route.path.startsWith(`${i.to}/`))
		.sort((a, b) => b.to.length - a.to.length)[0]
	return hit?.to ?? ''
})

/** 样例角色下拉绑定（C2 接真实角色后改为只读展示） */
const roleModel = computed({
	get: () => adminRole.value,
	set: (v: AdminRole) => setAdminRole(v),
})

const isOwner = computed(() => adminCan.owner(adminRole.value))

function logout() {
	tokenStore.clear()
	void router.push('/login')
}
</script>

<template>
	<div class="flex h-screen overflow-hidden bg-paper">
		<!-- 左侧 200px 导航 -->
		<aside class="flex h-full w-[200px] shrink-0 flex-col border-r border-rule bg-paper-hi">
			<div class="px-5 pt-6 pb-4">
				<div class="font-display text-[16px] leading-none text-ink">斑马 · 控制台</div>
				<div class="mono-label mt-2">BANMA ADMIN</div>
			</div>

			<div class="rule mx-5" />

			<nav class="mt-4 flex flex-col gap-1 px-3">
				<RouterLink
					v-for="item in navItems"
					:key="item.to"
					:to="item.to"
					class="rounded-[2px] px-3 py-2 no-underline transition-colors hover:bg-accent-soft"
					:class="activePath === item.to ? 'bg-accent-soft' : ''"
				>
					<div class="flex items-center justify-between">
						<span class="text-[14px] leading-tight text-ink">{{ item.label }}</span>
						<span v-if="item.ownerOnly && !isOwner" class="mono-label">锁</span>
					</div>
					<div class="mt-1 text-[11px] leading-tight text-muted">{{ item.hint }}</div>
				</RouterLink>
			</nav>

			<div class="mt-auto px-5 pb-5">
				<div class="rule mb-4" />
				<p class="m-0 text-[11px] leading-[1.7] text-muted">
					不进产品导航，直链访问<br />
					生产由开关整棵 404
				</p>
			</div>
		</aside>

		<main class="min-w-0 flex-1 overflow-y-auto">
			<!-- 顶部状态条：环境徽标 / collection + 点数 / 三方探活灯 / 用户与角色 -->
			<div class="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-rule bg-paper-hi px-8 py-3">
				<span class="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.06em] text-ink">
					<i class="inline-block h-1.5 w-1.5 rounded-full bg-success" />DEV
				</span>
				<span class="font-mono text-[11px] text-muted">
					collection <b class="text-ink-2">{{ overview.collection }}</b>
				</span>
				<span class="font-mono text-[11px] text-muted">
					点数 <b class="text-ink-2">{{ overview.points }}</b>
				</span>
				<span class="font-mono text-[11px] text-muted">
					文档 <b class="text-ink-2">{{ overview.docs }}</b>
				</span>

				<div class="flex items-center gap-3">
					<span
						v-for="l in lights"
						:key="l.name"
						class="inline-flex items-center gap-1 font-mono text-[11px]"
						:class="l.tone === 'ok' ? 'text-ink-2' : 'text-ink-2'"
					>
						<i
							class="inline-block h-1.5 w-1.5 rounded-full"
							:class="l.tone === 'ok' ? 'bg-success' : 'bg-danger'"
						/>{{ l.name.split(' · ')[0] }}
					</span>
				</div>

				<div class="ml-auto flex items-center gap-3">
					<span class="font-mono text-[11px] text-muted">样例账号</span>
					<select
						v-model="roleModel"
						class="cursor-pointer rounded-[2px] border border-rule bg-transparent px-1.5 py-0.5 font-mono text-[11px] text-ink-2"
						aria-label="切换样例角色"
					>
						<option value="OWNER">OWNER</option>
						<option value="EDITOR">EDITOR</option>
						<option value="VIEWER">VIEWER</option>
					</select>
					<button class="mono-label cursor-pointer bg-transparent p-0 hover:text-ink" @click="logout">
						退出
					</button>
				</div>
			</div>

			<div class="mx-auto max-w-[1180px] px-8 py-8">
				<!-- 样例数据提示：C2 接真接口后移除 -->
				<div
					class="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-dashed border-rule-strong px-4 py-2"
				>
					<span class="font-mono text-[11px] tracking-[0.04em] text-muted">
						⚠️ 数据来源待接后端 · 当前为样例数据（C0 界面先行）
					</span>
					<span class="font-mono text-[11px] text-muted">当前样例角色：{{ adminRole }}</span>
				</div>

				<RouterView />
			</div>
		</main>
	</div>
</template>
