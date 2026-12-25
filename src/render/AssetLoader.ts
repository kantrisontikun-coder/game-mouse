import {
  AssetContainer,
  Scene,
  SceneLoader,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';

const MODEL_FILES = [
  'kitchenBar.glb',
  'kitchenBarEnd.glb',
  'kitchenCabinet.glb',
  'kitchenCabinetDrawer.glb',
  'kitchenFridgeLarge.glb',
  'kitchenStove.glb',
  'kitchenSink.glb',
  'kitchenMicrowave.glb',
  'kitchenCoffeeMachine.glb',
  'toaster.glb',
  'trashcan.glb',
  'table.glb',
  'chair.glb',
  'stoolBar.glb',
  'cardboardBoxClosed.glb',
  'cardboardBoxOpen.glb',
  'cheese.glb',
  'cheeseCut.glb',
  'pizzaBox.glb',
  'pizza.glb',
  'fryingPan.glb',
  'bottleKetchup.glb',
  'bottleMusterd.glb',
  'carton.glb',
  'mug.glb',
  'blasterD.glb',
] as const;

export class AssetLoader {
  private containers = new Map<string, AssetContainer>();

  public async preloadAll(
    scene: Scene,
    onProgress?: (loaded: number, total: number) => void
  ): Promise<void> {
    let loaded = 0;
    const total = MODEL_FILES.length;

    const modelsRootUrl = `${import.meta.env.BASE_URL}assets/models/`;

    await Promise.all(
      MODEL_FILES.map(async (filename) => {
        try {
          const container = await SceneLoader.LoadAssetContainerAsync(
            modelsRootUrl,
            filename,
            scene
          );
          this.containers.set(filename, container);
        } catch (err) {
          console.warn(`[AssetLoader] Could not preload ${filename}:`, err);
        } finally {
          loaded++;
          onProgress?.(loaded, total);
        }
      })
    );
  }

  public hasModel(filename: string): boolean {
    return this.containers.has(filename);
  }

  /**
   * Instantiates a loaded CC0 GLB container under a grounded TransformNode so its
   * lowest vertex sits flush at y = 0 in local space before applying scale/position.
   */
  public instantiateModel(
    filename: string,
    name: string,
    scene: Scene,
    freezeStatic = true
  ): TransformNode | null {
    const container = this.containers.get(filename);
    if (!container) return null;

    const wrapper = new TransformNode(name, scene);
    const instantiated = container.instantiateModelsToScene(
      (sourceName) => `${name}_${sourceName}`,
      false
    );

    const rootNodes = instantiated.rootNodes;
    for (const root of rootNodes) {
      root.parent = wrapper;
    }

    // Compute world bounds in unscaled space to align bottom flush with y = 0 and center XZ
    wrapper.computeWorldMatrix(true);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    const childMeshes = wrapper.getChildMeshes(false);
    for (const m of childMeshes) {
      m.computeWorldMatrix(true);
      const bi = m.getBoundingInfo();
      const mn = bi.boundingBox.minimumWorld;
      const mx = bi.boundingBox.maximumWorld;
      if (mn.x < minX) minX = mn.x;
      if (mx.x > maxX) maxX = mx.x;
      if (mn.y < minY) minY = mn.y;
      if (mn.z < minZ) minZ = mn.z;
      if (mx.z > maxZ) maxZ = mx.z;
    }

    if (Number.isFinite(minY) && Number.isFinite(minX)) {
      const offsetX = -(minX + maxX) * 0.5;
      const offsetY = -minY;
      const offsetZ = -(minZ + maxZ) * 0.5;
      for (const root of rootNodes) {
        if ('position' in root && root.position instanceof Vector3) {
          root.position.addInPlaceFromFloats(offsetX, offsetY, offsetZ);
        }
      }
    }

    if (freezeStatic) {
      for (const m of childMeshes) {
        m.isPickable = false;
      }
    }

    return wrapper;
  }
}
