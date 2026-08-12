# Tea model research

The digital-twin scene uses one extracted tea shrub from the authorized `tea_tree_modle.glb` download. The shrub is simplified once and then repeated at controlled spacing to form planted rows. The scene does not use procedural half-cylinder ridges or clone a complete photogrammetry field segment.

## Verified candidates

- CC0 Tea Plant, Camellia sinensis
  - Sketchfab UID: 5ddbfff038924d6480bef72795fa18fe
  - URL: https://sketchfab.com/3d-models/cc0-tea-plant-camellia-sinensis-5ddbfff038924d6480bef72795fa18fe
  - License: CC0 Public Domain
  - Notes: botanically correct Camellia sinensis specimen; about 1.55M faces in the GLB archive, so it needs decimation before instancing across a field.

- Tea Plants / Smallholder tea farming
  - Sketchfab UID: 050482d3a3924d70be2231b51bbe0201
  - URL: https://sketchfab.com/3d-models/tea-plants-050482d3a3924d70be2231b51bbe0201
  - License: CC Attribution-NonCommercial-ShareAlike 4.0
  - Notes: field-oriented tea plant asset; attribution is required, commercial use is prohibited, and derivatives must retain the same license.

- Tea tree model
  - Sketchfab UID: 3899b1ca72c840398a8cf298b1c96526
  - URL: https://sketchfab.com/3d-models/3899b1ca72c840398a8cf298b1c96526
  - License: CC Attribution 4.0
  - Notes: Chinese listing says tea tree model; download archive was not exposed by the anonymous API.

## Download status

Sketchfab's official Download API requires an authenticated Sketchfab account. Anonymous requests return HTTP 401, and the web download page is protected by AWS WAF. Do not add guessed archive URLs. After downloading an authorized GLB manually, place it here and update useTwinScene.js to load it through GLTFLoader; decimate high-face assets before creating 100+ instances.

## Project-derived asset

- `model-sources/tea-plant-custom-draco.glb` (13.93 MB)
  - Built from the three files above with glTF Transform.
  - The high-poly inputs were simplified before merging: the tea-plant field source to about 45%, the individual tea tree to about 8%, and the Camellia sinensis specimen to about 12% of their original vertex targets.
  - This merged file is retained outside `public` as a source-library derivative and is not copied into the runtime build.
  - The original downloads are retained under `model-sources/` and are not copied into the web build.

- `tea-tree-single.glb` (about 523 KB)
  - Reconstructed from all 66 mesh sections of the tea-tree source, not from a single partial section.
  - Spatial clustering removes duplicate and degenerate faces while preserving the complete shrub silhouette; the runtime mesh contains about 7,800 vertices and 27,900 triangles.
  - This is the only tea model loaded by the digital-twin runtime, at `/assets/tea-tree-single.glb`.
  - Each planted row repeats this same shrub with restrained scale, rotation, and leaf-color variation.
