<template>
  <div class="page">
    <section class="hero">
      <div>
        <p class="hero-kicker">Tea Knowledge Atlas</p>
        <h2>茶叶知识库</h2>
        <p class="hero-text">
          围绕茶类认知、制茶工艺、冲泡审评、仓储陈化与产区地理，整理适合教学展示、平台科普和业务培训的专题化知识内容。
        </p>
      </div>
      <div class="hero-stats">
        <article class="stat-card">
          <strong>{{ featuredEntries.length }}</strong>
          <span>内置专题</span>
        </article>
        <article class="stat-card">
          <strong>{{ tags.length }}</strong>
          <span>知识标签</span>
        </article>
        <article class="stat-card">
          <strong>{{ store.knowledgeItems.length }}</strong>
          <span>自定义条目</span>
        </article>
      </div>
    </section>

    <section class="knowledge-section">
      <div class="filter-bar">
        <el-input
          v-model="keyword"
          placeholder="搜索专题标题、摘要、代表茶样或关键点"
          clearable
        />
        <el-select v-model="tagFilter" placeholder="筛选标签" clearable>
          <el-option v-for="tag in tags" :key="tag" :label="tag" :value="tag" />
        </el-select>
      </div>

      <div class="featured-grid">
        <article
          v-for="entry in filteredFeaturedEntries"
          :key="entry.id"
          class="knowledge-card"
          @click="openFeatured(entry)"
        >
          <img
            class="knowledge-cover"
            :src="entry.cover"
            :alt="entry.title"
            loading="lazy"
            decoding="async"
          />
          <div class="knowledge-body">
            <div class="knowledge-meta">
              <el-tag size="small" effect="plain">{{ entry.tag }}</el-tag>
              <span>{{ entry.readingTime }}</span>
            </div>
            <h3>{{ entry.title }}</h3>
            <p>{{ entry.summary }}</p>
            <div class="knowledge-points">
              <span v-for="point in entry.points.slice(0, 3)" :key="point">{{
                point
              }}</span>
            </div>
            <div class="knowledge-footer">
              <span
                >代表茶样：{{
                  entry.representativeTeas.slice(0, 2).join('、')
                }}</span
              >
              <span>{{ entry.level }}</span>
            </div>
          </div>
        </article>
      </div>
    </section>

    <el-card shadow="hover" class="panel-card">
      <div class="toolbar">
        <div>
          <h3>自定义知识条目</h3>
          <p>支持继续补充本地研究记录、课程提纲、实验观察和业务说明。</p>
        </div>
        <div class="toolbar-actions">
          <el-tag v-if="isVisitorReadonly" type="info" effect="plain"
            >游客只读</el-tag
          >
          <el-button
            type="primary"
            :disabled="isVisitorReadonly"
            @click="openDialog()"
            >新增条目</el-button
          >
        </div>
      </div>

      <div class="custom-list">
        <el-empty
          v-if="!filteredCustomItems.length"
          description="暂无匹配的自定义条目"
        />
        <el-collapse v-else>
          <el-collapse-item
            v-for="item in filteredCustomItems"
            :key="item.id"
            :title="item.title"
            :name="item.id"
          >
            <p class="custom-content">{{ item.content }}</p>
            <div class="entry-actions">
              <el-tag size="small">{{ item.tag }}</el-tag>
              <div class="entry-buttons">
                <el-button
                  link
                  type="primary"
                  :disabled="isVisitorReadonly"
                  @click="openDialog(item)"
                  >编辑</el-button
                >
                <el-button
                  link
                  type="danger"
                  :disabled="isVisitorReadonly"
                  @click="remove(item.id)"
                  >删除</el-button
                >
              </div>
            </div>
          </el-collapse-item>
        </el-collapse>
      </div>
    </el-card>

    <el-dialog
      v-model="drawerVisible"
      width="980px"
      :title="activeFeatured?.title || '专题详情'"
    >
      <template v-if="activeFeatured">
        <img
          class="drawer-cover"
          :src="activeFeatured.cover"
          :alt="activeFeatured.title"
          decoding="async"
        />
        <div class="drawer-intro">
          <div class="drawer-meta">
            <el-tag effect="plain">{{ activeFeatured.tag }}</el-tag>
            <span>{{ activeFeatured.readingTime }}</span>
            <span>{{ activeFeatured.level }}</span>
          </div>
          <p class="drawer-summary">{{ activeFeatured.summary }}</p>
        </div>

        <section class="drawer-section">
          <h4>知识要点</h4>
          <div class="point-grid">
            <article
              v-for="point in activeFeatured.points"
              :key="point"
              class="point-card"
            >
              {{ point }}
            </article>
          </div>
        </section>

        <section class="drawer-section">
          <h4>代表茶样</h4>
          <div class="chip-list">
            <span
              v-for="item in activeFeatured.representativeTeas"
              :key="item"
              class="chip"
            >
              {{ item }}
            </span>
          </div>
        </section>

        <section class="drawer-section">
          <h4>关键参数与观察重点</h4>
          <div class="fact-grid">
            <article
              v-for="fact in activeFeatured.keyFacts"
              :key="`${fact.label}-${fact.value}`"
              class="fact-card"
            >
              <span>{{ fact.label }}</span>
              <strong>{{ fact.value }}</strong>
            </article>
          </div>
        </section>

        <section class="drawer-section split-section">
          <div>
            <h4>典型风味画像</h4>
            <ul class="bullet-list">
              <li v-for="item in activeFeatured.flavorProfile" :key="item">
                {{ item }}
              </li>
            </ul>
          </div>
          <div>
            <h4>识别信号</h4>
            <ul class="bullet-list">
              <li
                v-for="item in activeFeatured.identificationSignals"
                :key="item"
              >
                {{ item }}
              </li>
            </ul>
          </div>
        </section>

        <section class="drawer-section">
          <h4>专题说明</h4>
          <p
            v-for="paragraph in activeFeatured.paragraphs"
            :key="paragraph"
            class="drawer-paragraph"
          >
            {{ paragraph }}
          </p>
        </section>

        <section v-if="activeFeatured.steps?.length" class="drawer-section">
          <h4>流程分解</h4>
          <div class="step-list">
            <div
              v-for="(step, index) in activeFeatured.steps"
              :key="step.title"
              class="step-item"
            >
              <div class="step-index">{{ index + 1 }}</div>
              <div class="step-content">
                <strong>{{ step.title }}</strong>
                <p>{{ step.detail }}</p>
              </div>
            </div>
          </div>
        </section>

        <section class="drawer-section split-section">
          <div>
            <h4>延伸知识</h4>
            <ul class="bullet-list">
              <li v-for="item in activeFeatured.extendedKnowledge" :key="item">
                {{ item }}
              </li>
            </ul>
          </div>
          <div>
            <h4>平台联动点</h4>
            <ul class="bullet-list">
              <li v-for="item in activeFeatured.platformLinks" :key="item">
                {{ item }}
              </li>
            </ul>
          </div>
        </section>

        <section class="drawer-section split-section">
          <div>
            <h4>常见误区</h4>
            <ul class="bullet-list">
              <li v-for="item in activeFeatured.commonMistakes" :key="item">
                {{ item }}
              </li>
            </ul>
          </div>
          <div>
            <h4>教学提示</h4>
            <ul class="bullet-list">
              <li v-for="item in activeFeatured.teachingTips" :key="item">
                {{ item }}
              </li>
            </ul>
          </div>
        </section>
      </template>
    </el-dialog>

    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑知识条目' : '新增知识条目'"
      width="560px"
    >
      <el-form :model="form" label-width="90px">
        <el-form-item label="标题">
          <el-input v-model="form.title" />
        </el-form-item>
        <el-form-item label="标签">
          <el-input v-model="form.tag" />
        </el-form-item>
        <el-form-item label="内容">
          <el-input v-model="form.content" type="textarea" :rows="5" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useBusinessStore } from '@/stores/businessStore'
import { useMonitorStore } from '@/stores/monitorStore'
import { featuredEntries } from '@/data/knowledgeFeaturedEntries'

const store = useBusinessStore()
const monitorStore = useMonitorStore()
const keyword = ref('')
const tagFilter = ref('')
const dialogVisible = ref(false)
const drawerVisible = ref(false)
const editingId = ref('')
const activeFeatured = ref(null)

const form = reactive({
  title: '',
  tag: '',
  content: '',
})

const isVisitorReadonly = computed(() => monitorStore.isVisitor)

const tags = computed(() => {
  const source = [
    ...featuredEntries.map((item) => item.tag),
    ...store.knowledgeItems.map((item) => item.tag),
  ]
  return [...new Set(source.filter(Boolean))]
})

const includesKeyword = (text) =>
  String(text || '')
    .toLowerCase()
    .includes(keyword.value.trim().toLowerCase())

const filteredFeaturedEntries = computed(() =>
  featuredEntries.filter((item) => {
    const hitKeyword =
      !keyword.value ||
      includesKeyword(item.title) ||
      includesKeyword(item.summary) ||
      item.points.some((point) => includesKeyword(point)) ||
      item.representativeTeas.some((tea) => includesKeyword(tea))
    const hitTag = !tagFilter.value || item.tag === tagFilter.value
    return hitKeyword && hitTag
  })
)

const filteredCustomItems = computed(() =>
  store.knowledgeItems.filter((item) => {
    const hitKeyword =
      !keyword.value ||
      includesKeyword(item.title) ||
      includesKeyword(item.content)
    const hitTag = !tagFilter.value || item.tag === tagFilter.value
    return hitKeyword && hitTag
  })
)

function resetForm() {
  editingId.value = ''
  form.title = ''
  form.tag = ''
  form.content = ''
}

function openFeatured(entry) {
  activeFeatured.value = entry
  drawerVisible.value = true
}

function openDialog(row) {
  if (isVisitorReadonly.value) {
    ElMessage.warning('游客只能查看知识库内容，不能新增或编辑条目。')
    return
  }
  resetForm()
  if (row) {
    editingId.value = row.id
    Object.assign(form, row)
  }
  dialogVisible.value = true
}

function submit() {
  if (isVisitorReadonly.value) {
    ElMessage.warning('游客只能查看知识库内容，不能保存修改。')
    return
  }
  if (!form.title || !form.tag || !form.content) {
    ElMessage.warning('请完整填写标题、标签和内容')
    return
  }

  store.saveKnowledgeItem({ id: editingId.value, ...form })
  dialogVisible.value = false
  ElMessage.success(editingId.value ? '知识条目已更新' : '知识条目已新增')
}

function remove(id) {
  if (isVisitorReadonly.value) {
    ElMessage.warning('游客只能查看知识库内容，不能删除条目。')
    return
  }
  store.removeKnowledgeItem(id)
  ElMessage.success('知识条目已删除')
}
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(360px, 430px);
  align-items: center;
  gap: 20px;
  padding: 20px 22px;
  border-radius: 8px;
  background: linear-gradient(120deg, #164331 0%, #2f6545 64%, #b99a55 100%);
  color: #f5f8f2;
}

.hero-kicker {
  margin: 0 0 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.72);
}

.hero h2 {
  margin: 0 0 10px;
  font-size: 30px;
}

.hero-text {
  max-width: 720px;
  margin: 0;
  line-height: 1.9;
  color: rgba(245, 248, 242, 0.84);
}

.hero-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.stat-card {
  padding: 14px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(8px);
}

.stat-card strong {
  display: block;
  font-size: 24px;
  margin-bottom: 6px;
}

.panel-card {
  border-radius: 8px;
}

.knowledge-section {
  min-width: 0;
}

.filter-bar,
.toolbar,
.entry-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.filter-bar :deep(.el-input),
.filter-bar :deep(.el-select) {
  flex: 1;
}

.featured-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.knowledge-card {
  overflow: hidden;
  border-radius: 8px;
  border: 1px solid #e7ece4;
  background: #fff;
  cursor: pointer;
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.knowledge-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 16px 36px rgba(21, 52, 36, 0.08);
}

.knowledge-cover {
  width: 100%;
  height: 210px;
  object-fit: cover;
  display: block;
  background: #eef3ec;
}

.knowledge-body {
  padding: 18px 18px 20px;
}

.knowledge-meta,
.knowledge-footer,
.drawer-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  color: #7b857d;
  font-size: 13px;
}

.knowledge-body h3 {
  margin: 14px 0 10px;
  font-size: 22px;
  color: #193b2d;
}

.knowledge-body p {
  margin: 0;
  line-height: 1.8;
  color: #5f6a63;
}

.knowledge-points {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}

.knowledge-points span,
.chip {
  padding: 6px 10px;
  border-radius: 4px;
  background: #f1f6ef;
  color: #3f6548;
  font-size: 12px;
}

.knowledge-footer {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #edf2eb;
}

.toolbar h3 {
  margin: 0 0 8px;
}

.toolbar p {
  margin: 0;
  color: #66716a;
}

.custom-list {
  margin-top: 16px;
}

.custom-content {
  margin: 0 0 12px;
  line-height: 1.9;
  color: #56615a;
}

.entry-buttons {
  display: flex;
  align-items: center;
  gap: 8px;
}

.drawer-cover {
  width: 100%;
  height: 320px;
  object-fit: cover;
  border-radius: 20px;
  background: #eff4ee;
}

.drawer-intro {
  margin-top: 16px;
}

.drawer-summary,
.drawer-paragraph {
  line-height: 1.9;
  color: #58645d;
}

.drawer-summary {
  margin: 12px 0 0;
}

.drawer-section + .drawer-section {
  margin-top: 22px;
}

.drawer-section h4 {
  margin: 0 0 14px;
  color: #17392a;
}

.point-grid,
.fact-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.point-card,
.fact-card {
  padding: 14px 16px;
  border-radius: 18px;
  background: #f4f8f2;
  color: #335640;
  line-height: 1.7;
}

.fact-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.fact-card span {
  color: #748076;
  font-size: 13px;
}

.fact-card strong {
  color: #17392a;
  font-size: 16px;
}

.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.step-list {
  display: grid;
  gap: 12px;
}

.step-item {
  display: flex;
  gap: 14px;
  padding: 14px 16px;
  border-radius: 18px;
  background: #fcfbf6;
  border: 1px solid #efe7d6;
}

.step-index {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #214f38, #d2b268);
  color: #fff;
  font-weight: 700;
}

.step-content strong {
  display: block;
  margin-bottom: 6px;
  color: #193b2d;
}

.step-content p {
  margin: 0;
  color: #5f6962;
  line-height: 1.8;
}

.split-section {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.bullet-list {
  margin: 0;
  padding-left: 18px;
  color: #58645d;
  line-height: 1.9;
}

@media (max-width: 980px) {
  .hero,
  .featured-grid,
  .point-grid,
  .fact-grid,
  .split-section {
    grid-template-columns: 1fr;
  }

  .hero-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .hero {
    padding: 18px;
  }

  .hero h2 {
    font-size: 28px;
  }

  .hero-text {
    line-height: 1.7;
  }

  .stat-card {
    padding: 12px 10px;
  }

  .stat-card strong {
    font-size: 22px;
  }

  .stat-card span {
    font-size: 12px;
  }

  .filter-bar,
  .toolbar,
  .entry-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .entry-buttons {
    justify-content: flex-end;
  }

  .drawer-cover {
    height: 220px;
  }
}
</style>
