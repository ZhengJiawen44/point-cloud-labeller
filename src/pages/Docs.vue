<script setup lang="ts">
import { ref } from "vue";

const activeSection = ref("methodology");

const sections = [
  { id: "methodology", label: "Methodology", num: "01" },
  { id: "optimizations", label: "Optimizations", num: "02" },
  { id: "future", label: "Future Work", num: "03" },
];
</script>

<template>
  <div class="docs">
    <aside class="sidebar">
      <RouterLink to="/">Back</RouterLink>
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
        <h1>Lasso Point Cloud Selection System</h1>
        <p class="hero-sub">
          A screen-space polygon selection tool for interactive 3D point clouds
          using Three.js and Vue 3.
        </p>
      </header>

      <!-- METHODOLOGY -->
      <section id="methodology" class="section">
        <h2>Methodology</h2>
        <p class="lead">
          The system works entirely in 2D screen space. Rather than performing
          complex 3D intersection tests, every 3D point is projected to
          Normalized Device Coordinates (NDC) and tested against the lasso
          polygon using a ray casting algorithm.
        </p>

        <div class="pipeline">
          <div class="pipeline-step">
            <div class="step-body">
              <h4>1. Draw Lasso</h4>
              <p>
                User draws a freehand polygon on a transparent HTML5 canvas
                overlay using mouse drag events. Points are collected as raw
                pixel coordinates <code>{"{x, y}"}</code>.
              </p>
            </div>
          </div>

          <div class="pipeline-step">
            <div class="step-body">
              <h4>2. Convert to NDC</h4>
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

          <div class="pipeline-step">
            <div class="step-body">
              <h4>3. Build Projection Matrix</h4>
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

          <div class="pipeline-step">
            <div class="step-body">
              <h4>4. Ray Casting Per Point</h4>
              <p>
                Each point is projected into NDC and tested against the lasso
                polygon using the ray casting (point-in-polygon) algorithm. A
                horizontal ray is cast from the point rightward and the number
                of polygon edge crossings is counted. Odd = inside, Even =
                outside.
              </p>
            </div>
          </div>

          <div class="pipeline-step">
            <div class="step-body">
              <h4>5. Color Buffer Update</h4>
              <p>
                Selected points are written white <code>(1,1,1)</code>,
                unselected points black <code>(0,0,0)</code>. The color buffer
                attribute is flagged <code>needsUpdate = true</code> to
                re-upload to the GPU.
              </p>
            </div>
          </div>
        </div>

        <div class="references">
          <h3>References</h3>
          <a
            href="https://discourse.threejs.org/t/how-to-make-3d-lasso-tool/23207"
            target="_blank"
            class="ref-link"
          >
            <span class="ref-icon">↗</span>
            three-mesh-bvh — Selection Example
          </a>
        </div>
      </section>

      <!-- OPTIMIZATIONS -->
      <section id="optimizations" class="section">
        <h2>Optimizations</h2>
        <p class="lead">
          The implementation was benchmarked using 1,000,000 points, identifying
          a 46% reduction in total runtime
        </p>

        <div class="opt-list">
          <div class="opt-card">
            <h4>Parallel processing with Web Workers + SharedArrayBuffer</h4>
            <p>
              The point-in-polygon test for each lasso operation was moved off
              the main thread into a pool of Web Workers. The position data is
              written once into a
              <code>SharedArrayBuffer</code> and shared — not copied — across
              all workers, eliminating the serialization cost that would
              otherwise dominate on large clouds. Each worker receives a
              non-overlapping <code>[start, end]</code> index range and writes
              its color and mask results into two additional shared buffers. The
              main thread awaits all workers via <code>Promise.all</code> and
              applies the color attribute once everything is done.
            </p>

            <p>
              The pool size is capped at
              <code>min(hardwareConcurrency, 8)</code>. Workers are spawned once
              at construction time and reused across lasso operations, so there
              is no thread-spawn overhead per gesture. The position
              <code>SharedArrayBuffer</code> is also reused between operations
              as long as the loaded geometry has not changed, a same-reference
              check on the underlying <code>Float32Array</code> avoids redundant
              memory copies when the user draws multiple lassos on the same
              file.
            </p>
            <p>
              <code>SharedArrayBuffer</code> requires the page to be
              cross-origin isolated. Two HTTP response headers are needed:
            </p>

            <span>Required headers</span>
            <code>Cross-Origin-Opener-Policy: same-origin</code>
            <code>Cross-Origin-Embedder-Policy: require-corp</code>
          </div>
        </div>
        <div class="opt-list">
          <div class="opt-card">
            <h4>Uint8Array over Set</h4>
            <p>
              Replaced <code>Set&lt;number&gt;</code> with
              <code>Uint8Array</code> for tracking visible point indices. A
              typed array is a flat contiguous block of memory — index lookup is
              a single memory read at <code>start + i</code>. A
              <code>Set</code> uses a hash map internally, requiring hashing,
              table lookup, and potential collision handling per access.
            </p>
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
        <h2>Future Work</h2>
        <p class="lead">
          The current implementation is a functional CPU-based solution. Several
          directions exist for further improvement depending on scale
          requirements.
        </p>

        <div class="future-grid">
          <div class="future-card priority-med">
            <h4>GPU-Based Selection</h4>
            <p>
              Render point IDs into an offscreen framebuffer using a custom
              shader, then read back which pixel IDs fall within the lasso
              bounding box. This moves the selection entirely to the GPU and
              scales to tens of millions of points with no main thread cost.
            </p>
          </div>

          <div class="future-card priority-med">
            <h4>Point Cloud Downsampling</h4>
            <p>
              For very large files, a level-of-detail strategy could display
              only every Nth point during interaction and use the full
              resolution only for final selection confirmation. Most point
              clouds are visually indistinguishable at 50% density.
            </p>
          </div>

          <div class="future-card priority-low">
            <h4>Multi-class Label Support</h4>
            <p>
              Currently selections are single-class (yellow). Extending
              <code>LassoSelection</code> to support multiple named classes with
              distinct colors, undo/redo history, and export to standard
              annotation formats.
            </p>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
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
