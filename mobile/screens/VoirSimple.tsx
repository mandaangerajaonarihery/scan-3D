import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { GLView } from 'expo-gl';
import { Asset } from 'expo-asset';
import { Renderer } from 'expo-three';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';

interface VoirSimpleProps {
  modelPath: any; // Use 'any' if the require path type is complex, or specify more precisely if possible
}

export default function VoirSimple({ modelPath }: VoirSimpleProps) {
  const onContextCreate = async (gl: any) => {
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    camera.position.z = 5;

    const renderer = new Renderer({ gl });
    renderer.setSize(width, height);
    renderer.setClearColor(0x333333); // fond gris foncé

    // Lumières (plus visibles)
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);

    const directional = new THREE.DirectionalLight(0xffffff, 0.8);
    directional.position.set(0, 5, 10);
    scene.add(directional);

    // Charge le modèle en utilisant la prop modelPath
    const asset = Asset.fromModule(modelPath); // <-- Ici, on utilise modelPath
    await asset.downloadAsync();

    const loader = new GLTFLoader();
    loader.load(
      asset.localUri || '',
      (gltf) => {
        const model = gltf.scene;

        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scaleFactor = 2 / maxDim;
        model.scale.setScalar(scaleFactor);

        model.position.sub(center);
        const camZ = maxDim * 1.5;
        camera.position.z = camZ;
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();

        scene.add(model);

        const animate = () => {
          requestAnimationFrame(animate);
          model.rotation.y += 0.01;
          renderer.render(scene, camera);
          gl.endFrameEXP();
        };

        animate();
      },
      undefined,
      (error) => {
        console.error('Erreur lors du chargement du modèle :', error);
      }
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <GLView
        style={{ flex: 1, borderRadius: 12 }}
        onContextCreate={onContextCreate}
      />
    </View>
  );
}