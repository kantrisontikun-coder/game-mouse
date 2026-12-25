import type { Vec3Like } from './types';

export interface SolidBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  walkableTop?: boolean;
}

export interface RampBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  lowY: number;
  highY: number;
  /** Direction along which height increases from lowY to highY */
  axis: '+x' | '-x' | '+z' | '-z';
}

export interface CoverZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface MouseholeSpec {
  id: string;
  pos: Vec3Like;
  rotY: number;
}

export interface PropVisualSpec {
  id: string;
  model: string;
  pos: Vec3Like;
  rotY: number;
  scale: Vec3Like;
}

export interface Waypoint {
  pos: Vec3Like;
  kind: 'wall' | 'cheese' | 'cover' | 'elevated' | 'open';
}

export const ARENA_HALF = 20; // 40 x 40 enclosed midnight kitchen floor
export const WALL_HEIGHT = 14;
export const RAT_RADIUS = 0.42;
export const RAT_HEIGHT = 0.72;

export class KitchenArenaLayout {
  public readonly solids: SolidBox[] = [];
  public readonly ramps: RampBox[] = [];
  public readonly coverZones: CoverZone[] = [];
  public readonly mouseholes: MouseholeSpec[] = [];
  public readonly props: PropVisualSpec[] = [];
  public readonly waypoints: Waypoint[] = [];

  constructor() {
    this.buildArenaData();
  }

  private buildArenaData(): void {
    // 1. CENTRAL GIANT CHEESE WEDGE (x: -2.8..2.8, z: -2.6..2.6, stepped height up to 2.1)
    this.solids.push({
      id: 'giant-cheese-base',
      minX: -2.7,
      maxX: 2.7,
      minY: 0,
      maxY: 1.95,
      minZ: -2.4,
      maxZ: 2.4,
      walkableTop: true,
    });
    // Cardboard ramp climbing onto the Central Cheese Wedge from the south (+z -> -z)
    this.ramps.push({
      id: 'ramp-cheese-south',
      minX: -1.3,
      maxX: 1.3,
      minZ: 2.35,
      maxZ: 5.5,
      lowY: 0,
      highY: 1.95,
      axis: '-z',
    });

    // 2. GIANT KITCHEN ISLAND (East side: x: 6.2..13.2, z: -5.2..5.2, top y: 3.0)
    this.solids.push({
      id: 'kitchen-island',
      minX: 6.4,
      maxX: 12.6,
      minY: 0,
      maxY: 3.0,
      minZ: -5.0,
      maxZ: 5.0,
      walkableTop: true,
    });
    // Stepped cardboard box platform + ramp climbing onto the Kitchen Island from the north
    this.solids.push({
      id: 'island-step-box',
      minX: 7.4,
      maxX: 10.6,
      minY: 0,
      maxY: 1.55,
      minZ: -8.1,
      maxZ: -5.0,
      walkableTop: true,
    });
    this.ramps.push({
      id: 'ramp-island-lower',
      minX: 7.6,
      maxX: 10.4,
      minZ: -11.4,
      maxZ: -8.05,
      lowY: 0,
      highY: 1.55,
      axis: '+z',
    });
    this.ramps.push({
      id: 'ramp-island-upper',
      minX: 7.6,
      maxX: 10.4,
      minZ: -7.5,
      maxZ: -4.95,
      lowY: 1.55,
      highY: 3.0,
      axis: '+z',
    });
    // South cardboard ramp directly up to island
    this.ramps.push({
      id: 'ramp-island-south',
      minX: 7.8,
      maxX: 10.6,
      minZ: 4.95,
      maxZ: 9.8,
      lowY: 0,
      highY: 3.0,
      axis: '-z',
    });

    // 3. GIANT DINING TABLE (West side: x: -13.6..-6.4, z: -5.2..5.2)
    // Elevated tabletop with OPEN CRAWLSPACE underneath (Chef Spotlight Cover!)
    this.solids.push({
      id: 'dining-table-top',
      minX: -13.6,
      maxX: -6.4,
      minY: 3.1,
      maxY: 3.85,
      minZ: -5.2,
      maxZ: 5.2,
      walkableTop: true,
    });
    // 4 Giant Dining Table Legs (rats can scurry freely between them!)
    const legCoords = [
      [-13.1, -4.7],
      [-6.9, -4.7],
      [-13.1, 4.7],
      [-6.9, 4.7],
    ];
    legCoords.forEach(([lx, lz], i) => {
      this.solids.push({
        id: `table-leg-${i}`,
        minX: lx - 0.5,
        maxX: lx + 0.5,
        minY: 0,
        maxY: 3.15,
        minZ: lz - 0.5,
        maxZ: lz + 0.5,
      });
    });
    this.coverZones.push({
      id: 'cover-under-table',
      minX: -13.8,
      maxX: -6.2,
      minZ: -5.4,
      maxZ: 5.4,
      maxY: 3.0,
    });

    // Cardboard box ramp climbing onto the Dining Table via West-South box stack
    this.solids.push({
      id: 'table-chair-platform',
      minX: -11.5,
      maxX: -8.3,
      minY: 0,
      maxY: 1.9,
      minZ: 5.2,
      maxZ: 8.2,
      walkableTop: true,
    });
    this.ramps.push({
      id: 'ramp-table-lower',
      minX: -11.2,
      maxX: -8.6,
      minZ: 8.15,
      maxZ: 11.4,
      lowY: 0,
      highY: 1.9,
      axis: '-z',
    });
    this.ramps.push({
      id: 'ramp-table-upper',
      minX: -11.2,
      maxX: -8.6,
      minZ: 5.15,
      maxZ: 7.7,
      lowY: 1.9,
      highY: 3.85,
      axis: '-z',
    });

    // 4. PERIMETER GIANT APPLIANCES & CABINETS
    // North wall giant fridge + stove + cabinets (z: -20..-15.5)
    this.solids.push({
      id: 'giant-fridge',
      minX: -18.8,
      maxX: -13.2,
      minY: 0,
      maxY: 9.5,
      minZ: -19.8,
      maxZ: -15.4,
    });
    this.solids.push({
      id: 'north-counter-left',
      minX: -12.6,
      maxX: -4.2,
      minY: 0,
      maxY: 3.4,
      minZ: -19.8,
      maxZ: -16.0,
      walkableTop: true,
    });
    this.solids.push({
      id: 'giant-stove',
      minX: -3.6,
      maxX: 3.6,
      minY: 0,
      maxY: 3.5,
      minZ: -19.8,
      maxZ: -15.8,
      walkableTop: true,
    });
    this.solids.push({
      id: 'north-counter-right',
      minX: 4.2,
      maxX: 13.6,
      minY: 0,
      maxY: 3.4,
      minZ: -19.8,
      maxZ: -16.0,
      walkableTop: true,
    });
    this.solids.push({
      id: 'giant-trashcan',
      minX: 15.2,
      maxX: 18.6,
      minY: 0,
      maxY: 3.8,
      minZ: -18.8,
      maxZ: -15.4,
    });

    // South-East & South-West cardboard box fort clusters (extra cover + climbing!)
    this.solids.push({
      id: 'se-cardboard-box',
      minX: 13.6,
      maxX: 17.6,
      minY: 0,
      maxY: 2.2,
      minZ: 12.2,
      maxZ: 16.2,
      walkableTop: true,
    });
    this.ramps.push({
      id: 'ramp-se-box',
      minX: 10.6,
      maxX: 13.65,
      minZ: 12.6,
      maxZ: 15.6,
      lowY: 0,
      highY: 2.2,
      axis: '+x',
    });

    this.solids.push({
      id: 'sw-cardboard-box',
      minX: -17.6,
      maxX: -13.6,
      minY: 0,
      maxY: 2.0,
      minZ: 12.6,
      maxZ: 16.6,
      walkableTop: true,
    });
    // Sheltered alcove behind open box on south wall
    this.coverZones.push({
      id: 'cover-south-box-nook',
      minX: -18.8,
      maxX: -12.4,
      minZ: 16.2,
      maxZ: 19.6,
      maxY: 2.2,
    });
    this.coverZones.push({
      id: 'cover-north-counter-lip',
      minX: -13.0,
      maxX: 13.8,
      minZ: -16.4,
      maxZ: -14.4,
      maxY: 2.5,
    });
    this.coverZones.push({
      id: 'cover-island-east-shadow',
      minX: 12.4,
      maxX: 14.6,
      minZ: -5.0,
      maxZ: 5.0,
      maxY: 2.5,
    });

    // 5. BASEBOARD MOUSEHOLES (8 around perimeter walls)
    this.mouseholes.push(
      { id: 'mh-w1', pos: { x: -19.88, y: 0, z: -9.5 }, rotY: Math.PI / 2 },
      { id: 'mh-w2', pos: { x: -19.88, y: 0, z: 7.5 }, rotY: Math.PI / 2 },
      { id: 'mh-e1', pos: { x: 19.88, y: 0, z: -8.5 }, rotY: -Math.PI / 2 },
      { id: 'mh-e2', pos: { x: 19.88, y: 0, z: 6.5 }, rotY: -Math.PI / 2 },
      { id: 'mh-s1', pos: { x: -6.5, y: 0, z: 19.88 }, rotY: Math.PI },
      { id: 'mh-s2', pos: { x: 6.5, y: 0, z: 19.88 }, rotY: Math.PI },
      { id: 'mh-n1', pos: { x: -13.0, y: 0, z: -15.3 }, rotY: 0 },
      { id: 'mh-n2', pos: { x: 14.4, y: 0, z: -19.88 }, rotY: 0 }
    );

    // 6. VISUAL CC0 GLB PROP PLACEMENTS (matched to colliders)
    this.props.push(
      // Giant Central Cheese Wedge & extra nibble wedge
      { id: 'prop-cheese-hero', model: 'cheese.glb', pos: { x: 0, y: 0, z: 0 }, rotY: 0.4, scale: { x: 11.5, y: 11.5, z: 11.5 } },
      { id: 'prop-cheese-slice', model: 'cheeseCut.glb', pos: { x: -3.2, y: 0, z: 2.5 }, rotY: 1.8, scale: { x: 5.0, y: 5.0, z: 5.0 } },

      // Giant Kitchen Island (bar segments + props on top)
      { id: 'prop-island-1', model: 'kitchenBar.glb', pos: { x: 9.5, y: 0, z: -2.4 }, rotY: Math.PI / 2, scale: { x: 7.2, y: 6.8, z: 7.2 } },
      { id: 'prop-island-2', model: 'kitchenBar.glb', pos: { x: 9.5, y: 0, z: 2.4 }, rotY: Math.PI / 2, scale: { x: 7.2, y: 6.8, z: 7.2 } },
      { id: 'prop-island-pizza', model: 'pizzaBox.glb', pos: { x: 9.2, y: 3.0, z: 1.8 }, rotY: 0.25, scale: { x: 2.9, y: 2.9, z: 2.9 } },
      { id: 'prop-island-pan', model: 'fryingPan.glb', pos: { x: 9.6, y: 3.02, z: -2.4 }, rotY: -0.6, scale: { x: 6.0, y: 6.0, z: 6.0 } },
      { id: 'prop-island-ketchup', model: 'bottleKetchup.glb', pos: { x: 11.2, y: 3.0, z: -0.6 }, rotY: 0.2, scale: { x: 6.5, y: 6.5, z: 6.5 } },
      { id: 'prop-island-mustard', model: 'bottleMusterd.glb', pos: { x: 11.3, y: 3.0, z: 0.4 }, rotY: -0.4, scale: { x: 6.5, y: 6.5, z: 6.5 } },
      { id: 'prop-island-stool1', model: 'stoolBar.glb', pos: { x: 14.3, y: 0, z: -2.2 }, rotY: 0, scale: { x: 5.0, y: 5.0, z: 5.0 } },
      { id: 'prop-island-stool2', model: 'stoolBar.glb', pos: { x: 14.3, y: 0, z: 2.2 }, rotY: 0.4, scale: { x: 5.0, y: 5.0, z: 5.0 } },

      // Giant Dining Table (visual tabletop props; custom crisp legs + tabletop built to match crawlspace 1:1)
      { id: 'prop-table-pizza', model: 'pizza.glb', pos: { x: -10.0, y: 3.86, z: -0.5 }, rotY: 0.4, scale: { x: 5.8, y: 5.8, z: 5.8 } },
      { id: 'prop-table-mug', model: 'mug.glb', pos: { x: -8.2, y: 3.86, z: 2.2 }, rotY: 0.9, scale: { x: 6.0, y: 6.0, z: 6.0 } },
      { id: 'prop-table-carton', model: 'carton.glb', pos: { x: -11.5, y: 3.86, z: -2.5 }, rotY: -0.3, scale: { x: 6.2, y: 6.2, z: 6.2 } },
      { id: 'prop-chair-1', model: 'chair.glb', pos: { x: -15.4, y: 0, z: -2.0 }, rotY: Math.PI / 2, scale: { x: 6.0, y: 6.0, z: 6.0 } },
      { id: 'prop-chair-2', model: 'chair.glb', pos: { x: -15.4, y: 0, z: 2.4 }, rotY: Math.PI / 2 + 0.15, scale: { x: 6.0, y: 6.0, z: 6.0 } },

      // Perimeter Giant Appliances (North Wall)
      { id: 'prop-fridge', model: 'kitchenFridgeLarge.glb', pos: { x: -16.0, y: 0, z: -17.6 }, rotY: 0, scale: { x: 8.5, y: 8.8, z: 8.5 } },
      { id: 'prop-cab-l1', model: 'kitchenCabinetDrawer.glb', pos: { x: -10.5, y: 0, z: -17.9 }, rotY: 0, scale: { x: 7.5, y: 7.4, z: 7.5 } },
      { id: 'prop-cab-l2', model: 'kitchenSink.glb', pos: { x: -6.5, y: 0, z: -17.9 }, rotY: 0, scale: { x: 7.5, y: 7.4, z: 7.5 } },
      { id: 'prop-stove', model: 'kitchenStove.glb', pos: { x: 0, y: 0, z: -17.8 }, rotY: 0, scale: { x: 8.0, y: 7.6, z: 8.0 } },
      { id: 'prop-cab-r1', model: 'kitchenCabinet.glb', pos: { x: 6.5, y: 0, z: -17.9 }, rotY: 0, scale: { x: 7.5, y: 7.4, z: 7.5 } },
      { id: 'prop-cab-r2', model: 'kitchenCabinetDrawer.glb', pos: { x: 10.8, y: 0, z: -17.9 }, rotY: 0, scale: { x: 7.5, y: 7.4, z: 7.5 } },
      { id: 'prop-microwave', model: 'kitchenMicrowave.glb', pos: { x: 6.6, y: 3.4, z: -17.9 }, rotY: 0, scale: { x: 6.5, y: 6.5, z: 6.5 } },
      { id: 'prop-coffee', model: 'kitchenCoffeeMachine.glb', pos: { x: 10.8, y: 3.4, z: -17.8 }, rotY: -0.2, scale: { x: 6.5, y: 6.5, z: 6.5 } },
      { id: 'prop-toaster', model: 'toaster.glb', pos: { x: -10.6, y: 3.4, z: -17.8 }, rotY: 0.3, scale: { x: 6.8, y: 6.8, z: 6.8 } },
      { id: 'prop-trash', model: 'trashcan.glb', pos: { x: 16.9, y: 0, z: -17.1 }, rotY: 0.5, scale: { x: 7.2, y: 7.2, z: 7.2 } },

      // Cardboard Box Platforms (matching ramp step boxes)
      { id: 'prop-box-island', model: 'cardboardBoxClosed.glb', pos: { x: 9.0, y: 0, z: -6.55 }, rotY: 0, scale: { x: 6.6, y: 4.8, z: 6.4 } },
      { id: 'prop-box-table', model: 'cardboardBoxClosed.glb', pos: { x: -9.9, y: 0, z: 6.7 }, rotY: 0, scale: { x: 6.6, y: 5.8, z: 6.2 } },
      { id: 'prop-box-se', model: 'cardboardBoxClosed.glb', pos: { x: 15.6, y: 0, z: 14.2 }, rotY: 0, scale: { x: 8.2, y: 6.8, z: 8.2 } },
      { id: 'prop-box-sw', model: 'cardboardBoxOpen.glb', pos: { x: -15.6, y: 0, z: 14.6 }, rotY: Math.PI, scale: { x: 8.2, y: 6.2, z: 8.2 } }
    );

    // 7. NAVIGATION WAYPOINTS FOR 45 NPCs & 5 SPY BOTS
    const wallPts: [number, number][] = [
      [-18.2, -13.0], [-18.2, -6.0], [-18.2, 1.0], [-18.2, 8.0], [-18.2, 18.0],
      [-11.0, 18.2], [-4.0, 18.2], [3.5, 18.2], [10.0, 18.2], [18.0, 18.0],
      [18.2, 10.0], [18.2, 3.0], [18.2, -4.5], [18.2, -12.0],
      [13.5, -14.5], [5.5, -14.5], [-2.5, -14.5], [-10.5, -14.5],
    ];
    for (const [x, z] of wallPts) {
      this.waypoints.push({ pos: { x, y: 0, z }, kind: 'wall' });
    }

    const cheesePts: [number, number][] = [
      [-4.2, 0], [4.2, 0], [0, -4.2], [0, 6.2], [-3.8, -3.8], [3.8, 3.8], [3.8, -3.8], [-3.8, 3.8],
    ];
    for (const [x, z] of cheesePts) {
      this.waypoints.push({ pos: { x, y: 0, z }, kind: 'cheese' });
    }

    const coverPts: [number, number][] = [
      [-10.0, 0.0], [-8.5, -2.5], [-11.5, 2.5], [-9.8, 3.2],
      [-15.5, 17.8], [-7.0, -15.0], [7.0, -15.0], [13.5, 0.0],
    ];
    for (const [x, z] of coverPts) {
      this.waypoints.push({ pos: { x, y: 0, z }, kind: 'cover' });
    }

    const openPts: [number, number][] = [
      [-4.5, -9.5], [4.0, -9.5], [-4.5, 10.5], [4.5, 10.5],
      [15.0, -9.0], [15.5, 8.0], [-15.5, -8.5], [-15.5, 9.5],
      [0, -11.0], [0, 13.0],
    ];
    for (const [x, z] of openPts) {
      this.waypoints.push({ pos: { x, y: 0, z }, kind: 'open' });
    }

    const elevatedPts: Vec3Like[] = [
      { x: 0, y: 1.95, z: 0 },
      { x: 9.2, y: 3.0, z: -1.5 },
      { x: 9.2, y: 3.0, z: 2.8 },
      { x: -10.0, y: 3.85, z: 0.5 },
      { x: 15.5, y: 2.2, z: 14.2 },
    ];
    for (const pos of elevatedPts) {
      this.waypoints.push({ pos, kind: 'elevated' });
    }
  }

  public getRampHeightAt(x: number, z: number): number | null {
    let best: number | null = null;
    for (const r of this.ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        let t = 0;
        if (r.axis === '+x') t = (x - r.minX) / (r.maxX - r.minX);
        else if (r.axis === '-x') t = (r.maxX - x) / (r.maxX - r.minX);
        else if (r.axis === '+z') t = (z - r.minZ) / (r.maxZ - r.minZ);
        else t = (r.maxZ - z) / (r.maxZ - r.minZ);
        const h = r.lowY + Math.max(0, Math.min(1, t)) * (r.highY - r.lowY);
        if (best === null || h > best) best = h;
      }
    }
    return best;
  }

  public getSupportFloorY(x: number, y: number, z: number, radius = RAT_RADIUS): number {
    let floorY = 0;
    const rampY = this.getRampHeightAt(x, z);
    if (rampY !== null && rampY <= y + 0.65) {
      floorY = Math.max(floorY, rampY);
    }
    for (const b of this.solids) {
      if (!b.walkableTop) continue;
      if (
        x + radius * 0.65 >= b.minX &&
        x - radius * 0.65 <= b.maxX &&
        z + radius * 0.65 >= b.minZ &&
        z - radius * 0.65 <= b.maxZ
      ) {
        if (b.maxY <= y + 0.55) {
          floorY = Math.max(floorY, b.maxY);
        }
      }
    }
    return floorY;
  }

  public isUnderCover(pos: Vec3Like): boolean {
    for (const c of this.coverZones) {
      if (
        pos.x >= c.minX &&
        pos.x <= c.maxX &&
        pos.z >= c.minZ &&
        pos.z <= c.maxZ &&
        pos.y <= c.maxY
      ) {
        return true;
      }
    }
    return false;
  }

  public isInsideAnySolid(x: number, y: number, z: number, radius = RAT_RADIUS): boolean {
    for (const b of this.solids) {
      if (y + RAT_HEIGHT <= b.minY + 0.05 || y >= b.maxY - 0.05) continue;
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < radius * radius) return true;
    }
    return false;
  }

  /**
   * Resolves rat position & velocity against arena walls, solid AABBs, and climbable cardboard ramps.
   */
  public resolveMovement(
    pos: Vec3Like,
    vel: Vec3Like,
    dt: number,
    radius = RAT_RADIUS,
    height = RAT_HEIGHT
  ): { grounded: boolean } {
    pos.x += vel.x * dt;
    pos.z += vel.z * dt;
    pos.y += vel.y * dt;

    // 1. Climbable ramp snap (allows smooth ramp ascent/descent before side AABB push-out)
    const rampY = this.getRampHeightAt(pos.x, pos.z);
    let grounded = false;
    if (rampY !== null && pos.y <= rampY + 0.35 && vel.y <= 1.2) {
      pos.y = Math.max(pos.y, rampY);
      if (vel.y < 0) vel.y = 0;
      grounded = true;
    }

    // 2. Resolve solid boxes (landing on walkable tops vs horizontal push-out)
    for (const b of this.solids) {
      const overlapsXZ =
        pos.x + radius > b.minX &&
        pos.x - radius < b.maxX &&
        pos.z + radius > b.minZ &&
        pos.z - radius < b.maxZ;
      if (!overlapsXZ) continue;

      // Landing / stepping onto walkable top surface
      if (b.walkableTop && pos.y >= b.maxY - 0.45 && pos.y <= b.maxY + 0.15 && vel.y <= 0.5) {
        pos.y = b.maxY;
        vel.y = 0;
        grounded = true;
        continue;
      }

      // Hitting underside of elevated surface (e.g. jumping under dining table)
      if (pos.y + height > b.minY && pos.y < b.minY && vel.y > 0) {
        pos.y = b.minY - height;
        vel.y = 0;
        continue;
      }

      // Horizontal push-out if vertically overlapping this solid
      if (pos.y + height > b.minY + 0.08 && pos.y < b.maxY - 0.12) {
        const cx = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const cz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            // Inside box center — push out along shallowest axis
            const penLeft = Math.abs(pos.x - b.minX);
            const penRight = Math.abs(b.maxX - pos.x);
            const penBack = Math.abs(pos.z - b.minZ);
            const penFront = Math.abs(b.maxZ - pos.z);
            const minPen = Math.min(penLeft, penRight, penBack, penFront);
            if (minPen === penLeft) pos.x = b.minX - radius;
            else if (minPen === penRight) pos.x = b.maxX + radius;
            else if (minPen === penBack) pos.z = b.minZ - radius;
            else pos.z = b.maxZ + radius;
          }
        }
      }
    }

    // 3. Enclosed 40x40 kitchen wall bounds
    const maxBound = ARENA_HALF - radius;
    if (pos.x < -maxBound) {
      pos.x = -maxBound;
      if (vel.x < 0) vel.x *= -0.35;
    } else if (pos.x > maxBound) {
      pos.x = maxBound;
      if (vel.x > 0) vel.x *= -0.35;
    }
    if (pos.z < -maxBound) {
      pos.z = -maxBound;
      if (vel.z < 0) vel.z *= -0.35;
    } else if (pos.z > maxBound) {
      pos.z = maxBound;
      if (vel.z > 0) vel.z *= -0.35;
    }

    // 4. Floor clamp
    if (pos.y <= 0) {
      pos.y = 0;
      if (vel.y < 0) vel.y = 0;
      grounded = true;
    }

    return { grounded };
  }

  /**
   * Raycast against arena walls and solid obstacles (for hitscan shots, line-of-sight, and camera pullback).
   * Returns hit distance in [0, maxDist], or maxDist if unobstructed.
   */
  public raycastSolids(origin: Vec3Like, dir: Vec3Like, maxDist: number): number {
    let closest = maxDist;

    // Floor & ceiling
    if (dir.y < -1e-6) {
      const tFloor = (0 - origin.y) / dir.y;
      if (tFloor > 0.01 && tFloor < closest) closest = tFloor;
    } else if (dir.y > 1e-6) {
      const tCeil = (WALL_HEIGHT - origin.y) / dir.y;
      if (tCeil > 0.01 && tCeil < closest) closest = tCeil;
    }

    // Perimeter walls
    if (Math.abs(dir.x) > 1e-6) {
      const tx1 = (-ARENA_HALF - origin.x) / dir.x;
      const tx2 = (ARENA_HALF - origin.x) / dir.x;
      if (tx1 > 0.01 && tx1 < closest) closest = tx1;
      if (tx2 > 0.01 && tx2 < closest) closest = tx2;
    }
    if (Math.abs(dir.z) > 1e-6) {
      const tz1 = (-ARENA_HALF - origin.z) / dir.z;
      const tz2 = (ARENA_HALF - origin.z) / dir.z;
      if (tz1 > 0.01 && tz1 < closest) closest = tz1;
      if (tz2 > 0.01 && tz2 < closest) closest = tz2;
    }

    // Solid AABBs
    for (const b of this.solids) {
      const t = intersectRayAABB(origin, dir, b);
      if (t !== null && t > 0.01 && t < closest) {
        closest = t;
      }
    }

    return closest;
  }

  public hasLineOfSight(from: Vec3Like, to: Vec3Like): boolean {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < 1e-4) return true;
    const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
    const hit = this.raycastSolids(from, dir, dist);
    return hit >= dist - 0.15;
  }

  public findValidSpawnPoint(rng: () => number, existing: Vec3Like[], minSpacing = 1.8): Vec3Like {
    for (let attempt = 0; attempt < 80; attempt++) {
      const x = (rng() * 2 - 1) * (ARENA_HALF - 1.5);
      const z = (rng() * 2 - 1) * (ARENA_HALF - 1.5);
      const y = 0;
      if (this.isInsideAnySolid(x, y, z, RAT_RADIUS + 0.35)) continue;
      if (this.getRampHeightAt(x, z) !== null) continue;
      let tooClose = false;
      for (const other of existing) {
        const dx = x - other.x;
        const dz = z - other.z;
        if (dx * dx + dz * dz < minSpacing * minSpacing) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) return { x, y, z };
    }
    return { x: (rng() * 2 - 1) * 14, y: 0, z: 10 + rng() * 6 };
  }
}

function intersectRayAABB(origin: Vec3Like, dir: Vec3Like, b: SolidBox): number | null {
  let tmin = 0;
  let tmax = Infinity;

  const axes: [number, number, number, number][] = [
    [origin.x, dir.x, b.minX, b.maxX],
    [origin.y, dir.y, b.minY, b.maxY],
    [origin.z, dir.z, b.minZ, b.maxZ],
  ];

  for (const [o, d, minB, maxB] of axes) {
    if (Math.abs(d) < 1e-7) {
      if (o < minB || o > maxB) return null;
    } else {
      let t1 = (minB - o) / d;
      let t2 = (maxB - o) / d;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }

  return tmin >= 0 ? tmin : null;
}
