<script setup lang="ts">
/**
 * 控制台 · 题库页（/admin/knowledge）
 *
 * ⚠️ C0 界面先行：当前全部为样例数据，C1 接入 GET/DELETE/POST /admin/kb/* 后替换。
 * 角色显隐：上传需 EDITOR+，删除 / 全量重建需 OWNER。
 */
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import PageHeader from '@/components/ui/PageHeader.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import AdminStatusPill from './AdminStatusPill.vue'
import {
	adminCan,
	adminRole,
	DIRECTIONS,
	STATUS_META,
	sampleDocs,
	type AdminDoc,
} from './adminSample'

const router = useRouter()

/** 文档列表（样例数据） */
const docs = ref<AdminDoc[]>(sampleDocs.map((d) => ({ ...d })))

/** 筛选条件：方向 / 状态 / 文件名关键字 */
const directionFilter = ref('全部')
const statusFilter = ref('全部')
const keyword = ref('')

/** 按钮显隐：按角色能力矩阵，VIEWER 连按钮都不渲染（不是置灰） */
const canUpload = computed(() => adminCan.upload(adminRole.value))
const canDelete = computed(() => adminCan.deleteDoc(adminRole.value))
const isOwner = computed(() => adminCan.owner(adminRole.value))

/** 状态筛选项（与 STATUS_META 的中文标签一致） */
const STATUS_FILTERS = ['全部', '已发布', '处理中', '排队', '失败'] as const

const filteredDocs = computed(() => {
	const kw = keyword.value.trim().toLowerCase()
	return docs.value.filter((d) => {
		if (directionFilter.value !== '全部' && d.direction !== directionFilter.value) return false
		if (statusFilter.value !== '全部' && STATUS_META[d.status]?.label !== statusFilter.value) return false
		if (kw && !d.name.toLowerCase().includes(kw)) return false
		return true
	})
})

/** 上传：C0 只提示入口，真实上传在 C1（multipart → 202 + job_id） */
function onUpload() {
	ElMessage.info('上传接口将在 C1 接入（POST /admin/kb/documents → 202），当前为样例界面')
}

/** 行内「任务」：跳到任务页 */
function openJob() {
	void router.push('/admin/jobs')
}

/** 删除文档：二次确认后从样例列表移除（真实删除会连带 Qdrant points 并写审计，C1 接入） */
async function onDelete(doc: AdminDoc) {
	try {
		await ElMessageBox.confirm(
			`「${doc.name}」将连同其在 Qdrant 的 ${doc.chunks} 个 point 一并删除，不可恢复，并写审计日志。`,
			'删除文档？',
			{ confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' },
		)
	} catch {
		return
	}
	docs.value = docs.value.filter((d) => d.id !== doc.id)
	ElMessage.success(`已删除（样例）：${doc.name}`)
}

/** 全量重建：危险操作，输入 collection 名二次确认（真实接口 POST /admin/kb/rebuild，C1 接入） */
async function onRebuild() {
	try {
		await ElMessageBox.prompt(
			`将新建 collection 并重灌全部 ${docs.value.length} 份文档，完成后切换 alias。请输入 collection 名 banma_kb 以确认。`,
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
</script>

<template>
	<div>
		<PageHeader
			kicker="ADMIN / 题库"
			title="题库"
			desc="以「整份文档」为更新单位；同一文件按 hash 去重，重复上传返回既有 doc_id。"
		>
			<template #actions>
				<div class="flex items-center gap-2">
					<button v-if="canUpload" class="btn-primary text-[13px]" @click="onUpload">＋ 上传文档</button>
					<button v-if="isOwner" class="btn-ghost text-[13px]" @click="onRebuild">全量重建</button>
				</div>
			</template>
		</PageHeader>

		<!-- 筛选条：方向 / 状态 / 关键字 -->
		<div class="mb-4 flex flex-wrap items-center gap-3">
			<select
				v-model="directionFilter"
				class="rounded-[2px] border border-rule-strong bg-paper-hi px-2.5 py-1.5 text-[13px] text-ink"
				aria-label="按方向筛选"
			>
				<option value="全部">全部方向</option>
				<option v-for="d in DIRECTIONS" :key="d" :value="d">{{ d }}</option>
			</select>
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
				placeholder="按文件名搜索"
				class="w-[220px] rounded-[2px] border border-rule-strong bg-paper-hi px-3 py-1.5 text-[13px] text-ink placeholder:text-muted"
			/>
			<span class="ml-auto font-mono text-[11px] text-muted">
				共 {{ docs.length }} 份 · 当前 {{ filteredDocs.length }} 份
			</span>
		</div>

		<EmptyState
			v-if="filteredDocs.length === 0"
			title="该筛选下没有文档"
			desc="换个方向或状态看看；题库为空时点右上「上传文档」。"
		/>

		<div v-else class="panel overflow-x-auto">
			<table class="w-full border-collapse text-left text-[14px]">
				<thead>
					<tr class="border-b border-rule">
						<th class="px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">文件名</th>
						<th class="px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">方向</th>
						<th class="px-4 py-3 text-right font-mono text-[11px] font-normal tracking-[0.06em] text-muted">块数</th>
						<th class="px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">状态</th>
						<th class="px-4 py-3 text-right font-mono text-[11px] font-normal tracking-[0.06em] text-muted">大小</th>
						<th class="px-4 py-3 font-mono text-[11px] font-normal tracking-[0.06em] text-muted">更新时间</th>
						<th class="px-4 py-3 text-right font-mono text-[11px] font-normal tracking-[0.06em] text-muted">操作</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-rule">
					<tr v-for="d in filteredDocs" :key="d.id" class="align-middle hover:bg-accent-soft">
						<td class="max-w-[280px] truncate px-4 py-3 text-ink" :title="d.name">{{ d.name }}</td>
						<td class="px-4 py-3 text-muted">{{ d.direction }}</td>
						<td class="px-4 py-3 text-right font-mono text-[13px] text-ink-2">
							{{ d.chunks || '—' }}
						</td>
						<td class="px-4 py-3"><AdminStatusPill :status="d.status" /></td>
						<td class="px-4 py-3 text-right font-mono text-[13px] text-muted">{{ d.size }}</td>
						<td class="px-4 py-3 font-mono text-[12px] text-muted">{{ d.updatedAt }}</td>
						<td class="px-4 py-3 text-right text-[13px]">
							<button class="cursor-pointer bg-transparent p-0 text-ink hover:underline" @click="openJob">
								任务
							</button>
							<button
								v-if="canDelete"
								class="ml-3 cursor-pointer bg-transparent p-0 text-danger hover:underline"
								@click="onDelete(d)"
							>
								删除
							</button>
						</td>
					</tr>
				</tbody>
			</table>
		</div>
	</div>
</template>
