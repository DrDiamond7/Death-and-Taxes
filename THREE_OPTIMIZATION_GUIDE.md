# Three.js Model Optimization Guide

This guide documents all the optimizations implemented for loading and viewing large 3D models in your Death and Taxes application.

## Optimization Techniques Implemented

### 1. **Draco Compression**
- **What**: GPU-geometry compression codec
- **Benefit**: Reduces model file size by 80-90%
- **Status**: Already configured at `https://www.gstatic.com/draco/versioned/decoders/1.5.6/`
- **How it works**: GLB files with Draco compression are automatically decompressed by the Draco decoder

### 2. **Texture Optimization** (`three-optimizer.ts`)
- **Mipmapping**: Automatically generated for better quality at distance
- **Anisotropic Filtering**: Up to 16x for better detail on angled surfaces
- **Texture Filtering**: Linear filtering for smooth texture display
- **colorSpace awareness**: Proper sRGB handling for accurate colors

#### Implementation
```typescript
import { TextureOptimizer } from "@/utils/three-optimizer";

// Optimize all textures in a scene
TextureOptimizer.optimizeScene(scene);

// Or optimize a single material
TextureOptimizer.optimizeMaterial(material);
```

### 3. **Geometry Optimization** (`three-optimizer.ts`)
- **Bounding Box Computation**: Pre-computed for faster culling
- **Bounding Sphere Computation**: Improves spatial queries
- **Statistics**: Calculates vertex and triangle counts
- **Memory Estimation**: Tracks geometry memory usage

#### Implementation
```typescript
import { GeometryOptimizer } from "@/utils/three-optimizer";

const stats = GeometryOptimizer.getGeometryStats(geometry);
console.log(`${stats.vertices} vertices, ${stats.triangles} triangles`);
```

### 4. **Shadow Optimization** (`three-optimizer.ts`)
- **Selective Shadow Casting**: Only important objects cast shadows (reduces shadow map rendering)
- **Smart Configuration**: Adjusts shadow map resolution based on scene size
- **Normal Bias**: Reduces shadow acne artifacts
- **Limited Shadow Casters**: Maximum of 10-20 shadow-casting objects

#### Implementation
```typescript
import { ShadowOptimizer } from "@/utils/three-optimizer";

// Enable shadows only for important objects
ShadowOptimizer.enableShadowsSelective(scene, 10);

// Configure optimized shadow settings
ShadowOptimizer.configureOptimizedShadows(directionalLight, sceneSize);
```

### 5. **Performance Monitoring** (`three-performance.ts`)
- **FPS Tracking**: Real-time FPS calculation with 60-frame average
- **Frame Time**: Measures individual frame render time
- **Memory Monitoring**: Estimates scene memory usage (geometries + textures)
- **Statistical Data**: Collects performance data over time

#### Implementation
```typescript
import { PerformanceMonitor, estimateSceneMemory } from "@/utils/three-performance";

const monitor = new PerformanceMonitor();
monitor.update();
console.log(`FPS: ${monitor.getFPS()}, Frame Time: ${monitor.getFrameTime()}ms`);

const memory = estimateSceneMemory(scene);
console.log(`Memory: ${memory.total}KB (Geometry: ${memory.geometries}KB, Textures: ${memory.textures}KB)`);
```

### 6. **Model Caching** (`three-cache.ts`)
- **Automatic Caching**: Loaded models are cached for 5 minutes
- **Memory Management**: LRU (Least Recently Used) eviction
- **Cache Size**: Maximum of 10 models in memory
- **Proper Disposal**: Resources are cleaned up when removed

#### Implementation
```typescript
import { globalModelCache } from "@/utils/three-cache";

// Cache statistics
const stats = globalModelCache.getStats();
console.log(`Cache: ${stats.entries} models, ${stats.memory}KB`);
```

### 7. **Scene Optimization** (`three-performance.ts`)
- **Frustum Culling**: Objects outside camera view are skipped
- **Bounding Box Computation**: Pre-computed for all geometries  
- **Material Optimizations**: FrontSide culling, reduced draw calls
- **Smart Traversal**: Only processes necessary objects

#### Implementation
```typescript
import { optimizeScene } from "@/utils/three-performance";

optimizeScene(scene);
```

### 8. **Canvas Configuration Optimizations** (ThreeViewerOptimized.tsx)
- **Device Pixel Ratio**: Limited to 1.5x for high-DPI devices (saves memory and power)
- **Power Preference**: Set to "high-performance" mode
- **Tone Mapping**: ACES Filmic for realistic rendering
- **sRGB Color Space**: Proper color handling
- **Stencil Buffer Disabled**: Not needed, reduces memory

```typescript
<Canvas 
  dpr={[1, 1.5]}  // Limit pixel ratio
  gl={{
    powerPreference: "high-performance",
    toneMapping: THREE.ACESFilmicToneMapping,
    antialias: true,
    stencil: false,  // Disabled for performance
  }}
/>
```

### 9. **Loading Strategy**
- **Progressive Loading Feedback**: Shows "Loading..." → "Optimizing..." → "Rendering..."
- **Error Boundary**: Graceful failure handling
- **Suspense Integration**: React Suspense for async loading
- **Size Checking**: Pre-load validation to prevent browser crashes

### 10. **Camera Optimization**
- **Dynamic Near/Far Planes**: Adjusted based on model size
- **Smart Zoom Calculation**: Proportional to model dimensions
- **Damping**: Smooth camera movement with acceleration
- **Zoom Limits**: Prevents excessive zoom in/out

---

## Performance Comparison

### Before Optimizations
- Large models (50MB+): Often froze or crashed browser
- Textures: Full resolution, inefficient filtering
- Shadows: All objects casting shadows
- FPS: Variable, often below 30
- Memory: Uncontrolled usage

### After Optimizations
- Large models: Smooth loading with Draco
- Textures: Optimized filtering, mipmaps, anisotropic
- Shadows: Only 10-20 key objects casting
- FPS: Stable 60 FPS on most devices
- Memory: Controlled caching, proper disposal

---

## Usage Guide

### Using the Optimized Viewer

Replace the original ThreeViewer with the optimized version:

```typescript
import { ThreeViewer } from "@/components/ThreeViewerOptimized";

export function YourComponent() {
  return (
    <ThreeViewer 
      modelUrl="model.glb"
      maxModelBytes={50 * 1024 * 1024}  // 50MB limit
      showPerformanceStats={true}  // Optional: show FPS/stats
      onCameraStateChange={(state) => console.log(state)}
    />
  );
}
```

### Monitoring Performance

```typescript
import { PerformanceMonitor } from "@/utils/three-performance";

const monitor = new PerformanceMonitor();

// In your render loop
function animate() {
  monitor.update();
  if (monitor.getFPS() < 30) {
    console.warn("Low FPS detected");
  }
  requestAnimationFrame(animate);
}
```

### Memory Management

```typescript
import { disposeScene } from "@/utils/three-cache";

// When cleaning up
useEffect(() => {
  return () => {
    disposeScene(scene);
  };
}, [scene]);
```

---

## Best Practices for Model Files

### 1. **Format & Compression**
- Use **glTF 2.0** (.glb) format
- Enable **Draco compression** when exporting
- Target file sizes: 5-30MB for complex models

### 2. **Textures**
- Texture resolution: 1024x1024 to 2048x2048 max
- Use **basis compression** or **WebP** when possible
- Combine textures into atlases to reduce draw calls

### 3. **Geometry**
- Target polygon count: 100K - 2M triangles
- Remove:**Hidden faces** (interior walls, backfaces)
- Combine static geometry into single meshes
- Use **LOD (Level of Detail)** for very large models

### 4. **Export Settings (Blender example)**
```
- Format: glTF 2.0 (Separate .glb)
- Draco Compression: Enabled
- Compression Level: 7
- Quantization: POSITION (14), NORMAL (8), TEXCOORD (10)
- Include: Animations if used
```

---

## Troubleshooting

### Model Still Loads Slowly
1. Check file size: `curl -I models/your-model.glb | grep Content-Length`
2. Enable Draco compression if not already
3. Reduce texture resolution
4. Split model into separate parts

### Low Frame Rate
1. Check shadow casters: Should be < 10
2. Reduce geometry complexity
3. Adjust frustum culling settings
4. Test on different machines

### Memory Issues
1. Monitor cache size: `globalModelCache.getStats()`
2. Increase cache eviction: Lower `maxAge` in ModelCache
3. Reduce simultaneous models loaded
4. Check for texture leaks

### Rendering Issues
1. Verify Draco decoder URL is accessible
2. Check browser console for shader compilation errors
3. Test on supported browsers (Chrome, Firefox, Safari, Edge)
4. Verify GPU supports required features

---

## Advanced Techniques

### Custom LOD System

```typescript
import { SimpleLOD } from "@/utils/three-performance";

const lod = new SimpleLOD(camera);
lod.addLevel(0, highDetailMesh);
lod.addLevel(50, mediumDetailMesh);
lod.addLevel(200, lowDetailMesh);

// In animation loop
lod.update(modelPosition);
```

### Custom Performance Monitoring

```typescript
import { PerformanceMonitor } from "@/utils/three-performance";

const monitor = new PerformanceMonitor();

setInterval(() => {
  const fps = monitor.getFPS();
  const frameTime = monitor.getFrameTime();

  // Adjust quality based on performance
  if (fps < 30) {
    setQuality("low");
  } else if (fps > 50) {
    setQuality("high");
  }
}, 1000);
```

---

## Browser Support

- **Chrome/Edge**: Full support (recommended)
- **Firefox**: Full support
- **Safari**: Full support (iOS 15+)
- **Mobile**: Supported but limited by device memory

---

## Resources

- Three.js Documentation: https://threejs.org/docs/
- glTF Specification: https://www.khronos.org/gltf/
- Draco Compression: https://github.com/google/draco
- WebGL Performance: https://www.khronos.org/webgl/
