/* Saved method artifacts; voxelGroup(), pose(), and axis geometry reuse the repository viewer. */
class MethodArticulationViewer {
  constructor(container, status) {
    this.container = container;
    this.status = status;
    this.uid = null;
    this.token = 0;
    this.state = 0;
    this.mode = 'voxel';
    this.loading = null;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#ffffff');
    this.normalizationGroup = new THREE.Group();
    this.scene.add(this.normalizationGroup);
    this.renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.container.append(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-label', 'Saved pipeline geometry with continuously articulated parts and joint axes');
    this.renderer.domElement.setAttribute('role', 'img');
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x909090, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, .9);
    key.position.set(2, -3, 5);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, .35);
    fill.position.set(-3, 1, 1);
    this.scene.add(fill);
    this.camera = new THREE.PerspectiveCamera(39.5977527, 1, .01, 100);
    this.camera.up.set(0, 0, 1);
    this.orbit = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.orbit.enabled = true;
    this.orbit.enableDamping = false;
    this.orbit.enablePan = false;
    this.orbit.enableZoom = false;
    this.orbit.addEventListener('change', () => this.render());
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(this.container);
    this.resize();
  }

  resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.renderer.setSize(width, height);
    this.render();
  }

  render() {
    if (!this.container.hidden) this.renderer.render(this.scene, this.camera);
  }

  clear() {
    const geometries = new Set(), materials = new Set(), textures = new Set();
    for (const root of [this.neutral, this.segmented, this.mesh]) {
      if (!root) continue;
      if (root.parent) root.parent.remove(root);
      root.traverse(node => {
        if (node.geometry && node.geometry !== BOX) geometries.add(node.geometry);
        for (const material of [node.material, node.userData.originalMaterial, node.userData.partMaterial].flat()) {
          if (!material) continue;
          materials.add(material);
          for (const value of Object.values(material)) if (value && value.isTexture) textures.add(value);
        }
      });
    }
    geometries.forEach(value => value.dispose());
    materials.forEach(value => value.dispose());
    textures.forEach(value => value.dispose());
    this.neutral = this.segmented = this.mesh = null;
    this.segmentedState = this.meshState = null;
    this.data = null;
    this.paperCamera = null;
  }

  selectObject(uid) {
    if (uid === this.uid) return;
    this.token += 1;
    this.clear();
    this.uid = uid;
    this.loading = null;
  }

  collectParts(root) {
    const parts = {};
    root.traverse(node => {
      const match = /^part_(-?\d+)$/.exec(node.name);
      if (match) parts[+match[1]] = node;
    });
    return parts;
  }

  addAxes(state) {
    const adapter = {sc: this.scene, joints: this.data.joints || [], axes: []};
    addMethodAxes(adapter);
    state.axes = [];
    adapter.axes.forEach((axis, index) => {
      const link = adapter.joints[index].p;
      const parent = state.parts[link];
      if (!parent) {this.scene.remove(axis);return;}
      axis.name = 'joint_axis_' + link;
      axis.renderOrder = 1000;
      axis.traverse(node => {
        node.renderOrder = 1000;
        if (node.material) {
          if (node.material.color) node.material.color.convertSRGBToLinear();
          node.material.depthTest = false;
          node.material.depthWrite = false;
        }
      });
      // Joint coordinates are in the canonical rest frame. The existing pose()
      // then carries each glyph with its part and composed parent chain.
      parent.add(axis);
      state.axes.push(axis);
    });
  }

  cacheVoxelBounds() {
    const matrix = new THREE.Matrix4();
    BOX.computeBoundingBox();
    for (const part of Object.values(this.segmentedState.parts)) {
      const bounds = new THREE.Box3();
      part.traverse(node => {
        if (!node.isInstancedMesh) return;
        for (let index = 0; index < node.count; index++) {
          node.getMatrixAt(index, matrix);
          bounds.union(BOX.boundingBox.clone().applyMatrix4(matrix));
        }
      });
      part.userData.localBounds = bounds;
    }
  }

  makeMeshRoot(source) {
    source.updateMatrixWorld(true);
    const nodes = [];
    source.traverse(node => {
      const match = /^tex_(-?\d+)_\d+$/.exec(node.name);
      if (match) nodes.push({node, link: +match[1], world: node.matrixWorld.clone()});
    });
    if (!nodes.length) throw new Error('Saved textured mesh has no mapped link nodes.');
    const canonical = new THREE.Group(), parts = {}, endpointParts = {};
    for (const {link} of nodes) {
      if (!parts[link]) {
        const group = new THREE.Group();
        group.name = 'part_' + link;
        canonical.add(group);
        parts[link] = group;
        endpointParts[link] = new THREE.Group();
      }
    }
    // The source GLB already has chain(0) baked into its vertices. Reuse pose()
    // to recover that exact endpoint, then remove it before applying new poses.
    pose({parts: endpointParts, joints: this.data.joints || [], par: this.data.par || {}}, 0);
    for (const {node, link, world} of nodes) {
      endpointParts[link].updateMatrix();
      const unpose = endpointParts[link].matrix.clone().invert().multiply(world);
      node.userData.bakedLowWorld = world.elements.slice();
      node.parent.remove(node);
      parts[link].add(node);
      unpose.decompose(node.position, node.quaternion, node.scale);
      node.traverse(child => {
        if (!child.isMesh) return;
        if (!child.geometry.attributes.normal) child.geometry.computeVertexNormals();
        child.userData.originalMaterial = child.material;
        const color = PAL[((link % PAL.length) + PAL.length) % PAL.length];
        child.userData.partMaterial = new THREE.MeshLambertMaterial({
          color: new THREE.Color(color[0] / 255, color[1] / 255, color[2] / 255).convertSRGBToLinear(),
          side: THREE.DoubleSide,
        });
      });
    }
    return {root: canonical, parts, joints: this.data.joints || [], par: this.data.par || {}};
  }

  projectedBoundsAt(value) {
    pose(this.segmentedState, value);
    pose(this.meshState, value);
    this.normalizationGroup.updateMatrixWorld(true);
    const bounds = new THREE.Box3();
    const add = (box, matrix) => {
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
        bounds.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(matrix).project(this.camera));
      }
    };
    add(this.neutral.userData.bbox, this.neutral.matrixWorld);
    for (const part of Object.values(this.segmentedState.parts)) add(part.userData.localBounds, part.matrixWorld);
    this.mesh.traverse(node => {
      if (node.isMesh && node.userData.originalMaterial) {
        if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
        add(node.geometry.boundingBox, node.matrixWorld);
      }
    });
    for (const state of [this.segmentedState, this.meshState]) {
      for (const axis of state.axes) axis.traverse(node => {
        if (!node.geometry) return;
        if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
        add(node.geometry.boundingBox, node.matrixWorld);
      });
    }
    return bounds;
  }

  resetPaperView() {
    const world = new THREE.Matrix4().fromArray(this.paperCamera.camera_world_column_major);
    world.decompose(this.camera.position, this.camera.quaternion, this.camera.scale);
    this.camera.matrixAutoUpdate = true;
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.orbit.target.copy(this.camera.position).addScaledVector(forward, this.camera.position.length());
    this.orbit.update();
    this.camera.updateMatrixWorld(true);
  }

  configurePaperCamera() {
    const metadata = this.paperCamera;
    const center = metadata.normalization_center, scale = metadata.normalization_scale;
    this.normalizationGroup.scale.setScalar(scale);
    this.normalizationGroup.position.set(-center[0] * scale, -center[1] * scale, -center[2] * scale);
    this.normalizationGroup.updateMatrixWorld(true);
    // Same camera as render_pose_seg_blender.py: inverse(cameraViewTransform.T),
    // horizontal sensor fit, original focal length/aperture, square render.
    this.camera.fov = metadata.horizontal_fov_degrees;
    this.camera.aspect = 1;
    this.camera.near = metadata.near;
    this.camera.far = metadata.far;
    this.resetPaperView();
    this.camera.updateProjectionMatrix();
    this.baseProjectionMatrix = this.camera.projectionMatrix.clone();
    const bounds = new THREE.Box3();
    for (let sample = 0; sample <= 20; sample++) bounds.union(this.projectedBoundsAt(sample / 20));
    const x = (bounds.min.x + bounds.max.x) / 2;
    const y = (bounds.min.y + bounds.max.y) / 2;
    const cropScale = 1.84 / Math.max(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y);
    // A fixed post-render crop, exactly like the paper image's 2D calibration.
    // It changes presentation framing only: camera pose, perspective and object
    // normalization remain the saved paper values in every live stage/pose.
    const crop = new THREE.Matrix4().set(
      cropScale, 0, 0, -cropScale * x,
      0, cropScale, 0, -cropScale * y,
      0, 0, 1, 0,
      0, 0, 0, 1);
    this.camera.projectionMatrix.multiplyMatrices(crop, this.baseProjectionMatrix);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.presentationCrop = {scale: cropScale, center: [x, y], margin: .04};
    this.container.dataset.camera = 'saved-paper-perspective';
    this.setPose(this.state);
  }

  async ensureLoaded() {
    if (this.data) return;
    if (this.loading) return this.loading;
    const token = this.token, uid = this.uid;
    this.status.textContent = 'Loading saved pipeline geometry…';
    this.status.hidden = false;
    this.loading = (async () => {
      const [data, glb, paperCamera] = await Promise.all([
        getJson(assetPath('method/' + uid + '.json')),
        new Promise((resolve, reject) => new THREE.GLTFLoader().load(
          assetPath('method/' + uid + '_texture_low.glb'), resolve, undefined, reject)),
        getJson(assetPath('method/' + uid + '_camera.json')),
      ]);
      if (token !== this.token) return;
      this.data = data;
      this.paperCamera = paperCamera;
      this.neutral = voxelGroup({...data, part: undefined});
      this.segmented = voxelGroup(data);
      for (const root of [this.neutral, this.segmented]) root.traverse(node => {
        if (node.material && node.material.color) node.material.color.convertSRGBToLinear();
      });
      this.segmentedState = {parts: this.collectParts(this.segmented), joints: data.joints || [], par: data.par || {}};
      this.meshState = this.makeMeshRoot(glb.scene);
      this.mesh = this.meshState.root;
      this.neutral.visible = this.segmented.visible = this.mesh.visible = false;
      this.normalizationGroup.add(this.neutral, this.segmented, this.mesh);
      this.cacheVoxelBounds();
      this.addAxes(this.segmentedState);
      this.addAxes(this.meshState);
      this.configurePaperCamera();
      this.status.hidden = true;
    })();
    try {await this.loading;} catch (error) {
      this.status.textContent = 'Saved 3D geometry could not be loaded.';
      this.loading = null;
      throw error;
    }
  }

  setPose(value) {
    this.state = value;
    if (!this.data) return;
    pose(this.segmentedState, value);
    pose(this.meshState, value);
    this.container.dataset.articulation = String(value);
    this.render();
  }

  async show(uid, mode, value, resetView = false) {
    const retained = this.uid === uid && this.data;
    this.selectObject(uid);
    this.mode = mode;
    this.state = value;
    await this.ensureLoaded();
    if (uid !== this.uid || !this.data) return;
    if (resetView && retained) this.resetPaperView();
    this.neutral.visible = this.mode === 'voxel';
    this.segmented.visible = this.mode === 'segmented';
    this.mesh.visible = this.mode === 'part_mesh' || this.mode === 'textured';
    this.mesh.traverse(node => {
      if (node.isMesh && node.userData.originalMaterial) {
        node.material = this.mode === 'textured' ? node.userData.originalMaterial : node.userData.partMaterial;
      }
    });
    this.container.dataset.representation = this.mode;
    this.container.dataset.joints = String((this.data.joints || []).length);
    this.setPose(this.state);
    this.resize();
  }
}
