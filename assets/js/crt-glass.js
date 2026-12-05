import {
  Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderer,
} from '../third-party/three/three.module.min.js';

const menu = document.getElementById('console');
const dialog = document.getElementById('channel-dialog');
const preview = dialog.querySelector('.channel-screen');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const canvas = document.createElement('canvas');
const context = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' });

if (context) attachGlass();

function attachGlass() {
  canvas.className = 'crt-glass';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 3;

  // The center of a CRT face bows out toward the viewer. Its surface normals
  // determine how quickly reflections fall off toward the rounded edges.
  const geometry = new PlaneGeometry(2.02, 2.02, 32, 24);
  const points = geometry.attributes.position;
  for (let index = 0; index < points.count; index++) {
    const x = points.getX(index);
    const y = points.getY(index);
    points.setZ(index, 0.23 - 0.11 * x * x - 0.12 * y * y);
  }
  geometry.computeVertexNormals();

  const pointer = new Vector2();
  const target = new Vector2();
  const glass = new ShaderMaterial({
    transparent: true,
    depthTest: false,
    uniforms: { pointer: { value: pointer } },
    vertexShader: `
      varying vec2 surface;
      varying vec3 glassNormal;

      void main() {
        surface = uv * 2.0 - 1.0;
        glassNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec2 pointer;
      varying vec2 surface;
      varying vec3 glassNormal;

      void main() {
        vec3 normal = normalize(glassNormal);
        vec3 reflection = reflect(vec3(0.0, 0.0, -1.0), normal);
        vec3 key = normalize(vec3(-0.20 + pointer.x * 0.23, 0.26 + pointer.y * 0.17, 0.90));
        float glow = pow(max(dot(reflection, key), 0.0), 30.0);
        float windowEdge = surface.y - 0.66 - 0.17 * surface.x - 0.07 * pointer.y;
        float streak = exp(-windowEdge * windowEdge * 38.0) * glow;
        float rim = smoothstep(0.90, 1.60, length(surface * vec2(0.94, 1.0)));
        float sheen = glow * 0.041 + streak * 0.056;
        vec3 tint = mix(vec3(0.92, 0.98, 1.0), vec3(0.16, 0.29, 0.38), rim * 0.82);
        gl_FragColor = vec4(tint, sheen + rim * 0.065);
      }
    `,
  });
  scene.add(new Mesh(geometry, glass));

  let surface;
  let bounds;
  let frame = 0;

  function render() {
    frame = 0;
    pointer.lerp(target, 0.19);
    renderer.render(scene, camera);
    if (pointer.distanceToSquared(target) > 0.00004) requestRender();
  }

  function requestRender() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function sizeGlass() {
    bounds = surface.getBoundingClientRect();
    if (surface.clientWidth && surface.clientHeight) {
      renderer.setSize(surface.clientWidth, surface.clientHeight, false);
      requestRender();
    }
  }

  const resize = new ResizeObserver(sizeGlass);

  function mountGlass() {
    const destination = dialog.open ? preview : document.querySelector('.channel-page') || menu;
    if (surface === destination) return;
    resize.disconnect();
    surface = destination;
    surface.append(canvas);
    resize.observe(surface);
    target.set(0, 0);
    pointer.set(0, 0);
    sizeGlass();
  }

  new MutationObserver(mountGlass).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  window.addEventListener('pointermove', (event) => {
    if (reduceMotion.matches || event.pointerType === 'touch' || !bounds.width || !bounds.height) return;
    const current = surface.getBoundingClientRect();
    target.set(
      Math.max(-1, Math.min(1, (event.clientX - current.left) * 2 / current.width - 1)),
      Math.max(-1, Math.min(1, 1 - (event.clientY - current.top) * 2 / current.height)),
    );
    requestRender();
  }, { passive: true });
  reduceMotion.addEventListener('change', () => {
    pointer.set(0, 0);
    target.set(0, 0);
    requestRender();
  });
  canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });
  canvas.addEventListener('webglcontextrestored', () => {
    canvas.hidden = false;
    requestRender();
  });
  mountGlass();
}
