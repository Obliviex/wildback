// What lies in the sea upside down. Every point is turned over through the curved waterline itself,
// so a reflection meets the thing it belongs to everywhere, and the sea can look it up at the same spot on the screen.
import { plan } from './plan.ts'
import { beachAt } from './layout.ts'
import { Color, HalfFloatType, Vector3, WebGLRenderTarget, type InstancedMesh, type Light, type Material, type Mesh, type Object3D, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three'
import { clamp, coast, toWorld } from './globe.ts'
import { inView, uniforms } from './heal.ts'

/** The layer of everything big enough to be worth reflecting. */
const LAYER = 3
export function makeMirror(renderer: WebGLRenderer) {
  const to = new WebGLRenderTarget(4, 4, { type: HalfFloatType }), none = new Color(0), was = new Color(), v = new Vector3()
  uniforms.uMirror.value = to.texture
  return {
    to,
    /** Chooses what is reflected, and gives it light. */
    show(scene: Scene, skip: Object3D[], lights: Light[]) {
      for (const l of lights) l.layers.enable(LAYER)
      const walk = (o: Object3D) => {
        if (skip.includes(o)) return
        const m = o as Mesh, mat = m.material as Material | undefined
        if (m.isMesh && m.layers.mask & 1 && mat?.userData?.flips && !o.userData.blades && !o.parent?.userData.blades) {
          // people, animals and low plants are lost in the ripples, and so are streets far behind the front row
          const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere()
          const b = g.boundingSphere!, one = !(m as InstancedMesh).isInstancedMesh, land = one && b.radius < 60 ? v.copy(b.center).applyMatrix4(m.matrixWorld).z + b.radius < -44 : false
          if (!mat.userData.alive && !land && b.radius > (one ? 0.3 : 1.3)) m.layers.enable(LAYER)
        }
        for (const c of o.children) walk(c)
      }
      scene.updateMatrixWorld(); walk(scene)
    },
    /** Whether any open water is in the picture. */
    worth() {
      if (!plan.wet) return false
      if (plan.kind !== 'bay') { for (let i = 0; i < 24; i++) for (const out of [2, 12]) { const p = beachAt(i / 24, -out)!; if (inView(toWorld(p.x, p.z, 0, v), -6)) return true } return false }
      for (let x = -96; x <= 96; x += 24) for (const out of [3, 16, 44]) if (inView(toWorld(x, coast(x) + out, 0, v), -8)) return true
      return false
    },
    draw(scene: Scene, camera: PerspectiveCamera, w: number, h: number) {
      const k = clamp(600 / w, 0.25, 0.5)
      to.setSize(Math.round(w * k), Math.round(h * k)); uniforms.uHazePx.value.set(to.width, to.height)
      const mask = camera.layers.mask, reach = camera.far, alpha = renderer.getClearAlpha(); renderer.getClearColor(was)
      camera.layers.set(LAYER); uniforms.uFlip.value = 1
      camera.far = 230; camera.updateProjectionMatrix() // or the far side of the planet shows through
      renderer.setClearColor(none, 0); renderer.setRenderTarget(to); renderer.render(scene, camera); renderer.setRenderTarget(null)
      renderer.setClearColor(was, alpha); camera.layers.mask = mask; uniforms.uFlip.value = 0; uniforms.uHazePx.value.copy(uniforms.uPx.value); camera.far = reach; camera.updateProjectionMatrix()
    },
    dispose() { to.dispose(); uniforms.uMirror.value = null },
  }
}
