import { Color, EdgesGeometry, Group, InstancedMesh, Mesh, MeshStandardMaterial } from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';

/** Marker amber, the stage's version of the selection colour; it reads on brushed metal, titanium and graphite. */
export const SELECTION_COLOR = new Color(0xe3ad16);
/** Faces that meet at a sharper angle than this get a drawn edge. Round surfaces stay clean. */
const CREASE_DEGREES = 28;
/** Screen pixels; WebGL draws plain lines one pixel wide, which is too faint on a busy part. */
const EDGE_WIDTH = 2;

/**
 * Marks a selected part with a faint rim along its silhouette instead of tinting the whole part, so the metal keeps its
 * finish. The rim is a Fresnel term added to the emitted light of the standard material; all parts share one shader
 * program and the strength is a uniform, so selecting another part never recompiles anything.
 */
export function addRim(material: MeshStandardMaterial): void {
  const strength = { value: 0 };
  material.userData['rim'] = strength;
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uRim'] = strength;
    shader.uniforms['uRimColor'] = { value: SELECTION_COLOR };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uRim;\nuniform vec3 uRimColor;')
      .replace(
        '#include <emissivemap_fragment>',
        [
          '#include <emissivemap_fragment>',
          'float rimFacing = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );',
          'totalEmissiveRadiance += uRimColor * pow( rimFacing, 5.0 ) * uRim;',
        ].join('\n'),
      );
  };
  material.customProgramCacheKey = () => 'aerotrace-rim';
}

/** Sets the rim strength of a material made by `addRim`; 0 hides it. Other materials are left alone. */
export function setRim(material: MeshStandardMaterial, value: number): void {
  const strength = material.userData['rim'] as { value: number } | undefined;
  if (strength) strength.value = value;
}

/**
 * Drawing-style edges for one part, built the first time the part is selected and then only shown or hidden.
 * The lines are children of the meshes, so they follow the exploded view, and they never take part in picking.
 */
export class Outlines {
  private readonly material: LineMaterial;
  private readonly built = new Map<Group, LineSegments2[]>();

  /** The selection look by default; the presentation page draws its blueprint with another colour and width. */
  constructor(color: Color = SELECTION_COLOR, width = EDGE_WIDTH, opacity = 0.95) {
    this.material = new LineMaterial({ color, linewidth: width, transparent: true, opacity });
  }

  /** The presentation page's drawing follows the theme's ink. */
  setColor(color: Color | string): void {
    this.material.color.set(color);
  }

  /** The line width is in pixels, so the material needs the size of the drawing area. */
  resize(width: number, height: number): void {
    this.material.resolution.set(width, height);
  }

  show(group: Group, visible: boolean): void {
    let lines = this.built.get(group);
    if (!lines) {
      if (!visible) return;
      const meshes: Mesh[] = [];
      group.traverse((node) => {
        if (node instanceof Mesh && !(node instanceof InstancedMesh)) meshes.push(node);
      });
      lines = meshes.map((mesh) => {
        const edges = new EdgesGeometry(mesh.geometry, CREASE_DEGREES);
        const line = new LineSegments2(new LineSegmentsGeometry().fromEdgesGeometry(edges), this.material);
        edges.dispose();
        line.raycast = () => undefined;
        line.renderOrder = 1;
        mesh.add(line);
        return line;
      });
      this.built.set(group, lines);
    }
    lines.forEach((line) => (line.visible = visible));
  }

  /** How many parts have edges built; for tests. */
  get count(): number {
    return this.built.size;
  }

  dispose(): void {
    this.built.forEach((lines) =>
      lines.forEach((line) => {
        line.removeFromParent();
        line.geometry.dispose();
      }),
    );
    this.built.clear();
    this.material.dispose();
  }
}
