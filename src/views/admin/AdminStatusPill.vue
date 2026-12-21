<script setup lang="ts">
/**
 * 控制台状态胶囊：根据状态码查 STATUS_META，统一文档 / 任务 / Trace 的语义色。
 */
import { computed } from 'vue'
import { STATUS_META } from './adminSample'

const props = defineProps<{ status: string }>()

const meta = computed(() => STATUS_META[props.status] ?? { label: props.status, tone: 'muted' })
</script>

<template>
	<span
		class="inline-flex items-center gap-1 rounded-[2px] px-1.5 py-0.5 font-mono text-[11px] tracking-[0.06em]"
		:class="{
			'bg-success/10 text-success': meta.tone === 'ok',
			'bg-ink/10 text-ink': meta.tone === 'run',
			'bg-danger/10 text-danger': meta.tone === 'bad',
			'bg-surface-2 text-ink-2': meta.tone === 'warn',
			'bg-surface-2 text-muted': meta.tone === 'muted',
		}"
	>
		<i v-if="meta.tone === 'run'" class="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-ink" />
		{{ meta.label }}
	</span>
</template>
