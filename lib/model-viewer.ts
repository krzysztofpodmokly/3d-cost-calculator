import {
  Box3,
  Color,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Model } from "@/lib/model-loader";

/** Millimetres along X, Y, and Z, as the part is placed in the file. */
export type PartSize = { width: number; depth: number; height: number };

const partColor = new Color(0xb4b4b4);
const selectedPartColor = new Color(0xf59e0b);

/** From the model towards the camera: from the front and above. */
const initialDirection = new Vector3(0, -1, 1.2).normalize();
/** Empty space around the model in the initial view. */
const margin = 1.05;
const zoomStep = 0.8;
/** How far the pointer may move, in pixels, for a press to select a part. */
const clickTolerance = 5;

/**
 * Shows a model on a canvas that fills the container. Knows nothing about file
 * formats. Throws when WebGL is missing. Call `dispose` to free graphics memory.
 */
export class ModelViewer {
  readonly #container: HTMLElement;
  readonly #onSelect: (index: number | undefined) => void;
  readonly #renderer: WebGLRenderer;
  readonly #controls: OrbitControls;
  readonly #resizeObserver: ResizeObserver;
  readonly #listeners = new AbortController();
  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera(40);
  readonly #partMaterial = createMaterial(partColor);
  readonly #selectedMaterial = createMaterial(selectedPartColor);
  readonly #bounds = new Box3();
  #parts: Object3D[] = [];

  constructor(
    container: HTMLElement,
    {
      label,
      onSelect,
      onFailure,
    }: {
      /** Describes the canvas to screen readers. */
      label: string;
      /** A part was clicked, or the empty space around the parts. */
      onSelect: (index: number | undefined) => void;
      /** The browser took the graphics memory away. */
      onFailure: () => void;
    }
  ) {
    this.#container = container;
    this.#onSelect = onSelect;
    this.#renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const canvas = this.#renderer.domElement;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", label);
    container.append(canvas);

    this.#camera.up.set(0, 0, 1);
    const light = new DirectionalLight(0xffffff, 2);
    light.position.set(-1, 1, 1);
    // Lit from the camera, so the visible side is never dark.
    this.#camera.add(light);
    this.#scene.add(this.#camera, new HemisphereLight(0xffffff, 0x666666, 1.5));

    this.#controls = new OrbitControls(this.#camera, canvas);
    this.#controls.addEventListener("change", () => this.#render());
    // Moving one finger up or down scrolls the page; sideways, it rotates.
    canvas.style.touchAction = "pan-y";

    const { signal } = this.#listeners;
    // Without Ctrl the wheel scrolls the page, so the controls must not see it.
    container.addEventListener(
      "wheel",
      (event) => {
        if (!event.ctrlKey && !event.metaKey) event.stopPropagation();
        this.#controls.zoomToCursor = true;
      },
      { capture: true, passive: true, signal }
    );
    // OrbitControls misplaces the point between two fingers on a scrolled page.
    container.addEventListener(
      "pointerdown",
      () => {
        this.#controls.zoomToCursor = false;
      },
      { capture: true, signal }
    );
    canvas.addEventListener("webglcontextlost", onFailure, { signal });
    this.#selectOnClick(canvas, signal);

    this.#resizeObserver = new ResizeObserver(() => this.#resize());
    this.#resizeObserver.observe(container);
    this.#resize();
  }

  /** Shows the model and returns the size of each part, in the file's order. */
  show(model: Model): PartSize[] {
    model.updateMatrixWorld(true);
    const sizes: PartSize[] = [];
    for (const part of model.children) {
      const box = new Box3().setFromObject(part, true);
      // An object without any geometry.
      if (box.isEmpty()) continue;
      const [width, depth, height] = box.getSize(new Vector3());
      if (!Number.isFinite(width + depth + height)) {
        throw new Error("The model has invalid coordinates");
      }
      part.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        object.material = this.#partMaterial;
      });
      this.#parts.push(part);
      this.#bounds.union(box);
      sizes.push({ width, depth, height });
    }
    if (sizes.length === 0) throw new Error("The model has no parts");

    this.#scene.add(model);
    this.resetView();
    return sizes;
  }

  /** Highlights one part, or none. */
  select(index: number | undefined) {
    this.#parts.forEach((part, partIndex) => {
      const material =
        partIndex === index ? this.#selectedMaterial : this.#partMaterial;
      part.traverse((object) => {
        if (object instanceof Mesh) object.material = material;
      });
    });
    this.#render();
  }

  zoomIn() {
    this.#controls.dollyIn(zoomStep);
  }

  zoomOut() {
    this.#controls.dollyOut(zoomStep);
  }

  /** Returns to the initial view, with the whole model visible. */
  resetView() {
    const camera = this.#camera;
    const center = this.#bounds.getCenter(new Vector3());
    const radius = this.#bounds.getSize(new Vector3()).length() / 2;

    camera.position.copy(center).add(initialDirection);
    camera.lookAt(center);
    const distance = this.#fittingDistance(center);
    camera.position
      .copy(center)
      .addScaledVector(initialDirection, distance * margin);

    this.#controls.minDistance = radius / 100;
    this.#controls.maxDistance = distance * 4;
    camera.near = radius / 200;
    camera.far = distance * 4 + radius * 2;
    camera.updateProjectionMatrix();
    this.#controls.target.copy(center);
    this.#controls.update();
    this.#render();
  }

  /** Removes the canvas and frees everything it holds in graphics memory. */
  dispose() {
    // First, as giving up the context also reports it as lost.
    this.#listeners.abort();
    this.#resizeObserver.disconnect();
    this.#controls.dispose();
    this.#scene.traverse((object) => {
      if (object instanceof Mesh) object.geometry.dispose();
    });
    this.#partMaterial.dispose();
    this.#selectedMaterial.dispose();
    this.#renderer.dispose();
    this.#renderer.forceContextLoss();
    this.#renderer.domElement.remove();
  }

  /** How far from the center the camera, already turned, sees every corner. */
  #fittingDistance(center: Vector3): number {
    const { min, max } = this.#bounds;
    const vertical = Math.tan(MathUtils.degToRad(this.#camera.fov / 2));
    const horizontal = vertical * this.#camera.aspect;
    const toCamera = this.#camera.quaternion.clone().invert();
    let distance = 0;
    for (const x of [min.x, max.x]) {
      for (const y of [min.y, max.y]) {
        for (const z of [min.z, max.z]) {
          const corner = new Vector3(x, y, z)
            .sub(center)
            .applyQuaternion(toCamera);
          distance = Math.max(
            distance,
            corner.z + Math.abs(corner.x) / horizontal,
            corner.z + Math.abs(corner.y) / vertical
          );
        }
      }
    }
    return distance;
  }

  #selectOnClick(canvas: HTMLCanvasElement, signal: AbortSignal) {
    const pressed = new Vector2();
    canvas.addEventListener(
      "pointerdown",
      ({ clientX, clientY }) => pressed.set(clientX, clientY),
      { signal }
    );
    canvas.addEventListener(
      "click",
      ({ clientX, clientY }) => {
        // The end of a rotation is a click too.
        const moved = pressed.distanceTo(new Vector2(clientX, clientY));
        if (moved <= clickTolerance) {
          this.#onSelect(this.#findPart(clientX, clientY));
        }
      },
      { signal }
    );
  }

  #findPart(clientX: number, clientY: number): number | undefined {
    const { left, top, width, height } =
      this.#renderer.domElement.getBoundingClientRect();
    const pointer = new Vector2(
      ((clientX - left) / width) * 2 - 1,
      1 - ((clientY - top) / height) * 2
    );
    const raycaster = new Raycaster();
    raycaster.setFromCamera(pointer, this.#camera);
    const [hit] = raycaster.intersectObjects(this.#parts);
    if (!hit) return undefined;
    return this.#parts.findIndex((part) => {
      let object: Object3D | null = hit.object;
      while (object && object !== part) object = object.parent;
      return object === part;
    });
  }

  #resize() {
    const { clientWidth, clientHeight } = this.#container;
    if (clientWidth === 0 || clientHeight === 0) return;
    this.#renderer.setSize(clientWidth, clientHeight);
    this.#camera.aspect = clientWidth / clientHeight;
    this.#camera.updateProjectionMatrix();
    this.#render();
  }

  #render() {
    this.#renderer.render(this.#scene, this.#camera);
  }
}

function createMaterial(color: Color) {
  return new MeshStandardMaterial({
    color,
    roughness: 0.8,
    // The loaders provide no normals.
    flatShading: true,
    // Shows meshes with some triangles facing the wrong way without holes.
    side: DoubleSide,
  });
}
