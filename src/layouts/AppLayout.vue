<script setup lang="ts">
/**
 * 全局骨架：左侧栏 + 内容区。
 *
 * 两条布局约束：
 *   1. 整页固定一屏（h-screen + overflow-hidden）：滚动只发生在内容区，
 *      左侧栏始终贴满高度——避免内容变长后导航栏底部露出空隙（视觉"悬空"）
 *   2. 侧栏可手动收起/展开，选择记在 localStorage；路由 meta.collapsed 可强制收起
 */
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { tokenStore } from '@/api/client'

const route = useRoute()
const router = useRouter()

/** 用户手动收起状态（持久化，刷新后保持） */
const manualCollapsed = ref(localStorage.getItem('banma:sidebar') === '1')

/** 最终收起：手动收起 或 路由要求收起 */
const collapsed = computed(() => route.meta.collapsed === true || manualCollapsed.value)

function toggleSidebar() {
	manualCollapsed.value = !manualCollapsed.value
	localStorage.setItem('banma:sidebar', manualCollapsed.value ? '1' : '0')
}

/** 导航项：只放「能走通」的入口，桩页面不进导航，避免用户点进死路 */
const navItems = [
	{ to: '/interview', label: '面试', hint: '上传简历 → 开考' },
	{ to: '/interview/report', label: '报告', hint: '历史成绩与复盘' },
	{ to: '/chat', label: '对话', hint: '随时提问' },
	{ to: '/profile', label: '档案', hint: '简历 / 目标 / 知识库' },
]

/**
 * 当前激活项：取「最长匹配」。
 * 不能直接 startsWith —— `/interview/report` 会同时命中 `/interview` 与 `/interview/report`，
 * 两个菜单一起高亮。规则：完全相等，或以 `${to}/` 开头（这样 /interview/xxx 也点亮「面试」）。
 */
const activePath = computed(() => {
	const hit = navItems
		.filter((i) => route.path === i.to || route.path.startsWith(`${i.to}/`))
		.sort((a, b) => b.to.length - a.to.length)[0]
	return hit?.to ?? ''
})

function logout() {
	tokenStore.clear()
	void router.push('/login')
}
</script>

<template>
	<div class="flex h-screen overflow-hidden bg-paper">
		<aside
			class="h-full shrink-0 overflow-hidden border-r border-rule bg-paper-hi transition-[width] duration-200"
			:style="{ width: collapsed ? '0px' : '248px' }"
		>
			<!-- 内层固定宽度：收起时整体裁切，而不是把文字挤扁 -->
			<div class="flex h-full w-[248px] flex-col">
				<div class="px-5 pt-6 pb-4">
					<div class="font-display text-[18px] leading-none text-ink">斑马</div>
					<div class="mono-label mt-2">云面试 / BANMA</div>
				</div>

				<div class="rule mx-5" />

				<nav class="mt-4 flex flex-col gap-1 px-3">
					<RouterLink
						v-for="item in navItems"
						:key="item.to"
						:to="item.to"
						class="group rounded-[2px] px-3 py-2 no-underline transition-colors hover:bg-accent-soft"
						:class="activePath === item.to ? 'bg-accent-soft' : ''"
					>
						<div class="text-[15px] leading-tight text-ink">{{ item.label }}</div>
						<div class="mt-1 text-[11px] leading-tight text-muted">{{ item.hint }}</div>
					</RouterLink>
				</nav>

				<div class="mt-auto px-5 pb-6">
					<div class="rule mb-4" />
					<button class="mono-label cursor-pointer bg-transparent p-0 hover:text-ink" @click="logout">
						退出登录
					</button>
				</div>
			</div>
		</aside>

		<!-- 收起/展开：吸附在侧栏右缘、垂直居中 -->
		<button
			type="button"
			class="relative z-10 -ml-3 my-auto flex h-12 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-rule bg-paper-hi text-[13px] text-ink-2 transition-colors hover:text-ink"
			:aria-label="collapsed ? '展开导航' : '收起导航'"
			@click="toggleSidebar"
		>
			{{ collapsed ? '›' : '‹' }}
		</button>

		<main class="min-w-0 flex-1 overflow-y-auto">
			<div class="mx-auto max-w-[980px] px-10 py-12">
				<!-- 子路由出口：这是路由布局组件，内容由 RouterView 渲染（不是 slot） -->
				<RouterView />
			</div>
		</main>
	</div>
</template>
