# ADR 0003: Direct Three.js with a procedural model

Status: accepted, 2026-12-20

The explorer needs separate named meshes for picking, isolation and an exploded view, all linked to component records.
Model Viewer offers hotspots but little control over single meshes. Angular Three adds a second abstraction that one
scene does not justify.

The display assembly is generated in code (`frontend/src/app/explorer/turbofan-model.ts`). This gives original geometry
with no third-party licence, no download and no texture files. The mesh name equals `asset_component.mesh_key`, which is
the only link between the 3D scene and the database.

Consequence: the shape is stylised. A GLB export can be added later if another tool needs the model.
