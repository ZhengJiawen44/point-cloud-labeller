<script setup lang="ts">
import { ref, computed } from "vue";

const activeSection = ref("methodology");
const locale = ref<"en" | "zh">("en");

const toggleLanguage = () => {
  locale.value = locale.value === "en" ? "zh" : "en";
};

const sections = computed(() => [
  {
    id: "methodology",
    label: locale.value === "en" ? "Methodology" : "方法论",
    num: "01",
  },
  {
    id: "optimizations",
    label: locale.value === "en" ? "Optimizations" : "优化策略",
    num: "02",
  },
  {
    id: "future",
    label: locale.value === "en" ? "Future Work" : "未来工作",
    num: "03",
  },
]);

const t = computed(() => {
  return locale.value === "en"
    ? {
        back: "Back",
        title: "Lasso Point Cloud Selection System",
        heroSub:
          "A screen-space polygon selection tool for interactive 3D point clouds using Three.js and Vue 3.",
        methodology: {
          title: "Methodology",
          lead: "The system works entirely in 2D screen space. Rather than performing complex 3D intersection tests, every 3D point is projected to Normalized Device Coordinates (NDC) and tested against the lasso polygon using a ray casting algorithm.",
          step1Title: "1. Draw Lasso",
          step1Desc:
            "User draws a freehand polygon on a transparent HTML5 canvas overlay using mouse drag events. Points are collected as raw pixel coordinates",
          step2Title: "2. Convert to NDC",
          step2Desc:
            "Polygon vertices are converted from pixel space to NDC [-1, 1] range. The Y axis is flipped since pixels go top-to-bottom but NDC goes bottom-to-top.",
          step3Title: "3. Build Projection Matrix",
          step3Desc:
            "A combined transformation matrix is built once per selection. It transforms a point from local object space all the way to NDC in one multiplication.",
          step4Title: "4. Ray Casting Per Point",
          step4Desc:
            "Each point is projected into NDC and tested against the lasso polygon using the ray casting (point-in-polygon) algorithm. A horizontal ray is cast from the point rightward and the number of polygon edge crossings is counted. Odd = inside, Even = outside.",
          step5Title: "5. Color Buffer Update",
          step5Desc:
            "Selected points are written white (1,1,1), unselected points black (0,0,0). The color buffer attribute is flagged needsUpdate = true to re-upload to the GPU.",
          refTitle: "References",
          refLink: "three-mesh-bvh — Selection Example",
        },
        optimizations: {
          title: "Optimizations",
          lead: "The implementation was benchmarked using 1,000,000 points, identifying a 46% reduction in total runtime",
          opt1Title: "Parallel processing with Web Workers + SharedArrayBuffer",
          opt1Desc1:
            "The point-in-polygon test for each lasso operation was moved off the main thread into a pool of Web Workers. The position data is written once into a SharedArrayBuffer and shared — not copied — across all workers, eliminating the serialization cost that would otherwise dominate on large clouds. Each worker receives a non-overlapping [start, end] index range and writes its color and mask results into two additional shared buffers. The main thread awaits all workers via Promise.all and applies the color attribute once everything is done.",
          opt1Desc2:
            "The pool size is capped at min(hardwareConcurrency, 8). Workers are spawned once at construction time and reused across lasso operations, so there is no thread-spawn overhead per gesture. The position SharedArrayBuffer is also reused between operations as long as the loaded geometry has not changed, a same-reference check on the underlying Float32Array avoids redundant memory copies when the user draws multiple lassos on the same file.",
          opt1Desc3:
            "SharedArrayBuffer requires the page to be cross-origin isolated. Two HTTP response headers are needed:",
          opt1Headers: "Required headers",
          opt2Title: "Uint8Array over Set",
          opt2Desc:
            "Replaced Set<number> with Uint8Array for tracking visible point indices. A typed array is a flat contiguous block of memory — index lookup is a single memory read at start + i. A Set uses a hash map internally, requiring hashing, table lookup, and potential collision handling per access.",
          opt3Title: "Bounding Box Pre-filter",
          opt3Desc:
            "Before running the ray casting algorithm, a cheap axis-aligned bounding box check is performed. Points outside the lasso's min/max X and Y bounds are skipped entirely, avoiding the more expensive ray casting for the majority of points.",
          opt4Title: "Raw Array Access over Getter Methods",
          opt4Desc:
            "Instead of calling positions.getX(i), positions.getY(i), positions.getZ(i) — three function calls per point — the underlying Float32Array is accessed directly with calculated offsets. This eliminates millions of function call overhead in the loop.",
          opt5Title: "Manual Matrix Projection (Skip Z Row)",
          opt5Desc:
            "Instead of using vec.applyMatrix4() which computes all four output components including Z (which we never use), matrix elements are extracted into local variables once before the loop and only the X, Y, and W rows are computed manually per point. This saves ~25% of multiplications per point.",
          opt6Title: "Reuse Vector Objects Outside Loop",
          opt6Desc:
            "Creating new THREE.Vector3() and new THREE.Vector2() inside a loop that runs millions of times causes heavy garbage collection pressure. These objects are now allocated once before the loop and reused via .set().",
          opt7Title: "Matrix Elements Cached as Local Variables",
          opt7Desc:
            "The 16 elements of the projection matrix are extracted into named local variables before the loop. Accessing a local variable is faster than repeated property lookups on a JavaScript object inside a tight loop due to how V8 optimizes local scope access.",
        },
        future: {
          title: "Future Work",
          lead: "The current implementation is a functional CPU-based solution. Several directions exist for further improvement depending on scale requirements.",
          card1Title: "GPU-Based Selection",
          card1Desc:
            "Render point IDs into an offscreen framebuffer using a custom shader, then read back which pixel IDs fall within the lasso bounding box. This moves the selection entirely to the GPU and scales to tens of millions of points with no main thread cost.",
          card2Title: "Point Cloud Downsampling",
          card2Desc:
            "For very large files, a level-of-detail strategy could display only every Nth point during interaction and use the full resolution only for final selection confirmation. Most point clouds are visually indistinguishable at 50% density.",
          card3Title: "Multi-class Label Support",
          card3Desc:
            "Currently selections are single-class (yellow). Extending LassoSelection to support multiple named classes with distinct colors, undo/redo history, and export to standard annotation formats.",
        },
      }
    : {
        back: "返回",
        title: "Lasso 点云选择系统",
        heroSub:
          "一个基于 Three.js 和 Vue 3 的屏幕空间多边形选择工具，用于交互式 3D 点云。",
        methodology: {
          title: "方法论",
          lead: "该系统完全在 2D 屏幕空间内工作。通过将每个 3D 点投影到标准化设备坐标 (NDC)，并使用射线投射算法测试其是否在套索多边形内，从而避免了复杂的 3D 相交测试。",
          step1Title: "1. 绘制套索",
          step1Desc:
            "用户通过鼠标拖拽事件在透明的 HTML5 Canvas 覆盖层上绘制手绘多边形。点被收集为原始像素坐标",
          step2Title: "2. 转换为 NDC",
          step2Desc:
            "多边形顶点从像素空间转换为 NDC [-1, 1] 范围。由于像素是从上到下排列的，而 NDC 是从下到上排列的，因此需要翻转 Y 轴。",
          step3Title: "3. 构建投影矩阵",
          step3Desc:
            "每次选择时都会构建一个组合变换矩阵。它通过一次乘法将点从局部对象空间一直转换到 NDC。",
          step4Title: "4. 每点射线投射",
          step4Desc:
            "每个点被投影到 NDC 中，并使用射线投射（点在多边形内）算法对套索多边形进行测试。从该点向右发射一条水平射线，并计算穿过多边形边的次数。奇数 = 内部，偶数 = 外部。",
          step5Title: "5. 颜色缓冲区更新",
          step5Desc:
            "选中的点被写入白色 (1,1,1)，未选中的点被写入黑色 (0,0,0)。颜色缓冲属性被标记为 needsUpdate = true，以便重新上传到 GPU。",
          refTitle: "参考资料",
          refLink: "three-mesh-bvh — 选择示例",
        },
        optimizations: {
          title: "优化策略",
          lead: "该实现在 1,000,000 个点的基准测试中，总运行时间减少了 46%。",
          opt1Title: "利用 Web Workers + SharedArrayBuffer 进行并行处理",
          opt1Desc1:
            "每次套索操作的点在多边形测试都从主线程移到了 Web Worker 池中。位置数据一次性写入 SharedArrayBuffer 中，并在所有 Worker 之间共享（而非复制），消除了在大规模点云中占主导地位的序列化成本。每个 Worker 接收一个不重叠的 [start, end] 索引范围，并将其颜色和掩码结果写入另外两个共享缓冲区。主线程通过 Promise.all 等待所有 Worker 完成后统一应用颜色属性。",
          opt1Desc2:
            "线程池大小限制为 min(hardwareConcurrency, 8)。Worker 在构造时生成一次并跨套索操作重复使用，因此不存在每次手势产生的线程创建开销。只要加载的几何体没有改变，位置 SharedArrayBuffer 也会在操作之间重用，通过对底层的 Float32Array 进行相同引用检查，避免了用户在同一个文件上绘制多个套索时的冗余内存复制。",
          opt1Desc3:
            "SharedArrayBuffer 要求页面处于跨域隔离状态。需要以下两个 HTTP 响应头：",
          opt1Headers: "必要响应头",
          opt2Title: "使用 Uint8Array 替代 Set",
          opt2Desc:
            "使用 Uint8Array 替代 Set<number> 来跟踪可见点索引。Typed Array 是一个扁平的连续内存块——索引查找只是在 start + i 处的一次内存读取。而 Set 内部使用哈希表，每次访问都需要哈希计算、表查找以及潜在的冲突处理。",
          opt3Title: "包围盒预过滤",
          opt3Desc:
            "在运行射线投射算法之前，先执行开销极低的轴对齐包围盒检查。完全超出套索最小/最大 X 和 Y 范围的点将被跳过，从而避免了对大部分点进行昂贵的射线投射计算。",
          opt4Title: "使用原始数组访问替代 Getter 方法",
          opt4Desc:
            "不再调用 positions.getX(i), positions.getY(i), positions.getZ(i)（每个点三次函数调用），而是通过计算出的偏移量直接访问底层的 Float32Array。这消除了循环中数百万次的函数调用开销。",
          opt5Title: "手动矩阵投影（跳过 Z 行）",
          opt5Desc:
            "不再使用 vec.applyMatrix4()（它会计算包括 Z 在内的所有四个输出分量，而我们从不使用 Z），而是在循环前将矩阵元素提取到局部变量中，每点仅手动计算 X、Y 和 W 行。这为每个点节省了约 25% 的乘法运算。",
          opt6Title: "在循环外复用向量对象",
          opt6Desc:
            "在运行数百万次的循环内部创建 new THREE.Vector3() 和 new THREE.Vector2() 会导致沉重的垃圾回收压力。这些对象现在在循环前分配一次，并通过 .set() 进行复用。",
          opt7Title: "将矩阵元素缓存为局部变量",
          opt7Desc:
            "投影矩阵的 16 个元素在循环前被提取为具名局部变量。由于 V8 引擎优化局部作用域访问的方式，访问局部变量比在紧密循环中重复查找 JavaScript 对象属性更快。",
        },
        future: {
          title: "未来工作",
          lead: "目前的实现是一个功能性的基于 CPU 的解决方案。根据规模需求，存在多个进一步改进的方向。",
          card1Title: "基于 GPU 的选择",
          card1Desc:
            "使用自定义着色器将点 ID 渲染到离屏帧缓冲区中，然后读取哪些像素 ID 落在套索包围盒内。这将选择完全移至 GPU，并能以零主线程成本扩展到数千万个点。",
          card2Title: "点云降采样",
          card2Desc:
            "对于极大的文件，细节级别（LOD）策略可以在交互期间仅显示每第 N 个点，仅在最终确认选择时才使用全分辨率。大多数点云在 50% 密度下视觉上是无法区分的。",
          card3Title: "多类别标签支持",
          card3Desc:
            "目前选择是单类别的（黄色）。计划扩展 LassoSelection 以支持具有不同颜色的多个具名类别、撤销/重做历史记录以及导出为标准标注格式。",
        },
      };
});
</script>

<template>
  <div class="docs">
    <aside class="sidebar">
      <div class="sidebar-header">
        <RouterLink to="/">{{ t.back }}</RouterLink>
        <button @click="toggleLanguage" class="lang-toggle">
          {{ locale === "en" ? "中文 / Chinese" : "English / 英文" }}
        </button>
      </div>
      <nav>
        <a
          v-for="section in sections"
          :key="section.id"
          :href="`#${section.id}`"
          :class="{ active: activeSection === section.id }"
          @click="activeSection = section.id"
        >
          <span class="nav-num">{{ section.num }}</span>
          {{ section.label }}
        </a>
      </nav>
    </aside>

    <main class="content">
      <header class="hero">
        <h1>{{ t.title }}</h1>
        <p class="hero-sub">
          {{ t.heroSub }}
        </p>
      </header>

      <section id="methodology" class="section">
        <h2>{{ t.methodology.title }}</h2>
        <p class="lead">
          {{ t.methodology.lead }}
        </p>

        <div class="pipeline">
          <div class="pipeline-step">
            <div class="step-body">
              <h4>{{ t.methodology.step1Title }}</h4>
              <p>
                {{ t.methodology.step1Desc }}
                <code>{"{x, y}"}</code>.
              </p>
            </div>
          </div>

          <div class="pipeline-step">
            <div class="step-body">
              <h4>{{ t.methodology.step2Title }}</h4>
              <p>
                {{ t.methodology.step2Desc }}
              </p>
              <div class="formula">
                <code
                  >x<sub>ndc</sub> = (x<sub>px</sub> / screenWidth) × 2 −
                  1</code
                >
                <code
                  >y<sub>ndc</sub> = −((y<sub>px</sub> / screenHeight) × 2 −
                  1)</code
                >
              </div>
            </div>
          </div>

          <div class="pipeline-step">
            <div class="step-body">
              <h4>{{ t.methodology.step3Title }}</h4>
              <p>
                {{ t.methodology.step3Desc }}
              </p>
              <div class="formula">
                <code>M = projectionMatrix × viewMatrix × matrixWorld</code>
              </div>
            </div>
          </div>

          <div class="pipeline-step">
            <div class="step-body">
              <h4>{{ t.methodology.step4Title }}</h4>
              <p>
                {{ t.methodology.step4Desc }}
              </p>
            </div>
          </div>

          <div class="pipeline-step">
            <div class="step-body">
              <h4>{{ t.methodology.step5Title }}</h4>
              <p>
                {{ t.methodology.step5Desc }}
              </p>
            </div>
          </div>
        </div>

        <div class="references">
          <h3>{{ t.methodology.refTitle }}</h3>
          <a
            href="https://discourse.threejs.org/t/how-to-make-3d-lasso-tool/23207"
            target="_blank"
            class="ref-link"
          >
            <span class="ref-icon">↗</span>
            {{ t.methodology.refLink }}
          </a>
        </div>
      </section>

      <section id="optimizations" class="section">
        <h2>{{ t.optimizations.title }}</h2>
        <p class="lead">
          {{ t.optimizations.lead }}
        </p>

        <div class="opt-list">
          <div class="opt-card">
            <h4>{{ t.optimizations.opt1Title }}</h4>
            <p>
              {{ t.optimizations.opt1Desc1 }}
            </p>

            <p>
              {{ t.optimizations.opt1Desc2 }}
            </p>
            <p>
              {{ t.optimizations.opt1Desc3 }}
            </p>

            <span>{{ t.optimizations.opt1Headers }}</span>
            <code>Cross-Origin-Opener-Policy: same-origin</code>
            <code>Cross-Origin-Embedder-Policy: require-corp</code>
          </div>
        </div>
        <div class="opt-list">
          <div class="opt-card">
            <h4>{{ t.optimizations.opt2Title }}</h4>
            <p>
              {{ t.optimizations.opt2Desc }}
            </p>
          </div>

          <div class="opt-card">
            <h4>{{ t.optimizations.opt3Title }}</h4>
            <p>
              {{ t.optimizations.opt3Desc }}
            </p>
            <div class="formula">
              <code
                >if (sx &lt; minX || sx &gt; maxX || sy &lt; minY || sy &gt;
                maxY) continue</code
              >
            </div>
          </div>

          <div class="opt-card">
            <h4>{{ t.optimizations.opt4Title }}</h4>
            <p>
              {{ t.optimizations.opt4Desc }}
            </p>
          </div>

          <div class="opt-card">
            <h4>{{ t.optimizations.opt5Title }}</h4>
            <p>
              {{ t.optimizations.opt5Desc }}
            </p>
            <div class="formula">
              <code>const w = m3·px + m7·py + m11·pz + m15</code>
              <code>const sx = (m0·px + m4·py + m8·pz + m12) / w</code>
              <code>const sy = (m1·px + m5·py + m9·pz + m13) / w</code>
            </div>
          </div>

          <div class="opt-card">
            <h4>{{ t.optimizations.opt6Title }}</h4>
            <p>
              {{ t.optimizations.opt6Desc }}
            </p>
          </div>

          <div class="opt-card">
            <h4>{{ t.optimizations.opt7Title }}</h4>
            <p>
              {{ t.optimizations.opt7Desc }}
            </p>
          </div>
        </div>
      </section>

      <section id="future" class="section">
        <h2>{{ t.future.title }}</h2>
        <p class="lead">
          {{ t.future.lead }}
        </p>

        <div class="future-grid">
          <div class="future-card priority-med">
            <h4>{{ t.future.card1Title }}</h4>
            <p>
              {{ t.future.card1Desc }}
            </p>
          </div>

          <div class="future-card priority-med">
            <h4>{{ t.future.card2Title }}</h4>
            <p>
              {{ t.future.card2Desc }}
            </p>
          </div>

          <div class="future-card priority-low">
            <h4>{{ t.future.card3Title }}</h4>
            <p>
              {{ t.future.card3Desc }}
            </p>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.sidebar-header {
  margin-bottom: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
/* Added for Toggle */
.lang-toggle {
  background: #333;
  color: #fff;
  border: 1px solid #444;
  padding: 5px 10px;
  font-size: 11px;
  cursor: pointer;
  border-radius: 4px;
  transition: background 0.2s;
}
.lang-toggle:hover {
  background: #444;
}

/* EXISTING STYLES PRESERVED */
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

:root {
  --bg: #2c2c2c;
  --text: #222;
  --muted: #666;
  --border: #e5e5e5;
  --accent: #000;
}

header {
  margin-bottom: 50px !important;
}
.docs {
  display: flex;
  font-family:
    system-ui,
    -apple-system,
    sans-serif;
  color: var(--text);
  background-color: #171717;
}

/* SIDEBAR */
.sidebar {
  width: 200px;
  border-right: 1px solid #444444;
  padding: 1.5rem 1rem;
  position: sticky;
  top: 0;
  height: 100vh;
}

.logo {
  font-weight: 600;
  font-size: 14px;
  margin-bottom: 1.5rem;
}

nav {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

nav a {
  font-size: 13px;
  color: var(--muted);
  text-decoration: none;
  padding: 0.25rem 0;
}

nav a.active {
  color: var(--text);
  font-weight: 500;
}

/* CONTENT */
.content {
  flex: 1;
  max-width: 800px;
  padding: 2rem;
}

/* HERO */
.hero {
  margin-bottom: 2rem;
}

.hero h1 {
  font-size: 2rem;
  margin-bottom: 0.5rem;
}

.hero p {
  color: var(--muted);
}

/* SECTIONS */
.section {
  margin-bottom: 3rem;
}

.section h2 {
  font-size: 1.4rem;
  margin-bottom: 0.75rem;
}

.lead {
  color: var(--muted);
  margin-bottom: 1.5rem;
}

h3 {
  font-size: 1.2rem;
  margin-top: 1.5rem;
  margin-bottom: 0.5rem;
}

p {
  font-size: 1.1rem;
  line-height: 1.6;
  margin-bottom: 0.75rem;
}

/* SIMPLE BLOCKS */
.pipeline-step,
.opt-card,
.future-card,
.rule-card {
  border: 1px solid var(--border);
  padding: 1rem;
  margin-bottom: 0.75rem;
}

/* GRID SIMPLIFIED */
.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

/* FORMULAS */
.formula {
  margin-top: 0.5rem;
}

.formula code {
  display: block;
  margin-bottom: 0.25rem;
}

/* FOOTER */
.docs-footer {
  border-top: 1px solid var(--border);
  padding-top: 1rem;
  font-size: 12px;
  color: var(--muted);
}
</style>
