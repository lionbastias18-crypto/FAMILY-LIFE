import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'

let rapierInit: Promise<void> | null = null

export type RapierPlayer = {
  move: (dx: number, dz: number) => void
  teleport: (x: number, y: number, z: number) => void
  setCrouching: (enabled: boolean) => void
  dispose: () => void
}

export async function createRapierPlayer(
  scene: THREE.Scene,
  camera: THREE.Camera,
  limits: { minX: number; maxX: number; minZ: number; maxZ: number },
  options: { ignoreSpawnOverlapRadius?: number } = {}
): Promise<RapierPlayer> {
  if (!rapierInit) rapierInit = RAPIER.init()
  await rapierInit

  const world = new RAPIER.World({ x: 0, y: 0, z: 0 })
  const cameraObjects = new Set<THREE.Object3D>()
  camera.traverse(object => cameraObjects.add(object))
  scene.updateMatrixWorld(true)

  // Generate a fixed Rapier collider for every visible wall and furniture mesh.
  scene.traverse(object => {
    if (!(object instanceof THREE.Mesh) || cameraObjects.has(object) || object.userData.noCollision) return
    let ancestor: THREE.Object3D | null = object
    while (ancestor) {
      if (!ancestor.visible) return
      ancestor = ancestor.parent
    }
    const bounds = new THREE.Box3().setFromObject(object)
    if (bounds.isEmpty() || bounds.max.y <= 0.04 || bounds.min.y >= 1.9) return
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    bounds.getSize(size)
    bounds.getCenter(center)
    if (size.x < 0.035 || size.y < 0.035 || size.z < 0.035) return
    const spawnRadius = options.ignoreSpawnOverlapRadius ?? 0
    if (spawnRadius > 0 && Math.hypot(center.x - camera.position.x, center.z - camera.position.z) < spawnRadius && bounds.max.y < 1.35) return

    const fixed = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z)
    )
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(
        Math.max(0.018, size.x * 0.5),
        Math.max(0.018, size.y * 0.5),
        Math.max(0.018, size.z * 0.5)
      ).setFriction(0),
      fixed
    )
  })

  let eyeHeight = camera.position.y
  let bodyHeight = Math.max(0.7, eyeHeight - 0.77)
  const playerBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(camera.position.x, bodyHeight, camera.position.z)
  )
  const standingCollider = world.createCollider(
    RAPIER.ColliderDesc.capsule(0.55, 0.22).setFriction(0),
    playerBody
  )
  const crouchingCollider = world.createCollider(
    RAPIER.ColliderDesc.capsule(0.26, 0.22).setFriction(0),
    playerBody
  )
  crouchingCollider.setEnabled(false)
  let playerCollider = standingCollider
  const controller = world.createCharacterController(0.025)
  controller.setSlideEnabled(true)
  controller.setMaxSlopeClimbAngle(Math.PI / 4)
  world.step()

  return {
    teleport(x: number, y: number, z: number) {
      eyeHeight = y
      bodyHeight = Math.max(0.7, eyeHeight - 0.77)
      playerBody.setTranslation({ x, y: bodyHeight, z }, true)
      camera.position.set(x, y, z)
      world.step()
    },
    setCrouching(enabled: boolean) {
      if (enabled && playerCollider !== crouchingCollider) {
        standingCollider.setEnabled(false)
        crouchingCollider.setEnabled(true)
        playerCollider = crouchingCollider
      } else if (!enabled && playerCollider !== standingCollider) {
        crouchingCollider.setEnabled(false)
        standingCollider.setEnabled(true)
        playerCollider = standingCollider
      }
    },
    move(dx: number, dz: number) {
      controller.computeColliderMovement(playerCollider, { x: dx, y: 0, z: dz })
      const corrected = controller.computedMovement()
      const current = playerBody.translation()
      const x = THREE.MathUtils.clamp(current.x + corrected.x, limits.minX, limits.maxX)
      const z = THREE.MathUtils.clamp(current.z + corrected.z, limits.minZ, limits.maxZ)
      playerBody.setTranslation({ x, y: bodyHeight, z }, true)
      camera.position.set(x, eyeHeight, z)
      world.step()
    },
    dispose() {
      controller.free()
      world.free()
    }
  }
}
