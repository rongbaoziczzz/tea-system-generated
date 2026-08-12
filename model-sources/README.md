# Tea model source assets

This directory is a local workspace for original GLB assets. Large `*.glb`
files are intentionally excluded from version control and deployment output.

The application ships the optimized runtime model at
`public/assets/tea-tree-single.glb`. To regenerate it, place the source model
at `model-sources/tea_tree_modle.glb` and run:

```bash
npm run model:tea-tree
```
