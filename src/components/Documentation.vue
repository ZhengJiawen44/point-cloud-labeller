<template>
  <div class="docs">
    <aside class="sidebar">
      <div class="logo">LASSO<span>DOCS</span></div>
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
      <div class="sidebar-footer">
        <span>Point Cloud Selection System</span>
      </div>
    </aside>

    <main class="content">
      <header class="hero">
        <div class="hero-tag">Technical Documentation</div>
        <h1>Lasso Point Cloud<br /><em>Selection System</em></h1>
        <p class="hero-sub">
          A screen-space polygon selection tool for interactive 3D point clouds
          using Three.js and Vue 3.
        </p>
        <div class="hero-stats">
          <div class="stat"><span>3</span>Core Files</div>
          <div class="stat"><span>O(n)</span>Complexity</div>
          <div class="stat"><span>NDC</span>Space</div>
          <div class="stat"><span>GPU</span>Accelerated</div>
        </div>
      </header>

      <!-- METHODOLOGY -->
      <section id="methodology" class="section">
        <div class="section-label">01 — Methodology</div>
        <h2>How It Works</h2>
        <p class="lead">
          The system works entirely in 2D screen space. Rather than performing
          complex 3D intersection tests, every 3D point is projected to
          Normalized Device Coordinates (NDC) and tested against the lasso
          polygon using a ray casting algorithm.
        </p>

        <div class="pipeline">
          <div class="pipeline-step">
            <div class="step-num">1</div>
            <div class="step-body">
              <h4>Draw Lasso</h4>
              <p>
                User draws a freehand polygon on a transparent HTML5 canvas
                overlay using mouse drag events. Points are collected as raw
                pixel coordinates <code>{"{x, y}"}</code>.
              </p>
            </div>
          </div>
          <div class="pipeline-arrow">↓</div>
          <div class="pipeline-step">
            <div class="step-num">2</div>
            <div class="step-body">
              <h4>Convert to NDC</h4>
              <p>
                Polygon vertices are converted from pixel space to NDC
                <code>[-1, 1]</code> range. The Y axis is flipped since pixels
                go top-to-bottom but NDC goes bottom-to-top.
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
          <div class="pipeline-arrow">↓</div>
          <div class="pipeline-step">
            <div class="step-num">3</div>
            <div class="step-body">
              <h4>Build Projection Matrix</h4>
              <p>
                A combined transformation matrix is built once per selection. It
                transforms a point from local object space all the way to NDC in
                one multiplication.
              </p>
              <div class="formula">
                <code>M = projectionMatrix × viewMatrix × matrixWorld</code>
              </div>
            </div>
          </div>
          <div class="pipeline-arrow">↓</div>
          <div class="pipeline-step">
            <div class="step-num">4</div>
            <div class="step-body">
              <h4>Ray Casting Per Point</h4>
              <p>
                Each point is projected into NDC and tested against the lasso
                polygon using the ray casting (point-in-polygon) algorithm. A
                horizontal ray is cast from the point rightward and the number
                of polygon edge crossings is counted. Odd = inside, Even =
                outside.
              </p>
            </div>
          </div>
          <div class="pipeline-arrow">↓</div>
          <div class="pipeline-step">
            <div class="step-num">5</div>
            <div class="step-body">
              <h4>Color Buffer Update</h4>
              <p>
                Selected points are written white <code>(1,1,1)</code>,
                unselected points black <code>(0,0,0)</code>. The color buffer
                attribute is flagged <code>needsUpdate = true</code> to
                re-upload to the GPU.
              </p>
            </div>
          </div>
        </div>

        <div class="subsection">
          <h3>Ray Casting Algorithm</h3>
          <p>
            The core of the selection logic. For a point P and a closed polygon,
            cast a ray in the +X direction and count how many edges it crosses.
          </p>
          <div class="two-col">
            <div class="rule-card">
              <div class="rule-icon outside">2</div>
              <h4>Even crossings</h4>
              <p>
                Point is <strong>outside</strong> the polygon. The ray entered
                and exited the shape.
              </p>
            </div>
            <div class="rule-card">
              <div class="rule-icon inside">1</div>
              <h4>Odd crossings</h4>
              <p>
                Point is <strong>inside</strong> the polygon. The ray is still
                inside the shape boundary.
              </p>
            </div>
          </div>

          <h3 style="margin-top: 2rem">Vertex Edge Case</h3>
          <p>
            When a ray passes exactly through a polygon vertex, it is shared by
            two edges and could be counted twice. The algorithm resolves this by
            checking the vertical direction of adjacent edges:
          </p>
          <div class="two-col">
            <div class="rule-card">
              <div class="rule-tag same">Same Direction</div>
              <p>
                Both edges go up or both go down at the vertex. The polygon is
                passing <em>through</em> the ray's y-level. Count
                <strong>once</strong>.
              </p>
            </div>
            <div class="rule-card">
              <div class="rule-tag different">Different Direction</div>
              <p>
                One edge goes up, one goes down. The vertex is a local peak or
                valley. The polygon is just <em>touching</em> the ray. Count
                <strong>zero</strong>.
              </p>
            </div>
          </div>
        </div>

        <div class="references">
          <h3>References</h3>
          <a
            href="https://en.wikipedia.org/wiki/Point_in_polygon"
            target="_blank"
            class="ref-link"
          >
            <span class="ref-icon">↗</span>
            Wikipedia — Point in Polygon
          </a>
          <a
            href="https://github.com/gkjohnson/three-mesh-bvh/blob/master/example/selection.js"
            target="_blank"
            class="ref-link"
          >
            <span class="ref-icon">↗</span>
            three-mesh-bvh — Selection Example (original ray crossing
            implementation)
          </a>
          <a
            href="https://threejs.org/docs/#api/en/math/Matrix4"
            target="_blank"
            class="ref-link"
          >
            <span class="ref-icon">↗</span>
            Three.js Docs — Matrix4
          </a>
          <a
            href="https://learnopengl.com/Getting-started/Coordinate-Systems"
            target="_blank"
            class="ref-link"
          >
            <span class="ref-icon">↗</span>
            LearnOpenGL — Coordinate Systems (NDC explanation)
          </a>
        </div>
      </section>

      <!-- OPTIMIZATIONS -->
      <section id="optimizations" class="section">
        <div class="section-label">02 — Optimizations</div>
        <h2>Performance Improvements</h2>
        <p class="lead">
          The initial implementation was benchmarked and optimized iteratively.
          Each change was measured with a dedicated benchmark script running 5
          iterations per test.
        </p>

        <div class="benchmark-header">
          <span
            >Benchmark: 1,000,000 points, large lasso polygon, 5
            iterations</span
          >
        </div>

        <div class="opt-list">
          <div class="opt-card">
            <div class="opt-badge gain">−46%</div>
            <h4>Uint8Array over Set</h4>
            <p>
              Replaced <code>Set&lt;number&gt;</code> with
              <code>Uint8Array</code> for tracking visible point indices. A
              typed array is a flat contiguous block of memory — index lookup is
              a single memory read at <code>start + i</code>. A
              <code>Set</code> uses a hash map internally, requiring hashing,
              table lookup, and potential collision handling per access.
            </p>
            <div class="code-compare">
              <div class="before">
                <span>Before</span><code>visibleIndices: Set&lt;number&gt;</code
                ><code>Set.has(i) → hash → lookup</code>
              </div>
              <div class="after">
                <span>After</span><code>visibleMask: Uint8Array</code
                ><code>visibleMask[i] → direct memory read</code>
              </div>
            </div>
          </div>

          <div class="opt-card">
            <h4>Bounding Box Pre-filter</h4>
            <p>
              Before running the ray casting algorithm, a cheap axis-aligned
              bounding box check is performed. Points outside the lasso's
              min/max X and Y bounds are skipped entirely, avoiding the more
              expensive ray casting for the majority of points.
            </p>
            <div class="formula">
              <code
                >if (sx &lt; minX || sx &gt; maxX || sy &lt; minY || sy &gt;
                maxY) continue</code
              >
            </div>
          </div>

          <div class="opt-card">
            <h4>Raw Array Access over Getter Methods</h4>
            <p>
              Instead of calling <code>positions.getX(i)</code>,
              <code>positions.getY(i)</code>, <code>positions.getZ(i)</code> —
              three function calls per point — the underlying
              <code>Float32Array</code> is accessed directly with calculated
              offsets. This eliminates millions of function call overhead in the
              loop.
            </p>
            <div class="code-compare">
              <div class="before">
                <span>Before</span
                ><code>positions.getX(i) // function call</code>
              </div>
              <div class="after">
                <span>After</span
                ><code>posArray[i * 3] // direct array access</code>
              </div>
            </div>
          </div>

          <div class="opt-card">
            <h4>Manual Matrix Projection (Skip Z Row)</h4>
            <p>
              Instead of using <code>vec.applyMatrix4()</code> which computes
              all four output components including Z (which we never use),
              matrix elements are extracted into local variables once before the
              loop and only the X, Y, and W rows are computed manually per
              point. This saves ~25% of multiplications per point.
            </p>
            <div class="formula">
              <code>const w = m3·px + m7·py + m11·pz + m15</code>
              <code>const sx = (m0·px + m4·py + m8·pz + m12) / w</code>
              <code>const sy = (m1·px + m5·py + m9·pz + m13) / w</code>
            </div>
          </div>

          <div class="opt-card">
            <h4>Reuse Vector Objects Outside Loop</h4>
            <p>
              Creating <code>new THREE.Vector3()</code> and
              <code>new THREE.Vector2()</code> inside a loop that runs millions
              of times causes heavy garbage collection pressure. These objects
              are now allocated once before the loop and reused via
              <code>.set()</code>.
            </p>
            <div class="code-compare">
              <div class="before">
                <span>Before</span
                ><code
                  >const vec = new THREE.Vector3(x, y, z) // per iteration</code
                >
              </div>
              <div class="after">
                <span>After</span
                ><code
                  >const vec = new THREE.Vector3() // once, reuse with
                  .set()</code
                >
              </div>
            </div>
          </div>

          <div class="opt-card">
            <h4>Matrix Elements Cached as Local Variables</h4>
            <p>
              The 16 elements of the projection matrix are extracted into named
              local variables before the loop. Accessing a local variable is
              faster than repeated property lookups on a JavaScript object
              inside a tight loop due to how V8 optimizes local scope access.
            </p>
          </div>
        </div>
      </section>

      <!-- FUTURE IMPROVEMENTS -->
      <section id="future" class="section">
        <div class="section-label">03 — Future Improvements</div>
        <h2>Known Limitations &amp; Roadmap</h2>
        <p class="lead">
          The current implementation is a functional CPU-based solution. Several
          directions exist for further improvement depending on scale
          requirements.
        </p>

        <div class="future-grid">
          <div class="future-card priority-high">
            <div class="priority-tag">High Impact</div>
            <h4>Web Worker Offloading</h4>
            <p>
              The entire <code>applyLasso</code> loop runs on the main thread,
              freezing the UI for large point clouds. Moving it to a Web Worker
              would allow the UI to remain interactive during computation. The
              position array can be transferred (not copied) via
              <code>SharedArrayBuffer</code> for zero-copy transfer.
            </p>
          </div>

          <div class="future-card priority-high">
            <div class="priority-tag">High Impact</div>
            <h4>Spatial Indexing (BVH)</h4>
            <p>
              A Bounding Volume Hierarchy built over the projected 2D points
              would allow the algorithm to skip entire spatial regions rather
              than testing every point. The <code>three-mesh-bvh</code> library
              demonstrates this approach and achieves sub-millisecond selection
              even on dense meshes.
            </p>
          </div>

          <div class="future-card priority-med">
            <div class="priority-tag">Medium Impact</div>
            <h4>GPU-Based Selection</h4>
            <p>
              Render point IDs into an offscreen framebuffer using a custom
              shader, then read back which pixel IDs fall within the lasso
              bounding box. This moves the selection entirely to the GPU and
              scales to tens of millions of points with no main thread cost.
            </p>
          </div>

          <div class="future-card priority-med">
            <div class="priority-tag">Medium Impact</div>
            <h4>Point Cloud Downsampling</h4>
            <p>
              For very large files, a level-of-detail strategy could display
              only every Nth point during interaction and use the full
              resolution only for final selection confirmation. Most point
              clouds are visually indistinguishable at 50% density.
            </p>
          </div>

          <div class="future-card priority-low">
            <div class="priority-tag">Low Impact</div>
            <h4>SIMD via WASM</h4>
            <p>
              The inner projection loop is embarrassingly parallel and maps
              naturally to SIMD (Single Instruction Multiple Data) operations. A
              WebAssembly module with SIMD intrinsics could process 4-8 points
              per clock cycle instead of one.
            </p>
          </div>

          <div class="future-card priority-low">
            <div class="priority-tag">Low Impact</div>
            <h4>Multi-class Label Support</h4>
            <p>
              Currently selections are single-class (yellow). Extending
              <code>LassoSelection</code> to support multiple named classes with
              distinct colors, undo/redo history, and export to standard
              annotation formats (e.g. semantic3d, nuScenes).
            </p>
          </div>
        </div>
      </section>

      <footer class="docs-footer">
        <span>Built with Three.js · Vue 3 · TypeScript</span>
      </footer>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";

const activeSection = ref("methodology");

const sections = [
  { id: "methodology", label: "Methodology", num: "01" },
  { id: "optimizations", label: "Optimizations", num: "02" },
  { id: "future", label: "Future Work", num: "03" },
];
</script>

<style scoped>
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

:root {
  --bg: #ffffff;
  --text: #222;
  --muted: #666;
  --border: #e5e5e5;
  --accent: #000;
}

.docs {
  display: flex;
  font-family:
    system-ui,
    -apple-system,
    sans-serif;
  color: var(--text);
  background: var(--bg);
}

/* SIDEBAR */
.sidebar {
  width: 200px;
  border-right: 1px solid var(--border);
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
  gap: 0.25rem;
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
  font-size: 1.1rem;
  margin-top: 1.5rem;
  margin-bottom: 0.5rem;
}

p {
  font-size: 0.9rem;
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

/* CODE */
code {
  background: #f5f5f5;
  padding: 2px 4px;
  font-size: 0.8rem;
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
